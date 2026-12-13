-- Tempo de revisão dos conceitos (timer da aba Revisar).
-- Execute no SQL Editor do Supabase. Pode rodar mais de uma vez.
--
-- Uma linha por sessão de revisão; o app atualiza a mesma linha (upsert pelo id)
-- a cada card, então fechar a página no meio não perde o tempo.
-- `seconds` é só tempo ativo (pausa com a aba oculta ou 2 min sem interação).
-- `date` é o dia de estudo (vira às 4h), igual a sessions.date.

CREATE TABLE IF NOT EXISTS review_time (
  id         UUID PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  date       TEXT NOT NULL,
  seconds    INTEGER NOT NULL DEFAULT 0 CHECK (seconds >= 0 AND seconds <= 86400),
  cards      INTEGER NOT NULL DEFAULT 0 CHECK (cards >= 0),
  practice   BOOLEAN NOT NULL DEFAULT FALSE,   -- repetição para fixar
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS review_time_user_date ON review_time (user_id, date);

ALTER TABLE review_time ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "review_time_select" ON review_time;
CREATE POLICY "review_time_select" ON review_time FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "review_time_insert" ON review_time;
CREATE POLICY "review_time_insert" ON review_time FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "review_time_update" ON review_time;
CREATE POLICY "review_time_update" ON review_time FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- RANKING · TEMPO DE REVISÃO: segundos de revisão de cada usuário desde p_since
-- (NULL = desde sempre). SECURITY DEFINER para somar o de todos sem expor as linhas.
CREATE OR REPLACE FUNCTION get_ranking_review_time(p_since TEXT DEFAULT NULL)
RETURNS TABLE (
  user_id UUID,
  seconds BIGINT,
  cards   BIGINT
)
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
AS $func$
  SELECT r.user_id, SUM(r.seconds)::BIGINT, SUM(r.cards)::BIGINT
  FROM review_time r
  WHERE p_since IS NULL OR r.date >= p_since
  GROUP BY r.user_id;
$func$;

GRANT EXECUTE ON FUNCTION get_ranking_review_time(TEXT) TO authenticated;
