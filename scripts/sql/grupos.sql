-- Grupos de estudo com convite + cadastro aberto.
-- Execute no SQL Editor do Supabase. Pode rodar mais de uma vez.
--
-- • Cada usuário está em UM grupo (group_members.user_id é a chave). Entrar em
--   outro grupo pelo código troca de grupo.
-- • Ranking, títulos da semana, conquistas, feed e perfis passam a mostrar só
--   quem é do mesmo grupo. Como? Cada função de ranking atual é RENOMEADA para
--   _<nome>_all (o corpo fica exatamente como está no banco) e no lugar entra
--   uma função de mesmo nome que filtra pelo grupo de quem chama.
-- • As versões _all ficam fechadas: só o service_role (Vercel, lembrete) executa.
--   As novas só respondem para usuário logado (anon fica de fora).
-- • Quem já tem conta entra no grupo "AkatPosse".
-- • Conta nova: o perfil é criado sozinho (nome do cadastro) e, se veio por
--   link de convite, já entra no grupo.

BEGIN;

-- ── Tabelas ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS groups (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 40),
  code       TEXT NOT NULL UNIQUE,
  owner      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS group_members (
  user_id   UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  group_id  UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS group_members_group ON group_members (group_id);

-- Sem policies: leitura e escrita só pelas funções abaixo
ALTER TABLE groups        ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;

-- ── Ajudantes ────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION my_group_id()
RETURNS UUID LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $f$ SELECT group_id FROM group_members WHERE user_id = auth.uid() $f$;

-- Quem eu posso ver: eu mesmo + os membros do meu grupo
CREATE OR REPLACE FUNCTION my_group_peers()
RETURNS SETOF UUID LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $f$
  SELECT auth.uid() WHERE auth.uid() IS NOT NULL
  UNION
  SELECT m.user_id FROM group_members m WHERE m.group_id = my_group_id()
$f$;

-- Código de convite: 6 caracteres sem os ambíguos (0/O, 1/I)
CREATE OR REPLACE FUNCTION new_group_code()
RETURNS TEXT LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $f$
DECLARE
  alphabet CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c TEXT;
BEGIN
  LOOP
    c := '';
    FOR i IN 1..6 LOOP
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::INT, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM groups WHERE code = c);
  END LOOP;
  RETURN c;
END $f$;

