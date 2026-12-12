// Cobertura do edital (SEFAZ DF): quanto do conteúdo do edital a pessoa já
// estudou. Cada matéria da árvore é um tópico; o tópico é "iniciado" com 1+
// questão e "consolidado" com CONSOLIDADO_MIN+ questões. Conta o histórico
// inteiro: a árvore reaproveita nomes das temporadas anteriores justamente para
// o que já foi estudado continuar valendo.

import type { TNode } from './types'
import type { SessionStat } from '@/types'
import { SKILL_FOREST_SEFAZ } from './skillTreeSefaz'
import { nameKey } from './nameCanon'

export const CONSOLIDADO_MIN = 10

export type TopicState = 'nao' | 'iniciado' | 'consolidado'

export interface Topic { disc: string; mat: string; questions: number; state: TopicState }

export interface AreaCoverage {
  area:        string
  topics:      Topic[]
  consolidado: number
  iniciado:    number
  nao:         number
}

export interface Coverage {
  areas:       AreaCoverage[]
  total:       number
  consolidado: number
  iniciado:    number
  nao:         number
}

// Raízes de Português (Fonética, Morfologia…) viram uma área só
const PT_DISCS = new Set(['Fonética', 'Morfologia', 'Sintaxe', 'Estilística', 'Interpretação de Texto'])

/** Áreas do edital, na ordem da árvore, com seus tópicos (disc + mat, sem repetição). */
const EDITAL_AREAS: { area: string; topics: { disc: string; mat: string }[] }[] = (() => {
  const out: { area: string; topics: { disc: string; mat: string }[] }[] = []
  const seen = new Set<string>()
  for (const root of SKILL_FOREST_SEFAZ) {
    const area = root.disc && PT_DISCS.has(root.disc) ? 'Língua Portuguesa' : root.label
    let bucket = out.find(a => a.area === area)
    if (!bucket) { bucket = { area, topics: [] }; out.push(bucket) }
    const walk = (n: TNode) => {
      if (n.disc && n.mat) {
        const k = `${nameKey(n.disc)}|${nameKey(n.mat)}`
        if (!seen.has(k)) { seen.add(k); bucket!.topics.push({ disc: n.disc, mat: n.mat }) }
      }
      n.children?.forEach(walk)
    }
    walk(root)
  }
  return out
})()

// Matérias cujo nome aparece em uma disciplina só: dá para casar pela matéria
// mesmo se a sessão veio com outra grafia/agrupamento de disciplina.
const UNIQUE_MAT = (() => {
  const count = new Map<string, number>()
  for (const a of EDITAL_AREAS) for (const t of a.topics) count.set(nameKey(t.mat), (count.get(nameKey(t.mat)) ?? 0) + 1)
  return new Set([...count].filter(([, n]) => n === 1).map(([k]) => k))
})()

export function computeCoverage(stats: SessionStat[]): Coverage {
  const byPair = new Map<string, number>()
  const byMat  = new Map<string, number>()
  for (const s of stats) {
    const m = nameKey(s.mat)
    byPair.set(`${nameKey(s.disc)}|${m}`, (byPair.get(`${nameKey(s.disc)}|${m}`) ?? 0) + s.total)
    byMat.set(m, (byMat.get(m) ?? 0) + s.total)
  }

  const cov: Coverage = { areas: [], total: 0, consolidado: 0, iniciado: 0, nao: 0 }
  for (const { area, topics } of EDITAL_AREAS) {
    const a: AreaCoverage = { area, topics: [], consolidado: 0, iniciado: 0, nao: 0 }
    for (const t of topics) {
      const mk = nameKey(t.mat)
      const questions = byPair.get(`${nameKey(t.disc)}|${mk}`) ?? (UNIQUE_MAT.has(mk) ? byMat.get(mk) ?? 0 : 0)
      const state: TopicState = questions >= CONSOLIDADO_MIN ? 'consolidado' : questions > 0 ? 'iniciado' : 'nao'
      a.topics.push({ ...t, questions, state })
      a[state]++
    }
    cov.areas.push(a)
    cov.total       += a.topics.length
    cov.consolidado += a.consolidado
    cov.iniciado    += a.iniciado
    cov.nao         += a.nao
  }
  return cov
}
