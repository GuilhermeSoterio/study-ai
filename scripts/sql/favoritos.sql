-- Favoritos nos conceitos: o usuário marca cards importantes durante a revisão
-- e pode treinar só eles (aba Revisar → "Só favoritos").
ALTER TABLE conceitos ADD COLUMN IF NOT EXISTS favorito BOOLEAN NOT NULL DEFAULT false;
