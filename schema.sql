-- Execute este SQL no painel do Supabase (SQL Editor)

-- SESSIONS
CREATE TABLE sessions (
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
CREATE POLICY "own_sessions" ON sessions FOR ALL USING (auth.uid() = user_id);

-- FLASHCARDS
CREATE TABLE flashcards (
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
CREATE POLICY "own_flashcards" ON flashcards FOR ALL USING (auth.uid() = user_id);

-- USER CONFIG
CREATE TABLE user_config (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  daily INTEGER DEFAULT 30,
  big_goal INTEGER DEFAULT 1000,
  weekly INTEGER DEFAULT 200,
  monthly INTEGER DEFAULT 500
);
ALTER TABLE user_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own_config" ON user_config FOR ALL USING (auth.uid() = user_id);

-- BANCAS (stored as JSON array per user)
CREATE TABLE bancas (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  data JSONB NOT NULL DEFAULT '[]'
);
ALTER TABLE bancas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own_bancas" ON bancas FOR ALL USING (auth.uid() = user_id);

-- DISCIPLINES (stored as JSON blob per user)
CREATE TABLE disciplines (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  data JSONB NOT NULL DEFAULT '{}'
);
ALTER TABLE disciplines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own_disciplines" ON disciplines FOR ALL USING (auth.uid() = user_id);

-- PURGE RECORDS (Protocolo de Limpeza — erros cancelados por matéria)
CREATE TABLE purge_records (
  id             TEXT PRIMARY KEY,
  user_id        UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  disc           TEXT NOT NULL,
  mat            TEXT NOT NULL,
  errors_cleared INTEGER NOT NULL DEFAULT 0,
  purged_at      TEXT NOT NULL,
  created_at     TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE purge_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own_purge_records" ON purge_records FOR ALL USING (auth.uid() = user_id);

-- VERB CONJUGATIONS (exercícios de conjugação verbal)
CREATE TABLE verb_conjugations (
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
CREATE POLICY "own_verb_conjugations" ON verb_conjugations FOR ALL USING (auth.uid() = user_id);

-- VERB SESSIONS (resultados dos exercícios de conjugação)
CREATE TABLE verb_sessions (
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
CREATE POLICY "own_verb_sessions" ON verb_sessions FOR ALL USING (auth.uid() = user_id);

-- MIGRATION: se já criou verb_sessions sem o campo details, execute:
-- ALTER TABLE verb_sessions ADD COLUMN IF NOT EXISTS details JSONB DEFAULT '{}';

-- MIGRATION: adicionar coluna tema nas sessões (tipo de problema estudado)
-- ALTER TABLE sessions ADD COLUMN IF NOT EXISTS tema TEXT;

-- MIGRATION: marcar se flashcard foi gerado de acerto ou erro
-- ALTER TABLE flashcards ADD COLUMN IF NOT EXISTS correct BOOLEAN;

-- QUESTOES (registro individual de questões respondidas — enunciado + classificação)
CREATE TABLE questoes (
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
CREATE POLICY "own_questoes" ON questoes FOR ALL USING (auth.uid() = user_id);

-- QUESTION_DECKS (decks de questões de múltipla escolha — enunciado + alternativas + gabarito)
CREATE TABLE question_decks (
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
CREATE POLICY "profiles_select" ON user_profiles FOR SELECT USING (auth.uid() IS NOT NULL);
-- Cada usuário só escreve o próprio perfil
CREATE POLICY "profiles_insert" ON user_profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "profiles_update" ON user_profiles FOR UPDATE USING (auth.uid() = user_id);

-- MIGRATION: adicionar avatar_url se a tabela já existia sem ela
-- ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;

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
CREATE POLICY "own_stats_resets" ON stats_resets FOR ALL USING (auth.uid() = user_id);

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
        'correct',    COALESCE(SUM(correct), 0),
        'sessions',   COUNT(*),
        'study_days', COUNT(DISTINCT date),
        'first_date', MIN(date),
        'last_date',  MAX(date)
      )
      FROM sessions WHERE user_id = p_user_id
    ),
    'daily', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object('date', d, 'total', t, 'correct', k) ORDER BY d), '[]'::jsonb)
      FROM (SELECT date AS d, SUM(total) AS t, SUM(correct) AS k
            FROM sessions WHERE user_id = p_user_id GROUP BY date) x
    ),
    'by_disc', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object('disc', disc, 'total', t, 'correct', k) ORDER BY t DESC), '[]'::jsonb)
      FROM (SELECT disc, SUM(total) AS t, SUM(correct) AS k
            FROM sessions WHERE user_id = p_user_id GROUP BY disc) x
    ),
    'by_mat', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object('disc', disc, 'mat', mat, 'total', t, 'correct', k) ORDER BY t DESC), '[]'::jsonb)
      FROM (SELECT disc, mat, SUM(total) AS t, SUM(correct) AS k
            FROM sessions WHERE user_id = p_user_id GROUP BY disc, mat) x
    ),
    'errors', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object('type', error_type, 'count', n) ORDER BY n DESC), '[]'::jsonb)
      FROM (SELECT error_type, COUNT(*) AS n
            FROM sessions WHERE user_id = p_user_id AND error_type IS NOT NULL GROUP BY error_type) x
    ),
    'recent', (
      SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.ts DESC), '[]'::jsonb)
      FROM (SELECT ts, date, disc, mat, total, correct, banca, tema, error_type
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
