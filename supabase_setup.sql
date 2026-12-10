-- =====================================================================
-- SETUP COMPLETO DO SUPABASE — study-bi
-- Rode inteiro no SQL Editor de um projeto Supabase NOVO.
-- Idempotente: pode rodar de novo sem quebrar.
-- = schema.sql (normalizado) + tabelas que faltavam:
--   conceitos, diary_entries, notes, skill_tree
-- =====================================================================

-- Execute este SQL no painel do Supabase (SQL Editor)

-- SESSIONS
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  ts BIGINT NOT NULL,
  date TEXT NOT NULL,
  disc TEXT NOT NULL,
  mat TEXT NOT NULL,
  total INTEGER NOT NULL DEFAULT 0,
  correct INTEGER NOT NULL DEFAULT 0,
  banca TEXT DEFAULT 'Não informada',
  source TEXT,
  error_type TEXT CHECK (error_type IS NULL OR error_type IN ('nao_sabia', 'interpretacao', 'distracao', 'pegadinha', 'tempo')),
  tema TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_sessions" ON sessions;
CREATE POLICY "own_sessions" ON sessions FOR ALL USING (auth.uid() = user_id);

-- FLASHCARDS
CREATE TABLE IF NOT EXISTS flashcards (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  ts BIGINT NOT NULL,
  disc TEXT NOT NULL,
  mat TEXT NOT NULL,
  q TEXT NOT NULL,
  a TEXT NOT NULL,
  banca TEXT DEFAULT 'Não informada',
  reviews JSONB DEFAULT '[]',
  ignored BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE flashcards ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_flashcards" ON flashcards;
CREATE POLICY "own_flashcards" ON flashcards FOR ALL USING (auth.uid() = user_id);

-- USER CONFIG
CREATE TABLE IF NOT EXISTS user_config (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  daily INTEGER DEFAULT 30,
  big_goal INTEGER DEFAULT 1000,
  weekly INTEGER DEFAULT 200,
  monthly INTEGER DEFAULT 500
);
ALTER TABLE user_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_config" ON user_config;
CREATE POLICY "own_config" ON user_config FOR ALL USING (auth.uid() = user_id);

-- BANCAS (stored as JSON array per user)
CREATE TABLE IF NOT EXISTS bancas (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  data JSONB NOT NULL DEFAULT '[]'
);
ALTER TABLE bancas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_bancas" ON bancas;
CREATE POLICY "own_bancas" ON bancas FOR ALL USING (auth.uid() = user_id);

-- DISCIPLINES (stored as JSON blob per user)
CREATE TABLE IF NOT EXISTS disciplines (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  data JSONB NOT NULL DEFAULT '{}'
);
ALTER TABLE disciplines ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_disciplines" ON disciplines;
CREATE POLICY "own_disciplines" ON disciplines FOR ALL USING (auth.uid() = user_id);

-- PURGE RECORDS (Protocolo de Limpeza — erros cancelados por matéria)
CREATE TABLE IF NOT EXISTS purge_records (
  id             TEXT PRIMARY KEY,
  user_id        UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  disc           TEXT NOT NULL,
  mat            TEXT NOT NULL,
  errors_cleared INTEGER NOT NULL DEFAULT 0,
  purged_at      TEXT NOT NULL,
  created_at     TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE purge_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_purge_records" ON purge_records;
CREATE POLICY "own_purge_records" ON purge_records FOR ALL USING (auth.uid() = user_id);

-- VERB CONJUGATIONS (exercícios de conjugação verbal)
CREATE TABLE IF NOT EXISTS verb_conjugations (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  ts BIGINT NOT NULL,
  verbo TEXT NOT NULL,
  tempo TEXT NOT NULL,
  eu TEXT NOT NULL,
  tu TEXT NOT NULL,
  ele_ela TEXT NOT NULL,
  nos TEXT NOT NULL,
  vos TEXT NOT NULL,
  eles_elas TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE verb_conjugations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_verb_conjugations" ON verb_conjugations;
CREATE POLICY "own_verb_conjugations" ON verb_conjugations FOR ALL USING (auth.uid() = user_id);

-- VERB SESSIONS (resultados dos exercícios de conjugação)
CREATE TABLE IF NOT EXISTS verb_sessions (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  verb_id TEXT REFERENCES verb_conjugations(id) ON DELETE CASCADE,
  ts BIGINT NOT NULL,
  date TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  details JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE verb_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_verb_sessions" ON verb_sessions;
CREATE POLICY "own_verb_sessions" ON verb_sessions FOR ALL USING (auth.uid() = user_id);

-- MIGRATION: se já criou verb_sessions sem o campo details, execute:
ALTER TABLE verb_sessions ADD COLUMN IF NOT EXISTS details JSONB DEFAULT '{}';

-- MIGRATION: adicionar coluna tema nas sessões (tipo de problema estudado)
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS tema TEXT;

-- MIGRATION: marcar se flashcard foi gerado de acerto ou erro
ALTER TABLE flashcards ADD COLUMN IF NOT EXISTS correct BOOLEAN;

-- QUESTOES (registro individual de questões respondidas — enunciado + classificação)
CREATE TABLE IF NOT EXISTS questoes (
  id          TEXT PRIMARY KEY,
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  ts          BIGINT NOT NULL,
  date        TEXT NOT NULL,
  disc        TEXT NOT NULL,
  mat         TEXT NOT NULL,
  banca       TEXT DEFAULT 'Não informada',
  enunciado   TEXT,
  correto     BOOLEAN NOT NULL DEFAULT false,
  error_type  TEXT,
  tema        TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE questoes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_questoes" ON questoes;
CREATE POLICY "own_questoes" ON questoes FOR ALL USING (auth.uid() = user_id);

-- QUESTION_DECKS (decks de questões de múltipla escolha — enunciado + alternativas + gabarito)
CREATE TABLE IF NOT EXISTS question_decks (
  id            TEXT PRIMARY KEY,
  user_id       UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  ts            BIGINT NOT NULL,
  name          TEXT NOT NULL,
  disc          TEXT,
  mat           TEXT,
  questions     JSONB NOT NULL DEFAULT '[]',   -- QuizQuestion[]: { id, type?, question, options[], correct }  (type 'boolean' = Certo/Errado)
  last_score    INT,                            -- acertos na última resolução
  last_total    INT,
  last_taken_at BIGINT,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE question_decks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_question_decks" ON question_decks;
CREATE POLICY "own_question_decks" ON question_decks FOR ALL USING (auth.uid() = user_id);

-- USER PROFILES (nome público para o ranking competitivo)
-- MIGRATION: execute no SQL Editor do Supabase
CREATE TABLE IF NOT EXISTS user_profiles (
  user_id      UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT '',
  avatar_url   TEXT,
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
-- Qualquer usuário autenticado pode ler perfis (necessário para o ranking)
DROP POLICY IF EXISTS "profiles_select" ON user_profiles;
CREATE POLICY "profiles_select" ON user_profiles FOR SELECT USING (auth.uid() IS NOT NULL);
-- Cada usuário só escreve o próprio perfil
DROP POLICY IF EXISTS "profiles_insert" ON user_profiles;
CREATE POLICY "profiles_insert" ON user_profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "profiles_update" ON user_profiles;
CREATE POLICY "profiles_update" ON user_profiles FOR UPDATE USING (auth.uid() = user_id);

-- MIGRATION: adicionar avatar_url se a tabela já existia sem ela
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- MIGRATION: concurso que o usuário estuda (selo ao lado do nome no ranking)
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS concurso TEXT;

-- RANKING FUNCTION: agrega stats de todos os usuários (SECURITY DEFINER bypassa RLS)
-- MIGRATION: execute no SQL Editor do Supabase
-- Se a função já existe sem avatar_url: DROP FUNCTION get_ranking(); antes de criar.
DROP FUNCTION IF EXISTS get_ranking();
CREATE FUNCTION get_ranking()
RETURNS TABLE (
  user_id         UUID,
  display_name    TEXT,
  avatar_url      TEXT,
  total_questions BIGINT,
  total_correct   BIGINT,
  accuracy        NUMERIC,
  sessions_count  BIGINT,
  big_goal        INTEGER
)
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
AS $func$
  SELECT
    u.user_id,
    COALESCE(NULLIF(p.display_name, ''), 'Sem nome')   AS display_name,
    p.avatar_url                                        AS avatar_url,
    COALESCE(SUM(s.total),   0)::BIGINT                AS total_questions,
    COALESCE(SUM(s.correct), 0)::BIGINT                AS total_correct,
    CASE WHEN SUM(s.total) > 0
      THEN ROUND(SUM(s.correct)::NUMERIC / SUM(s.total) * 100, 1)
      ELSE 0
    END                                                AS accuracy,
    COUNT(s.id)::BIGINT                                AS sessions_count,
    COALESCE(c.big_goal, 1000)                         AS big_goal
  -- Base = quem tem perfil OU sessões: usuário novo (0 questões) também aparece.
  FROM (SELECT user_id FROM user_profiles UNION SELECT user_id FROM sessions) u
  LEFT JOIN sessions      s ON s.user_id = u.user_id
  LEFT JOIN user_profiles p ON p.user_id = u.user_id
  LEFT JOIN user_config   c ON c.user_id = u.user_id
  GROUP BY u.user_id, p.display_name, p.avatar_url, c.big_goal
  ORDER BY total_questions DESC;
$func$;

-- RANKING DA TEMPORADA: igual ao get_ranking, mas só conta sessões com date >= p_since.
CREATE OR REPLACE FUNCTION get_ranking_since(p_since TEXT)
RETURNS TABLE (
  user_id         UUID,
  display_name    TEXT,
  avatar_url      TEXT,
  total_questions BIGINT,
  total_correct   BIGINT,
  accuracy        NUMERIC,
  sessions_count  BIGINT,
  big_goal        INTEGER
)
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
AS $func$
  SELECT
    u.user_id,
    COALESCE(NULLIF(p.display_name, ''), 'Sem nome')   AS display_name,
    p.avatar_url                                        AS avatar_url,
    COALESCE(SUM(s.total),   0)::BIGINT                AS total_questions,
    COALESCE(SUM(s.correct), 0)::BIGINT                AS total_correct,
    CASE WHEN SUM(s.total) > 0
      THEN ROUND(SUM(s.correct)::NUMERIC / SUM(s.total) * 100, 1)
      ELSE 0
    END                                                AS accuracy,
    COUNT(s.id)::BIGINT                                AS sessions_count,
    COALESCE(c.big_goal, 1000)                         AS big_goal
  FROM (SELECT user_id FROM user_profiles UNION SELECT user_id FROM sessions) u
  LEFT JOIN sessions      s ON s.user_id = u.user_id AND s.date >= p_since
  LEFT JOIN user_profiles p ON p.user_id = u.user_id
  LEFT JOIN user_config   c ON c.user_id = u.user_id
  GROUP BY u.user_id, p.display_name, p.avatar_url, c.big_goal
  ORDER BY total_questions DESC, accuracy DESC;
$func$;

-- RANKING · EXTRAS: datas de estudo (histórico completo) e matéria com mais
-- questões desde p_since (NULL = desde sempre). O ranking mostra sequência,
-- dias estudados e o selo da matéria principal (não mostra taxa de acerto).
DROP FUNCTION IF EXISTS get_ranking_days();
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
  WITH days AS (
    SELECT s.user_id, ARRAY_AGG(DISTINCT s.date ORDER BY s.date) AS study_days
    FROM sessions s
    WHERE s.total > 0
    GROUP BY s.user_id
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

-- RANKING · POR DISCIPLINA: questões, dias estudados e conceitos de cada
-- usuário em cada disciplina, desde p_since (NULL = desde sempre). Usado no
-- selo da disciplina principal, na contagem de conceitos e no filtro por disciplina.
CREATE OR REPLACE FUNCTION get_ranking_disc(p_since TEXT DEFAULT NULL)
RETURNS TABLE (
  user_id   UUID,
  disc      TEXT,
  questions BIGINT,
  days      BIGINT,
  conceitos BIGINT
)
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
AS $func$
  WITH q AS (
    SELECT s.user_id, s.disc, SUM(s.total)::BIGINT AS questions, COUNT(DISTINCT s.date)::BIGINT AS days
    FROM sessions s
    WHERE s.total > 0 AND (p_since IS NULL OR s.date >= p_since)
    GROUP BY s.user_id, s.disc
  ),
  c AS (
    SELECT k.user_id, k.disc, COUNT(*)::BIGINT AS conceitos
    FROM conceitos k
    WHERE p_since IS NULL
       OR (to_timestamp(k.ts / 1000.0) AT TIME ZONE 'America/Sao_Paulo')::date >= p_since::date
    GROUP BY k.user_id, k.disc
  )
  SELECT COALESCE(q.user_id, c.user_id), COALESCE(q.disc, c.disc),
         COALESCE(q.questions, 0), COALESCE(q.days, 0), COALESCE(c.conceitos, 0)
  FROM q FULL OUTER JOIN c ON c.user_id = q.user_id AND c.disc = q.disc;
$func$;

-- TÍTULOS DA SEMANA: números de cada usuário por semana (segunda a domingo)
-- desde p_start: questões, conceitos, disciplinas distintas, questões entre 22h
-- e 4h (Coruja), maior dia (Maratonista) e disciplina com mais questões
-- (Especialista), questões no sábado/domingo (Fim de Semana Raiz) e questões
-- por disciplina (Reis de cada matéria). Os títulos são calculados no app.
DROP FUNCTION IF EXISTS get_weekly_stats(TEXT);
CREATE FUNCTION get_weekly_stats(p_start TEXT)
RETURNS TABLE (
  user_id    UUID,
  week_start TEXT,
  questions  BIGINT,
  conceitos  BIGINT,
  discs      BIGINT,
  night_q    BIGINT,
  best_day_q BIGINT,
  top_disc   TEXT,
  top_disc_q BIGINT,
  weekend_q  BIGINT,
  disc_q     JSONB
)
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
AS $func$
  WITH base AS (
    SELECT s.user_id, s.date, trim(s.disc) AS disc, s.total,
           to_char(date_trunc('week', s.date::date), 'YYYY-MM-DD') AS wk,
           EXTRACT(HOUR FROM to_timestamp(s.ts / 1000.0) AT TIME ZONE 'America/Sao_Paulo') AS hr
    FROM sessions s
    WHERE s.total > 0 AND s.date >= p_start
  ),
  agg AS (
    SELECT user_id, wk,
           SUM(total)::BIGINT AS questions,
           COUNT(DISTINCT lower(disc))::BIGINT AS discs,
           SUM(CASE WHEN hr >= 22 OR hr < 4 THEN total ELSE 0 END)::BIGINT AS night_q,
           SUM(CASE WHEN EXTRACT(ISODOW FROM date::date) IN (6, 7) THEN total ELSE 0 END)::BIGINT AS weekend_q
    FROM base GROUP BY user_id, wk
  ),
  dq AS (
    SELECT user_id, wk, jsonb_object_agg(d, t) AS disc_q
    FROM (SELECT user_id, wk, lower(disc) AS d, SUM(total)::BIGINT AS t
          FROM base GROUP BY user_id, wk, lower(disc)) z
    GROUP BY user_id, wk
  ),
  dmax AS (
    SELECT user_id, wk, MAX(t)::BIGINT AS best_day_q
    FROM (SELECT user_id, wk, date, SUM(total) AS t FROM base GROUP BY user_id, wk, date) x
    GROUP BY user_id, wk
  ),
  dtop AS (
    SELECT DISTINCT ON (user_id, wk) user_id, wk, disc AS top_disc, t AS top_disc_q
    FROM (SELECT user_id, wk, MIN(disc) AS disc, SUM(total)::BIGINT AS t
          FROM base GROUP BY user_id, wk, lower(disc)) y
    ORDER BY user_id, wk, t DESC, disc
  ),
  s AS (
    SELECT a.*, d.best_day_q, t.top_disc, t.top_disc_q, q.disc_q
    FROM agg a
    JOIN dmax d ON d.user_id = a.user_id AND d.wk = a.wk
    JOIN dtop t ON t.user_id = a.user_id AND t.wk = a.wk
    JOIN dq   q ON q.user_id = a.user_id AND q.wk = a.wk
  ),
  c AS (
    SELECT k.user_id,
           to_char(date_trunc('week', (to_timestamp(k.ts / 1000.0) AT TIME ZONE 'America/Sao_Paulo' - INTERVAL '4 hours')::date), 'YYYY-MM-DD') AS wk,
           COUNT(*)::BIGINT AS conceitos
    FROM conceitos k
    WHERE (to_timestamp(k.ts / 1000.0) AT TIME ZONE 'America/Sao_Paulo' - INTERVAL '4 hours')::date >= p_start::date
    GROUP BY 1, 2
  )
  SELECT COALESCE(s.user_id, c.user_id), COALESCE(s.wk, c.wk),
         COALESCE(s.questions, 0), COALESCE(c.conceitos, 0),
         COALESCE(s.discs, 0), COALESCE(s.night_q, 0),
         COALESCE(s.best_day_q, 0), s.top_disc, COALESCE(s.top_disc_q, 0),
         COALESCE(s.weekend_q, 0), COALESCE(s.disc_q, '{}'::jsonb)
  FROM s FULL OUTER JOIN c ON c.user_id = s.user_id AND c.wk = s.wk;
$func$;

-- RANKING · CONQUISTAS: números de cada usuário desde p_since (NULL = sempre)
-- para avaliar o catálogo de conquistas no app (mesmas regras do dashboard).
CREATE OR REPLACE FUNCTION get_ranking_achievements(p_since TEXT DEFAULT NULL)
RETURNS TABLE (
  user_id       UUID,
  total_q       BIGINT,
  total_correct BIGINT,
  sessions      BIGINT,
  uniq_mats     BIGINT,
  uniq_discs    BIGINT,
  best_day_q    BIGINT,
  elite_days    BIGINT,
  study_days    TEXT[]
)
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
AS $func$
  WITH s AS (
    SELECT * FROM sessions WHERE p_since IS NULL OR date >= p_since
  ),
  per_day AS (
    SELECT user_id, date, SUM(total) AS t, SUM(correct) AS c
    FROM s GROUP BY user_id, date
  ),
  days AS (
    SELECT user_id,
           MAX(t)::BIGINT AS best_day_q,
           COUNT(*) FILTER (WHERE t >= 10 AND ROUND(100.0 * c / NULLIF(t, 0)) >= 80)::BIGINT AS elite_days,
           ARRAY_AGG(date ORDER BY date) FILTER (WHERE t > 0) AS study_days
    FROM per_day GROUP BY user_id
  )
  SELECT s.user_id,
         SUM(s.total)::BIGINT, SUM(s.correct)::BIGINT, COUNT(*)::BIGINT,
         COUNT(DISTINCT s.mat)::BIGINT, COUNT(DISTINCT s.disc)::BIGINT,
         d.best_day_q, d.elite_days, d.study_days
  FROM s JOIN days d ON d.user_id = s.user_id
  GROUP BY s.user_id, d.best_day_q, d.elite_days, d.study_days;
$func$;

-- RANK_CARDS (EloCards — alta incidência, ranqueados por frequência em provas)
CREATE TABLE IF NOT EXISTS rank_cards (
  id             TEXT PRIMARY KEY,
  user_id        UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  ts             BIGINT NOT NULL,
  disciplina     TEXT NOT NULL,
  materia        TEXT NOT NULL DEFAULT '',
  modalidade     TEXT NOT NULL DEFAULT 'EloCards de Alta Incidência',
  elo            TEXT NOT NULL,
  bloco_tematico TEXT NOT NULL,
  prioridade     INT NOT NULL DEFAULT 1,
  incidencia     INT NOT NULL DEFAULT 1,
  q              TEXT NOT NULL,
  a              TEXT NOT NULL,
  reviews        JSONB NOT NULL DEFAULT '[]',
  ignored        BOOLEAN DEFAULT FALSE,
  created_at     TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE rank_cards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rank_cards_owner" ON rank_cards;
CREATE POLICY "rank_cards_owner" ON rank_cards
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Adicionar coluna mastered na tabela rank_cards (rodar se a tabela já existir)
ALTER TABLE rank_cards ADD COLUMN IF NOT EXISTS mastered BOOLEAN DEFAULT FALSE;

-- STATS RESETS (Marco Zero — reinício de ciclo de estatísticas por matéria)
-- Guarda a data a partir da qual a taxa de acerto e a medalha de uma matéria
-- passam a ser contadas. O histórico anterior é preservado (nada é apagado).
-- MIGRATION: execute no SQL Editor do Supabase
CREATE TABLE IF NOT EXISTS stats_resets (
  id            TEXT PRIMARY KEY,
  user_id       UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  disc          TEXT NOT NULL,
  mat           TEXT NOT NULL,
  baseline_date TEXT NOT NULL,               -- 'YYYY-MM-DD', mesmo formato de sessions.date
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, disc, mat)                -- um único marco ativo por matéria
);
ALTER TABLE stats_resets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_stats_resets" ON stats_resets;
CREATE POLICY "own_stats_resets" ON stats_resets FOR ALL USING (auth.uid() = user_id);

-- =====================================================================
-- TABELAS QUE NÃO ESTAVAM NO schema.sql (inferidas do código)
-- =====================================================================

-- CONCEITOS (src/store/slices/conceitosSlice.ts) — id gerado no cliente
CREATE TABLE IF NOT EXISTS conceitos (
  id         TEXT PRIMARY KEY,
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  ts         BIGINT NOT NULL,
  disc       TEXT NOT NULL,
  mat        TEXT NOT NULL,
  titulo     TEXT NOT NULL DEFAULT '',
  conteudo   TEXT NOT NULL DEFAULT '',
  reviews    JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE conceitos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_conceitos" ON conceitos;
CREATE POLICY "own_conceitos" ON conceitos FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- DIARY ENTRIES (src/components/diario/Diario.tsx) — upsert por (user_id, date)
CREATE TABLE IF NOT EXISTS diary_entries (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  date       TEXT NOT NULL,
  atacou     TEXT NOT NULL DEFAULT '',
  resistiu   TEXT NOT NULL DEFAULT '',
  reforco    TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, date)
);
ALTER TABLE diary_entries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_diary_entries" ON diary_entries;
CREATE POLICY "own_diary_entries" ON diary_entries FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- NOTES (src/components/notas/Caderno.tsx) — id gerado pelo banco
CREATE TABLE IF NOT EXISTS notes (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title      TEXT NOT NULL DEFAULT '',
  content    TEXT NOT NULL DEFAULT '',
  disc       TEXT NOT NULL DEFAULT '',
  mat        TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_notes" ON notes;
CREATE POLICY "own_notes" ON notes FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- SKILL TREE (global, usada pelos seeds seed_skill_tree*.sql) — leitura p/ logados
CREATE TABLE IF NOT EXISTS skill_tree (
  id         BIGSERIAL PRIMARY KEY,
  data       JSONB NOT NULL,
  version    INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE skill_tree ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "skill_tree_read" ON skill_tree;
CREATE POLICY "skill_tree_read" ON skill_tree FOR SELECT USING (auth.uid() IS NOT NULL);

-- NÍVEIS DE MATÉRIA (Conceitos) — mapa disc → mat → nível, uma linha por usuário
CREATE TABLE IF NOT EXISTS mat_levels (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  data    JSONB NOT NULL DEFAULT '{}'
);
ALTER TABLE mat_levels ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_mat_levels" ON mat_levels;
CREATE POLICY "own_mat_levels" ON mat_levels FOR ALL USING (auth.uid() = user_id);

-- PERFIL PÚBLICO DE USUÁRIO (tela /perfil/:id, aberta a partir do Ranking)
-- SECURITY DEFINER: lê sessões de outro usuário apesar do RLS, mas só devolve
-- agregados + histórico de sessões (nunca e-mail). Exige estar logado.
CREATE OR REPLACE FUNCTION get_user_profile(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $func$
DECLARE
  -- Acertos e erros são pessoais: só voltam quando o perfil é o do próprio usuário.
  v_me BOOLEAN := auth.uid() = p_user_id;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  RETURN jsonb_build_object(
    'profile', (
      SELECT jsonb_build_object(
        'user_id',      u.id,
        'display_name', COALESCE(NULLIF(p.display_name, ''), 'Sem nome'),
        'avatar_url',   p.avatar_url,
        'joined_at',    u.created_at,
        'big_goal',     COALESCE(c.big_goal, 1000),
        'daily_goal',   COALESCE(c.daily, 30)
      )
      FROM auth.users u
      LEFT JOIN user_profiles p ON p.user_id = u.id
      LEFT JOIN user_config   c ON c.user_id = u.id
      WHERE u.id = p_user_id
    ),
    'totals', (
      SELECT jsonb_build_object(
        'questions',  COALESCE(SUM(total), 0),
        'correct',    CASE WHEN v_me THEN COALESCE(SUM(correct), 0) ELSE 0 END,
        'sessions',   COUNT(*),
        'study_days', COUNT(DISTINCT date),
        'first_date', MIN(date),
        'last_date',  MAX(date)
      )
      FROM sessions WHERE user_id = p_user_id
    ),
    'daily', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object('date', d, 'total', t, 'correct', CASE WHEN v_me THEN k ELSE 0 END) ORDER BY d), '[]'::jsonb)
      FROM (SELECT date AS d, SUM(total) AS t, SUM(correct) AS k
            FROM sessions WHERE user_id = p_user_id GROUP BY date) x
    ),
    'by_disc', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object('disc', disc, 'total', t, 'correct', CASE WHEN v_me THEN k ELSE 0 END,
                                                   'days', n, 'last_date', l) ORDER BY t DESC), '[]'::jsonb)
      FROM (SELECT disc, SUM(total) AS t, SUM(correct) AS k, COUNT(DISTINCT date) AS n, MAX(date) AS l
            FROM sessions WHERE user_id = p_user_id GROUP BY disc) x
    ),
    'by_mat', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object('disc', disc, 'mat', mat, 'total', t, 'correct', CASE WHEN v_me THEN k ELSE 0 END,
                                                   'days', n, 'first_date', f, 'last_date', l) ORDER BY t DESC), '[]'::jsonb)
      FROM (SELECT disc, mat, SUM(total) AS t, SUM(correct) AS k, COUNT(DISTINCT date) AS n, MIN(date) AS f, MAX(date) AS l
            FROM sessions WHERE user_id = p_user_id GROUP BY disc, mat) x
    ),
    -- Questões por hora do dia (horário de Brasília)
    'by_hour', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object('hour', h, 'total', t) ORDER BY h), '[]'::jsonb)
      FROM (SELECT EXTRACT(HOUR FROM to_timestamp(ts / 1000.0) AT TIME ZONE 'America/Sao_Paulo')::INT AS h,
                   SUM(total) AS t
            FROM sessions WHERE user_id = p_user_id AND total > 0 GROUP BY 1) x
    ),
    'errors', CASE WHEN v_me THEN (
      SELECT COALESCE(jsonb_agg(jsonb_build_object('type', error_type, 'count', n) ORDER BY n DESC), '[]'::jsonb)
      FROM (SELECT error_type, COUNT(*) AS n
            FROM sessions WHERE user_id = p_user_id AND error_type IS NOT NULL GROUP BY error_type) x
    ) ELSE '[]'::jsonb END,
    'recent', (
      SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.ts DESC), '[]'::jsonb)
      FROM (SELECT ts, date, disc, mat, total,
                   CASE WHEN v_me THEN correct ELSE 0 END AS correct,
                   banca, tema,
                   CASE WHEN v_me THEN error_type END AS error_type
            FROM sessions WHERE user_id = p_user_id ORDER BY ts DESC LIMIT 50) x
    ),
    'counts', jsonb_build_object(
      'flashcards', (SELECT COUNT(*) FROM flashcards WHERE user_id = p_user_id),
      'conceitos',  (SELECT COUNT(*) FROM conceitos  WHERE user_id = p_user_id),
      'rank_cards', (SELECT COUNT(*) FROM rank_cards WHERE user_id = p_user_id)
    )
  );
END;
$func$;
