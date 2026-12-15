-- Caderno de erros: conceito criado a partir de uma questão errada guarda a
-- origem, para a questão mostrar "já virou conceito" e não duplicar.
ALTER TABLE conceitos ADD COLUMN IF NOT EXISTS origem_questao_id TEXT;
