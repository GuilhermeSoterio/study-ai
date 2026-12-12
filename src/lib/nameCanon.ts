// Nomes de disciplina/matéria sem diferença de maiúsculas e espaços:
// "funções do estado", "Funções do Estado" e "Funções  do Estado " viram a mesma
// matéria. A grafia escolhida (canônica) é, nesta ordem: a da árvore/config de
// disciplinas; a que começa com maiúscula; a mais usada nas sessões.

export const nameKey = (s: string | null | undefined) =>
  (s ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

type Named = { disc: string; mat: string }
export type Canon = (disc: string, mat: string) => Named

const startsUpper = (s: string) => s.charAt(0) !== s.charAt(0).toLowerCase()

/** Escolhe a melhor grafia entre as variantes vistas (prefere maiúscula inicial, depois a mais usada). */
function pickBest(votes: Map<string, number>): string {
  let best = '', bestN = -1, bestUp = false
  for (const [label, n] of votes) {
    const up = startsUpper(label)
    if ((up && !bestUp) || (up === bestUp && n > bestN)) { best = label; bestN = n; bestUp = up }
  }
  return best
}

export function buildCanon(discMap: Record<string, string[]>, rows: Named[]): Canon {
  const discCanon = new Map<string, string>()
  const matCanon  = new Map<string, string>()

  // 1) Grafia oficial: árvore / config de disciplinas
  for (const [d, mats] of Object.entries(discMap)) {
    const dk = nameKey(d)
    if (dk && !discCanon.has(dk)) discCanon.set(dk, d.trim())
    for (const m of mats) {
      const mk = nameKey(m)
      if (mk && !matCanon.has(mk)) matCanon.set(mk, m.trim())
    }
  }

  // 2) Fora da árvore: a melhor grafia vista nas sessões
  const discVotes = new Map<string, Map<string, number>>()
  const matVotes  = new Map<string, Map<string, number>>()
  const vote = (map: Map<string, Map<string, number>>, raw: string) => {
    const k = nameKey(raw)
    if (!k) return
    const label = raw.trim().replace(/\s+/g, ' ')
    const v = map.get(k) ?? new Map<string, number>()
    v.set(label, (v.get(label) ?? 0) + 1)
    map.set(k, v)
  }
  for (const r of rows) { vote(discVotes, r.disc); vote(matVotes, r.mat) }
  for (const [k, v] of discVotes) if (!discCanon.has(k)) discCanon.set(k, pickBest(v))
  for (const [k, v] of matVotes)  if (!matCanon.has(k))  matCanon.set(k, pickBest(v))

  return (disc, mat) => ({
    disc: discCanon.get(nameKey(disc)) ?? disc,
    mat:  matCanon.get(nameKey(mat))  ?? mat,
  })
}

/** Aplica a grafia canônica numa lista (só cria objeto novo quando muda algo). */
export function canonRows<T extends Named>(rows: T[], canon: Canon): T[] {
  return rows.map(r => {
    const c = canon(r.disc, r.mat)
    return c.disc === r.disc && c.mat === r.mat ? r : { ...r, disc: c.disc, mat: c.mat }
  })
}

/** Remove matérias repetidas por diferença de maiúsculas, mantendo a primeira grafia. */
export function dedupeNames(list: string[]): string[] {
  const seen = new Set<string>()
  return list.filter(m => {
    const k = nameKey(m)
    if (!k || seen.has(k)) return false
    seen.add(k)
    return true
  })
}
