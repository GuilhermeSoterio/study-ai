-- Saúde da extensão do QConcursos.
-- Execute no SQL Editor do Supabase. Pode rodar mais de uma vez.
--
-- A extensão (v1.12+) grava aqui, por usuário: a versão instalada, quando foi
-- vista pela última vez numa página do QConcursos, o último registro com
-- sucesso e o último erro. O app mostra isso na Configuração e no Admin.

CREATE TABLE IF NOT EXISTS extension_heartbeats (
  user_id       UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  version       TEXT,
  last_seen_at  TIMESTAMPTZ,
  last_ok_at    TIMESTAMPTZ,
  last_error_at TIMESTAMPTZ,
  last_error    TEXT
);

ALTER TABLE extension_heartbeats ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ext_hb_select" ON extension_heartbeats;
CREATE POLICY "ext_hb_select" ON extension_heartbeats FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "ext_hb_insert" ON extension_heartbeats;
CREATE POLICY "ext_hb_insert" ON extension_heartbeats FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "ext_hb_update" ON extension_heartbeats;
CREATE POLICY "ext_hb_update" ON extension_heartbeats FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Admin: visão geral ganha as colunas da extensão (substitui a de admin.sql)
DROP FUNCTION IF EXISTS admin_users_overview(TEXT, TEXT);
CREATE FUNCTION admin_users_overview(p_today TEXT, p_week_start TEXT)
RETURNS TABLE (
  user_id           UUID,
  display_name      TEXT,
  email             TEXT,
  concurso          TEXT,
  created_at        TIMESTAMPTZ,
  last_sign_in_at   TIMESTAMPTZ,
  last_seen_at      TIMESTAMPTZ,
  last_question_at  TIMESTAMPTZ,
  last_review_at    TIMESTAMPTZ,
  questions_today   BIGINT,
  questions_7d      BIGINT,
  review_seconds_7d BIGINT,
  conceitos_total   BIGINT,
  ext_version       TEXT,
  ext_last_seen_at  TIMESTAMPTZ,
  ext_last_ok_at    TIMESTAMPTZ,
  ext_last_error_at TIMESTAMPTZ,
  ext_last_error    TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $func$
#variable_conflict use_column
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Acesso restrito ao administrador' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH q AS (
    SELECT s.user_id,
           MAX(to_timestamp(s.ts / 1000.0))                          AS last_at,
           SUM(s.total) FILTER (WHERE s.date = p_today)::BIGINT      AS today,
           SUM(s.total) FILTER (WHERE s.date >= p_week_start)::BIGINT AS week
    FROM sessions s
    WHERE s.total > 0
    GROUP BY s.user_id
  ),
  rt AS (
    SELECT r.user_id,
           MAX(r.updated_at)                                          AS last_at,
           SUM(r.seconds) FILTER (WHERE r.date >= p_week_start)::BIGINT AS week
    FROM review_time r
    GROUP BY r.user_id
  ),
  cr AS (  -- avaliações registradas dentro de cada conceito (inclui antes do timer)
    SELECT c.user_id,
           COUNT(*)::BIGINT AS total,
           MAX(to_timestamp((e->>'ts')::BIGINT / 1000.0)) AS last_at
    FROM conceitos c
    LEFT JOIN LATERAL jsonb_array_elements(c.reviews) e ON TRUE
    GROUP BY c.user_id
  )
  SELECT u.id,
         COALESCE(NULLIF(p.display_name, ''), split_part(u.email, '@', 1)),
         u.email::TEXT,
         p.concurso,
         u.created_at,
         u.last_sign_in_at,
         p.last_seen_at,
         q.last_at,
         GREATEST(rt.last_at, cr.last_at),
         COALESCE(q.today, 0),
         COALESCE(q.week, 0),
         COALESCE(rt.week, 0),
         (SELECT COUNT(*) FROM conceitos c2 WHERE c2.user_id = u.id)::BIGINT,
         h.version,
         h.last_seen_at,
         h.last_ok_at,
         h.last_error_at,
         h.last_error
  FROM auth.users u
  LEFT JOIN user_profiles p ON p.user_id = u.id
  LEFT JOIN q  ON q.user_id  = u.id
  LEFT JOIN rt ON rt.user_id = u.id
  LEFT JOIN cr ON cr.user_id = u.id
  LEFT JOIN extension_heartbeats h ON h.user_id = u.id
  ORDER BY GREATEST(p.last_seen_at, u.last_sign_in_at, q.last_at) DESC NULLS LAST;
END;
$func$;

GRANT EXECUTE ON FUNCTION admin_users_overview(TEXT, TEXT) TO authenticated;
