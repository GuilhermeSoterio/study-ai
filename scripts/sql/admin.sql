-- Painel do Administrador: último login/acesso e histórico de atividade de cada
-- usuário (questões registradas, revisões de conceitos, logins).
-- Execute no SQL Editor do Supabase. Pode rodar mais de uma vez.
-- Depende de scripts/sql/review-time.sql (tabela review_time) já aplicado.
--
-- Quem é admin fica na tabela app_admins (sem políticas: ninguém lê nem escreve
-- pelo app). Toda função admin_* confere is_admin() no próprio banco, então
-- esconder a tela no front não é a única proteção.
--
-- Para virar admin, rode à parte (troque o e-mail):
--   INSERT INTO app_admins (user_id)
--   SELECT id FROM auth.users WHERE email = 'SEU_EMAIL_AQUI'
--   ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS app_admins (
  user_id    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE app_admins ENABLE ROW LEVEL SECURITY;

-- Último acesso ao app (o login do Supabase só muda ao entrar de novo; quem
-- fica logado não gera login). O app chama touch_last_seen() ao abrir.
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $func$
  SELECT EXISTS (SELECT 1 FROM app_admins WHERE user_id = auth.uid());
$func$;

CREATE OR REPLACE FUNCTION touch_last_seen()
RETURNS VOID
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
AS $func$
  INSERT INTO user_profiles (user_id, last_seen_at)
  VALUES (auth.uid(), NOW())
  ON CONFLICT (user_id) DO UPDATE SET last_seen_at = NOW();
$func$;

-- VISÃO GERAL: uma linha por usuário.
-- p_today / p_week_start: dia de estudo de hoje e início da janela de 7 dias,
-- calculados no app (o dia vira às 4h no fuso de quem olha).
-- Versão mais nova (com as colunas da extensão) em extension-health.sql:
-- se rodar este arquivo de novo, rode aquele depois.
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
  conceitos_total   BIGINT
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
         (SELECT COUNT(*) FROM conceitos c2 WHERE c2.user_id = u.id)::BIGINT
  FROM auth.users u
  LEFT JOIN user_profiles p ON p.user_id = u.id
  LEFT JOIN q  ON q.user_id  = u.id
  LEFT JOIN rt ON rt.user_id = u.id
  LEFT JOIN cr ON cr.user_id = u.id
  ORDER BY GREATEST(p.last_seen_at, u.last_sign_in_at, q.last_at) DESC NULLS LAST;
END;
$func$;

-- HISTÓRICO de um usuário desde p_since (timestamp). Uma linha por evento:
--   kind = 'questoes'  title = disciplina, detail = matéria, n1 = questões, n2 = acertos
--   kind = 'revisao'   sessão do timer: ends_at = fim, n1 = segundos, n2 = cards,
--                      detail = 'repeticao' quando foi repetição para fixar
--   kind = 'conceito'  um conceito avaliado: title = título, detail = disc · mat,
--                      n1 = nota (1 difícil, 2 médio, 3 fácil)
--   kind = 'login'     entrada no app (log de auditoria do Supabase, se houver)
DROP FUNCTION IF EXISTS admin_user_activity(UUID, TIMESTAMPTZ);
CREATE FUNCTION admin_user_activity(p_user_id UUID, p_since TIMESTAMPTZ)
RETURNS TABLE (
  kind    TEXT,
  at      TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  title   TEXT,
  detail  TEXT,
  n1      BIGINT,
  n2      BIGINT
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
  SELECT 'questoes'::TEXT, to_timestamp(s.ts / 1000.0), NULL::TIMESTAMPTZ,
         s.disc, s.mat, s.total::BIGINT, s.correct::BIGINT
  FROM sessions s
  WHERE s.user_id = p_user_id AND s.total > 0
    AND to_timestamp(s.ts / 1000.0) >= p_since;

  RETURN QUERY
  SELECT 'revisao'::TEXT, r.created_at, r.updated_at,
         NULL::TEXT, CASE WHEN r.practice THEN 'repeticao' END,
         r.seconds::BIGINT, r.cards::BIGINT
  FROM review_time r
  WHERE r.user_id = p_user_id AND r.created_at >= p_since;

  RETURN QUERY
  SELECT 'conceito'::TEXT, to_timestamp((e->>'ts')::BIGINT / 1000.0), NULL::TIMESTAMPTZ,
         c.titulo, c.disc || ' · ' || c.mat, (e->>'rating')::BIGINT, NULL::BIGINT
  FROM conceitos c
  CROSS JOIN LATERAL jsonb_array_elements(c.reviews) e
  WHERE c.user_id = p_user_id
    AND to_timestamp((e->>'ts')::BIGINT / 1000.0) >= p_since;

  -- Logins: o log de auditoria pode não existir/estar desligado no projeto
  BEGIN
    RETURN QUERY
    SELECT 'login'::TEXT, a.created_at, NULL::TIMESTAMPTZ,
           NULL::TEXT, a.payload->>'action', NULL::BIGINT, NULL::BIGINT
    FROM auth.audit_log_entries a
    WHERE a.payload->>'actor_id' = p_user_id::TEXT
      AND a.payload->>'action' = 'login'
      AND a.created_at >= p_since;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
END;
$func$;

GRANT EXECUTE ON FUNCTION is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION touch_last_seen() TO authenticated;
GRANT EXECUTE ON FUNCTION admin_users_overview(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION admin_user_activity(UUID, TIMESTAMPTZ) TO authenticated;
