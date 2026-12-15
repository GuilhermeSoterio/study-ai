-- Feed do grupo (aba Grupo): cards automáticos montados a partir do que já é
-- registrado (sessions, review_time, streak_fixes) + reações dos amigos.
-- Execute no SQL Editor do Supabase. Pode rodar mais de uma vez.
--
-- Um card é identificado por (pessoa, dia de estudo, tipo):
--   estudo    → questões do dia, por matéria (sem taxa de acerto)
--   sequencia → marco de dias seguidos (7, 15, 30, 60, 100, depois a cada 50)
--   revisao   → conceitos revisados no dia (sem a repetição para fixar)

CREATE TABLE IF NOT EXISTS feed_reacoes (
  target_user UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date        TEXT NOT NULL,                          -- dia de estudo do card, YYYY-MM-DD
  kind        TEXT NOT NULL CHECK (kind IN ('estudo', 'sequencia', 'revisao')),
  emoji       TEXT NOT NULL CHECK (emoji IN ('fogo', 'forca', 'palmas', 'cerebro')),
  reactor     UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (target_user, date, kind, emoji, reactor)
);

CREATE INDEX IF NOT EXISTS feed_reacoes_target_created ON feed_reacoes (target_user, created_at);

ALTER TABLE feed_reacoes ENABLE ROW LEVEL SECURITY;

-- Qualquer pessoa logada vê as reações; cada um só cria/apaga as próprias,
-- e ninguém reage ao próprio card.
DROP POLICY IF EXISTS "feed_reacoes_select" ON feed_reacoes;
CREATE POLICY "feed_reacoes_select" ON feed_reacoes FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "feed_reacoes_insert" ON feed_reacoes;
CREATE POLICY "feed_reacoes_insert" ON feed_reacoes FOR INSERT
  WITH CHECK (reactor = auth.uid() AND target_user <> auth.uid());
DROP POLICY IF EXISTS "feed_reacoes_delete" ON feed_reacoes;
CREATE POLICY "feed_reacoes_delete" ON feed_reacoes FOR DELETE USING (reactor = auth.uid());

-- Cards do feed desde p_since (dia de estudo, YYYY-MM-DD), mais recentes primeiro.
-- SECURITY DEFINER para ler o estudo de todos; só responde para quem está logado.
DROP FUNCTION IF EXISTS get_feed(TEXT);
CREATE FUNCTION get_feed(p_since TEXT)
RETURNS TABLE (
  user_id      UUID,
  display_name TEXT,
  avatar_url   TEXT,
  day          TEXT,
  kind         TEXT,
  total        BIGINT,
  mats         JSONB,
  streak       INT,
  last_at      TIMESTAMPTZ,
  reactions    JSONB
)
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $func$
  WITH mat_day AS (
    SELECT s.user_id, s.date, s.mat, SUM(s.total)::BIGINT AS total, MAX(s.ts) AS ts
    FROM sessions s
    WHERE s.date >= p_since AND s.total > 0
    GROUP BY s.user_id, s.date, s.mat
  ),
  -- Sequência em cada dia: ilhas de dias consecutivos (mesma regra do ranking)
  all_days AS (
    SELECT s.user_id, s.date FROM sessions s WHERE s.total > 0
    UNION
    SELECT f.user_id, f.date FROM streak_fixes f
  ),
  islands AS (
    SELECT a.user_id, a.date,
      a.date::DATE - (ROW_NUMBER() OVER (PARTITION BY a.user_id ORDER BY a.date))::INT AS grp
    FROM all_days a
  ),
  runs AS (
    SELECT i.user_id, i.date,
      (ROW_NUMBER() OVER (PARTITION BY i.user_id, i.grp ORDER BY i.date))::INT AS streak
    FROM islands i
  ),
  estudo AS (
    SELECT m.user_id, m.date, 'estudo'::TEXT AS kind,
      SUM(m.total)::BIGINT AS total,
      JSONB_AGG(JSONB_BUILD_OBJECT('mat', m.mat, 'total', m.total) ORDER BY m.total DESC, m.mat) AS mats,
      TO_TIMESTAMP(MAX(m.ts) / 1000.0) AS last_at
    FROM mat_day m
    GROUP BY m.user_id, m.date
  ),
  cards AS (
    SELECT e.user_id, e.date, e.kind, e.total, e.mats, r.streak, e.last_at
    FROM estudo e
    LEFT JOIN runs r ON r.user_id = e.user_id AND r.date = e.date
    UNION ALL
    SELECT e.user_id, e.date, 'sequencia', NULL::BIGINT, NULL::JSONB, r.streak, e.last_at
    FROM estudo e
    JOIN runs r ON r.user_id = e.user_id AND r.date = e.date
    WHERE r.streak IN (7, 15, 30, 60, 100) OR (r.streak > 100 AND r.streak % 50 = 0)
    UNION ALL
    SELECT rt.user_id, rt.date, 'revisao', SUM(rt.cards)::BIGINT, NULL::JSONB, NULL::INT, MAX(rt.updated_at)
    FROM review_time rt
    WHERE rt.date >= p_since AND NOT rt.practice AND rt.cards > 0
    GROUP BY rt.user_id, rt.date
  ),
  reac AS (
    SELECT fr.target_user, fr.date, fr.kind,
      JSONB_AGG(JSONB_BUILD_OBJECT('emoji', fr.emoji, 'by', fr.reactor) ORDER BY fr.created_at) AS reactions
    FROM feed_reacoes fr
    WHERE fr.date >= p_since
    GROUP BY fr.target_user, fr.date, fr.kind
  )
  SELECT c.user_id,
    COALESCE(NULLIF(p.display_name, ''), 'Sem nome'),
    p.avatar_url,
    c.date, c.kind, c.total, c.mats, c.streak, c.last_at,
    COALESCE(rc.reactions, '[]'::JSONB)
  FROM cards c
  LEFT JOIN user_profiles p ON p.user_id = c.user_id
  LEFT JOIN reac rc ON rc.target_user = c.user_id AND rc.date = c.date AND rc.kind = c.kind
  WHERE auth.uid() IS NOT NULL
  ORDER BY c.last_at DESC, c.kind DESC;
$func$;

REVOKE ALL ON FUNCTION get_feed(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_feed(TEXT) TO authenticated;
