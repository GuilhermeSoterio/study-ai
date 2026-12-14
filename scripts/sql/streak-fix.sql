-- Ajuste manual de sequência (dias seguidos) no ranking.
-- Para quando o usuário estudou mas as questões não foram registradas
-- (ex.: falha na extensão). O dia entra só na sequência: não soma questões,
-- não mexe em ranking de questões, taxa ou temporada.

CREATE TABLE IF NOT EXISTS streak_fixes (
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  date       TEXT NOT NULL,              -- dia de estudo, YYYY-MM-DD
  reason     TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, date)
);
ALTER TABLE streak_fixes ENABLE ROW LEVEL SECURITY;  -- sem policies: só via SQL/funções

-- Mesma função de supabase_setup.sql, com os dias de streak_fixes somados a study_days
CREATE OR REPLACE FUNCTION get_ranking_extras(p_since TEXT DEFAULT NULL)
RETURNS TABLE (
  user_id       UUID,
  study_days    TEXT[],
  top_disc      TEXT,
  top_mat       TEXT,
  top_mat_total BIGINT
)
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
AS $func$
  WITH all_days AS (
    SELECT s.user_id, s.date FROM sessions s WHERE s.total > 0
    UNION
    SELECT f.user_id, f.date FROM streak_fixes f
  ),
  days AS (
    SELECT a.user_id, ARRAY_AGG(DISTINCT a.date ORDER BY a.date) AS study_days
    FROM all_days a
    GROUP BY a.user_id
  ),
  mats AS (
    SELECT DISTINCT ON (s.user_id)
      s.user_id, s.disc, s.mat, SUM(s.total)::BIGINT AS total
    FROM sessions s
    WHERE p_since IS NULL OR s.date >= p_since
    GROUP BY s.user_id, s.disc, s.mat
    HAVING SUM(s.total) > 0
    ORDER BY s.user_id, SUM(s.total) DESC, s.mat
  )
  SELECT d.user_id, d.study_days, m.disc, m.mat, m.total
  FROM days d
  LEFT JOIN mats m ON m.user_id = d.user_id;
$func$;

-- KYO: 13/12/2026 não registrou por falha na extensão (sequência 07–13/12 = 7 dias)
INSERT INTO streak_fixes (user_id, date, reason)
VALUES ('6eb8d935-d17d-4309-9ae2-219aeb09e373', '2026-12-13', 'falha na extensão ao registrar questões')
ON CONFLICT DO NOTHING;

-- Cada usuário lê os próprios ajustes (a tela inicial soma esses dias à sequência)
DROP POLICY IF EXISTS "own_streak_fixes_select" ON streak_fixes;
CREATE POLICY "own_streak_fixes_select" ON streak_fixes FOR SELECT USING (auth.uid() = user_id);
