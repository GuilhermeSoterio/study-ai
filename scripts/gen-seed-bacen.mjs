// Gera seed_skill_tree_bacen.sql a partir de src/lib/skillTreeBacen.ts
// Uso: node scripts/gen-seed-bacen.mjs
import { readFile, writeFile, unlink } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, resolve } from 'node:path'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const src = resolve(root, 'src/lib/skillTreeBacen.ts')
const out = resolve(root, 'seed_skill_tree_bacen.sql')

// O .ts é JS válido tirando o import de tipo e a anotação — transpila na mão.
const ts = await readFile(src, 'utf8')
const js = ts
  .replace(/^import type .*$/m, '')
  .replace(/SKILL_FOREST_BACEN: TNode\[\]/, 'SKILL_FOREST_BACEN')
  .replace(/: Record<string, (?:string\[\]|Record<string, number>)>/g, '')
  .replace(/\(n: TNode\)/g, '(n)')

const tmp = resolve(root, 'scripts/.tree.tmp.mjs')
await writeFile(tmp, js, 'utf8')
const { SKILL_FOREST_BACEN: forest } = await import(pathToFileURL(tmp).href)
await unlink(tmp)

// ── Validação ────────────────────────────────────────────────────────────────
const ids = new Set()
const mats = new Map()
let nodes = 0
const walk = (n, disc) => {
  nodes++
  if (ids.has(n.id)) throw new Error(`id duplicado: ${n.id}`)
  ids.add(n.id)
  if (n.mat) {
    const key = `${n.disc}::${n.mat}`
    if (mats.has(key)) throw new Error(`disc+mat duplicado: ${key}`)
    mats.set(key, n.id)
  }
  n.children?.forEach(c => walk(c, disc))
}
forest.forEach(r => walk(r, r.disc))

// ── Normalização para o formato do seed (type + children sempre presentes) ────
const norm = (n, isRoot) => ({
  id: n.id,
  label: n.label,
  type: isRoot ? 'discipline' : 'subject',
  ...(n.disc ? { disc: n.disc } : {}),
  ...(n.mat ? { mat: n.mat } : {}),
  ...(n.icon ? { icon: n.icon } : {}),
  children: (n.children ?? []).map(c => norm(c, false)),
})
const data = forest.map(r => norm(r, true))

const sql = `-- Seed da Skill Tree — BACEN (Analista, Tecnologia da Informação)
-- Gerado a partir de src/lib/skillTreeBacen.ts por scripts/gen-seed-bacen.mjs
-- NÃO edite à mão: edite o .ts e rode \`node scripts/gen-seed-bacen.mjs\`
-- type: "discipline" = nó raiz (sem mat), "subject" = matéria (com mat)
--
-- A tabela skill_tree é global (uma árvore por instalação), então este seed
-- SUBSTITUI a árvore atual. Para voltar à árvore antiga, rode seed_skill_tree.sql.
-- Rode no Supabase SQL Editor.

BEGIN;

DELETE FROM skill_tree;

INSERT INTO skill_tree (data, version) VALUES ($$
${JSON.stringify(data, null, 2)}
$$::jsonb, 2);

COMMIT;
`

await writeFile(out, sql, 'utf8')

const discs = forest.length
const materias = mats.size
console.log(`OK  ${out}`)
console.log(`    ${discs} disciplinas, ${materias} matérias, ${nodes} nós`)
for (const r of forest) {
  let c = 0
  const count = n => { if (n.mat) c++; n.children?.forEach(count) }
  r.children?.forEach(count)
  console.log(`    ${r.icon} ${r.label}: ${c}`)
}
