-- Unifica disciplinas/matérias que só diferem em maiúsculas ou espaços
-- ("funções do estado" → "Funções do Estado") nas tabelas sessions e questoes.
-- Por usuário, escolhe a grafia que começa com maiúscula e, entre essas, a mais usada.
-- Rodar no SQL Editor do Supabase. Pode rodar mais de uma vez sem problema.

BEGIN;

-- ── sessions: disciplina ──────────────────────────────────────────────────────
WITH v AS (
  SELECT user_id, lower(btrim(disc)) AS k, btrim(disc) AS label, count(*) AS n
  FROM sessions GROUP BY 1, 2, 3
), c AS (
  SELECT DISTINCT ON (user_id, k) user_id, k, label
  FROM v ORDER BY user_id, k, (left(label, 1) <> lower(left(label, 1))) DESC, n DESC
)
UPDATE sessions s SET disc = c.label
FROM c
WHERE s.user_id = c.user_id AND lower(btrim(s.disc)) = c.k AND s.disc <> c.label;

-- ── sessions: matéria ─────────────────────────────────────────────────────────
WITH v AS (
  SELECT user_id, lower(btrim(mat)) AS k, btrim(mat) AS label, count(*) AS n
  FROM sessions GROUP BY 1, 2, 3
), c AS (
  SELECT DISTINCT ON (user_id, k) user_id, k, label
  FROM v ORDER BY user_id, k, (left(label, 1) <> lower(left(label, 1))) DESC, n DESC
)
UPDATE sessions s SET mat = c.label
FROM c
WHERE s.user_id = c.user_id AND lower(btrim(s.mat)) = c.k AND s.mat <> c.label;

-- ── questoes: disciplina ──────────────────────────────────────────────────────
WITH v AS (
  SELECT user_id, lower(btrim(disc)) AS k, btrim(disc) AS label, count(*) AS n
  FROM questoes GROUP BY 1, 2, 3
), c AS (
  SELECT DISTINCT ON (user_id, k) user_id, k, label
  FROM v ORDER BY user_id, k, (left(label, 1) <> lower(left(label, 1))) DESC, n DESC
)
UPDATE questoes q SET disc = c.label
FROM c
WHERE q.user_id = c.user_id AND lower(btrim(q.disc)) = c.k AND q.disc <> c.label;

-- ── questoes: matéria ─────────────────────────────────────────────────────────
WITH v AS (
  SELECT user_id, lower(btrim(mat)) AS k, btrim(mat) AS label, count(*) AS n
  FROM questoes GROUP BY 1, 2, 3
), c AS (
  SELECT DISTINCT ON (user_id, k) user_id, k, label
  FROM v ORDER BY user_id, k, (left(label, 1) <> lower(left(label, 1))) DESC, n DESC
)
UPDATE questoes q SET mat = c.label
FROM c
WHERE q.user_id = c.user_id AND lower(btrim(q.mat)) = c.k AND q.mat <> c.label;

COMMIT;