-- Coloca o usuário no grupo (troca, se já estava em outro) e apaga o grupo
-- antigo se ficou vazio.
CREATE OR REPLACE FUNCTION set_user_group(p_user UUID, p_group UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $f$
DECLARE old UUID;
BEGIN
  SELECT group_id INTO old FROM group_members WHERE user_id = p_user;
  INSERT INTO group_members (user_id, group_id) VALUES (p_user, p_group)
  ON CONFLICT (user_id) DO UPDATE SET group_id = EXCLUDED.group_id, joined_at = NOW();
  IF old IS NOT NULL AND old <> p_group
     AND NOT EXISTS (SELECT 1 FROM group_members WHERE group_id = old) THEN
    DELETE FROM groups WHERE id = old;
  END IF;
END $f$;

-- ── API dos grupos (app) ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION get_my_group()
RETURNS JSONB LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $f$
  SELECT jsonb_build_object(
    'id', g.id, 'name', g.name, 'code', g.code,
    'is_owner', g.owner = auth.uid(),
    'members', (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id)
  )
  FROM groups g WHERE g.id = my_group_id()
$f$;

CREATE OR REPLACE FUNCTION create_group(p_name TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $f$
DECLARE g UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  INSERT INTO groups (name, code, owner) VALUES (btrim(p_name), new_group_code(), auth.uid())
  RETURNING id INTO g;
  PERFORM set_user_group(auth.uid(), g);
  RETURN get_my_group();
END $f$;

CREATE OR REPLACE FUNCTION join_group(p_code TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $f$
DECLARE g UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  SELECT id INTO g FROM groups WHERE code = upper(btrim(p_code));
  IF g IS NULL THEN RAISE EXCEPTION 'codigo_invalido'; END IF;
  PERFORM set_user_group(auth.uid(), g);
  RETURN get_my_group();
END $f$;

CREATE OR REPLACE FUNCTION rename_group(p_name TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $f$
BEGIN
  UPDATE groups SET name = btrim(p_name) WHERE id = my_group_id() AND owner = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'so_o_dono'; END IF;
  RETURN get_my_group();
END $f$;

-- Nome do grupo de um convite (tela de cadastro, antes do login)
CREATE OR REPLACE FUNCTION group_name_by_code(p_code TEXT)
RETURNS TEXT LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $f$ SELECT name FROM groups WHERE code = upper(btrim(p_code)) $f$;

-- ── Grupo dos fundadores: todo mundo que já tem conta ────────────────────────
DO $$
DECLARE g UUID;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM groups) THEN
    INSERT INTO groups (name, code, owner)
    VALUES ('AkatPosse', new_group_code(), 'd3dfb313-4b94-4c45-875a-17012181cb4a')
    RETURNING id INTO g;
    INSERT INTO group_members (user_id, group_id)
    SELECT id, g FROM auth.users
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
END $$;

-- ── Conta nova: perfil + grupo do convite ────────────────────────────────────
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $f$
DECLARE g UUID;
BEGIN
  INSERT INTO user_profiles (user_id, display_name)
  VALUES (NEW.id, left(COALESCE(NULLIF(btrim(NEW.raw_user_meta_data->>'display_name'), ''),
                                split_part(NEW.email, '@', 1)), 40))
  ON CONFLICT (user_id) DO NOTHING;

  IF NEW.raw_user_meta_data ? 'invite' THEN
    SELECT id INTO g FROM groups WHERE code = upper(btrim(NEW.raw_user_meta_data->>'invite'));
    IF g IS NOT NULL THEN
      INSERT INTO group_members (user_id, group_id) VALUES (NEW.id, g)
      ON CONFLICT (user_id) DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END $f$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ── Funções de ranking: renomeia a atual para _..._all (só na 1ª vez) ────────
DO $$
BEGIN
  IF to_regprocedure('_get_ranking_all()') IS NULL THEN
    ALTER FUNCTION get_ranking() RENAME TO _get_ranking_all; END IF;
  IF to_regprocedure('_get_ranking_since_all(text)') IS NULL THEN
    ALTER FUNCTION get_ranking_since(TEXT) RENAME TO _get_ranking_since_all; END IF;
  IF to_regprocedure('_get_ranking_extras_all(text)') IS NULL THEN
    ALTER FUNCTION get_ranking_extras(TEXT) RENAME TO _get_ranking_extras_all; END IF;
  IF to_regprocedure('_get_ranking_disc_all(text)') IS NULL THEN
    ALTER FUNCTION get_ranking_disc(TEXT) RENAME TO _get_ranking_disc_all; END IF;
  IF to_regprocedure('_get_weekly_stats_all(text)') IS NULL THEN
    ALTER FUNCTION get_weekly_stats(TEXT) RENAME TO _get_weekly_stats_all; END IF;
  IF to_regprocedure('_get_ranking_achievements_all(text)') IS NULL THEN
    ALTER FUNCTION get_ranking_achievements(TEXT) RENAME TO _get_ranking_achievements_all; END IF;
  IF to_regprocedure('_get_ranking_review_time_all(text)') IS NULL THEN
    ALTER FUNCTION get_ranking_review_time(TEXT) RENAME TO _get_ranking_review_time_all; END IF;
  IF to_regprocedure('_get_feed_all(text)') IS NULL THEN
    ALTER FUNCTION get_feed(TEXT) RENAME TO _get_feed_all; END IF;
  IF to_regprocedure('_get_user_profile_all(uuid)') IS NULL THEN
    ALTER FUNCTION get_user_profile(UUID) RENAME TO _get_user_profile_all; END IF;
END $$;

-- ── Novas funções (mesmo nome e colunas), filtradas pelo grupo ───────────────
CREATE OR REPLACE FUNCTION get_ranking()
RETURNS TABLE (user_id UUID, display_name TEXT, avatar_url TEXT, total_questions BIGINT,
               total_correct BIGINT, accuracy NUMERIC, sessions_count BIGINT, big_goal INTEGER)
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $f$
  SELECT r.* FROM _get_ranking_all() r
  WHERE r.user_id IN (SELECT my_group_peers())
  ORDER BY r.total_questions DESC
$f$;

CREATE OR REPLACE FUNCTION get_ranking_since(p_since TEXT)
RETURNS TABLE (user_id UUID, display_name TEXT, avatar_url TEXT, total_questions BIGINT,
               total_correct BIGINT, accuracy NUMERIC, sessions_count BIGINT, big_goal INTEGER)
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $f$
  SELECT r.* FROM _get_ranking_since_all(p_since) r
  WHERE r.user_id IN (SELECT my_group_peers())
  ORDER BY r.total_questions DESC, r.accuracy DESC
$f$;

CREATE OR REPLACE FUNCTION get_ranking_extras(p_since TEXT DEFAULT NULL)
RETURNS TABLE (user_id UUID, study_days TEXT[], top_disc TEXT, top_mat TEXT, top_mat_total BIGINT)
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $f$
  SELECT r.* FROM _get_ranking_extras_all(p_since) r
  WHERE r.user_id IN (SELECT my_group_peers())
$f$;

CREATE OR REPLACE FUNCTION get_ranking_disc(p_since TEXT DEFAULT NULL)
RETURNS TABLE (user_id UUID, disc TEXT, questions BIGINT, days BIGINT, conceitos BIGINT)
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $f$
  SELECT r.* FROM _get_ranking_disc_all(p_since) r
  WHERE r.user_id IN (SELECT my_group_peers())
$f$;

CREATE OR REPLACE FUNCTION get_weekly_stats(p_start TEXT)
RETURNS TABLE (user_id UUID, week_start TEXT, questions BIGINT, conceitos BIGINT, discs BIGINT,
               night_q BIGINT, best_day_q BIGINT, top_disc TEXT, top_disc_q BIGINT,
               weekend_q BIGINT, disc_q JSONB)
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $f$
  SELECT r.* FROM _get_weekly_stats_all(p_start) r
  WHERE r.user_id IN (SELECT my_group_peers())
$f$;

CREATE OR REPLACE FUNCTION get_ranking_achievements(p_since TEXT DEFAULT NULL)
RETURNS TABLE (user_id UUID, total_q BIGINT, total_correct BIGINT, sessions BIGINT, uniq_mats BIGINT,
               uniq_discs BIGINT, best_day_q BIGINT, elite_days BIGINT, study_days TEXT[])
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $f$
  SELECT r.* FROM _get_ranking_achievements_all(p_since) r
  WHERE r.user_id IN (SELECT my_group_peers())
$f$;

CREATE OR REPLACE FUNCTION get_ranking_review_time(p_since TEXT DEFAULT NULL)
RETURNS TABLE (user_id UUID, seconds BIGINT, cards BIGINT)
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $f$
  SELECT r.* FROM _get_ranking_review_time_all(p_since) r
  WHERE r.user_id IN (SELECT my_group_peers())
$f$;

CREATE OR REPLACE FUNCTION get_feed(p_since TEXT)
RETURNS TABLE (user_id UUID, display_name TEXT, avatar_url TEXT, day TEXT, kind TEXT, total BIGINT,
               mats JSONB, streak INT, last_at TIMESTAMPTZ, reactions JSONB)
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $f$
  SELECT r.* FROM _get_feed_all(p_since) r
  WHERE r.user_id IN (SELECT my_group_peers())
  ORDER BY r.last_at DESC, r.kind DESC
$f$;

CREATE OR REPLACE FUNCTION get_user_profile(p_user_id UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $f$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  IF p_user_id NOT IN (SELECT my_group_peers()) THEN RETURN NULL; END IF;
  RETURN _get_user_profile_all(p_user_id);
END $f$;

-- ── Permissões ───────────────────────────────────────────────────────────────
REVOKE ALL ON FUNCTION _get_ranking_all()                    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _get_ranking_since_all(TEXT)          FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _get_ranking_extras_all(TEXT)         FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _get_ranking_disc_all(TEXT)           FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _get_weekly_stats_all(TEXT)           FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _get_ranking_achievements_all(TEXT)   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _get_ranking_review_time_all(TEXT)    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _get_feed_all(TEXT)                   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _get_user_profile_all(UUID)           FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION _get_ranking_extras_all(TEXT) TO service_role;   -- lembrete (api/lembrete.js)

REVOKE ALL ON FUNCTION get_ranking()                    FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_ranking_since(TEXT)          FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_ranking_extras(TEXT)         FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_ranking_disc(TEXT)           FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_weekly_stats(TEXT)           FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_ranking_achievements(TEXT)   FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_ranking_review_time(TEXT)    FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_feed(TEXT)                   FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_user_profile(UUID)           FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_ranking(), get_ranking_since(TEXT), get_ranking_extras(TEXT),
  get_ranking_disc(TEXT), get_weekly_stats(TEXT), get_ranking_achievements(TEXT),
  get_ranking_review_time(TEXT), get_feed(TEXT), get_user_profile(UUID) TO authenticated;

REVOKE ALL ON FUNCTION my_group_id(), my_group_peers(), new_group_code(), set_user_group(UUID, UUID),
  get_my_group(), create_group(TEXT), join_group(TEXT), rename_group(TEXT), group_name_by_code(TEXT),
  handle_new_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION my_group_id(), my_group_peers(), get_my_group(), create_group(TEXT),
  join_group(TEXT), rename_group(TEXT), group_name_by_code(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION group_name_by_code(TEXT) TO anon;   -- convite antes do login

-- ── Perfis e reações: só do próprio grupo ────────────────────────────────────
DROP POLICY IF EXISTS "profiles_select" ON user_profiles;
CREATE POLICY "profiles_select" ON user_profiles FOR SELECT
  USING (user_id IN (SELECT my_group_peers()));

DROP POLICY IF EXISTS "feed_reacoes_select" ON feed_reacoes;
CREATE POLICY "feed_reacoes_select" ON feed_reacoes FOR SELECT
  USING (target_user IN (SELECT my_group_peers()));
DROP POLICY IF EXISTS "feed_reacoes_insert" ON feed_reacoes;
CREATE POLICY "feed_reacoes_insert" ON feed_reacoes FOR INSERT
  WITH CHECK (reactor = auth.uid() AND target_user <> auth.uid()
              AND target_user IN (SELECT my_group_peers()));

COMMIT;
