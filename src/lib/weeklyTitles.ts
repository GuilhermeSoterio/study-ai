// Títulos da semana: prêmios automáticos para quem se destacou em critérios
// diferentes (constância, conceitos, evolução, variedade, foco, madrugada, maratona).
// A semana vai de segunda a domingo (dia de estudo, virando às 4h).
// Os títulos de uma semana são entregues quando ela termina (no domingo à noite).

import { localDate, studyNow } from './utils'

export type TitleId = 'inabalavel' | 'bibliotecario' | 'arrancada' | 'explorador' | 'especialista' | 'coruja' | 'maratonista'

export interface TitleDef {
  id:    TitleId
  icon:  string
  label: string
  desc:  string
  color: string
  bg:    string
  unit:  (v: number) => string
}

export const TITLE_DEFS: TitleDef[] = [
  { id: 'inabalavel',    icon: '🔥', label: 'Inabalável',   desc: 'Maior sequência de dias (mín. 3)',
    color: '#d9541e', bg: 'rgba(232,131,58,0.12)',  unit: v => `${v} dia${v !== 1 ? 's' : ''} seguido${v !== 1 ? 's' : ''}` },
  { id: 'bibliotecario', icon: '📚', label: 'Bibliotecário', desc: 'Mais flashcards criados (mín. 3)',
    color: '#7c5cd6', bg: 'rgba(124,92,214,0.12)',  unit: v => `${v} flashcard${v !== 1 ? 's' : ''}` },
  { id: 'arrancada',     icon: '🚀', label: 'Arrancada',    desc: 'Maior crescimento vs. a própria semana anterior (mín. 20q)',
    color: '#2f8f6a', bg: 'rgba(47,143,106,0.12)',  unit: v => `+${v}% de questões` },
  { id: 'explorador',    icon: '🗺️', label: 'Explorador',   desc: 'Mais disciplinas estudadas (mín. 2)',
    color: '#2b7bb9', bg: 'rgba(43,123,185,0.12)',  unit: v => `${v} disciplinas` },
  { id: 'especialista',  icon: '🎯', label: 'Especialista', desc: 'Mais questões numa única disciplina (mín. 20)',
    color: '#b23a48', bg: 'rgba(178,58,72,0.10)',   unit: v => `${v} questões` },
  { id: 'coruja',        icon: '🦉', label: 'Coruja',       desc: 'Mais questões entre 22h e 4h (mín. 5)',
    color: '#5b5f97', bg: 'rgba(91,95,151,0.14)',   unit: v => `${v} questões na madrugada` },
  { id: 'maratonista',   icon: '⚡', label: 'Maratonista',  desc: 'Mais questões num único dia (mín. 20)',
    color: '#c27c0e', bg: 'rgba(240,170,40,0.14)',  unit: v => `${v} questões num dia` },
]

export interface WeeklyRow {
  user_id:    string
  week_start: string   // segunda-feira, YYYY-MM-DD
  questions:  number
  conceitos:  number
  discs:      number
  night_q:    number
  best_day_q?: number         // maior número de questões num único dia da semana
  top_disc?:   string | null  // disciplina com mais questões na semana
  top_disc_q?: number
}

export interface TitleWinner {
  def:     TitleDef
  userIds: string[]    // empate no topo divide o título
  value:   number
  detail?: string      // complemento (ex.: disciplina do Especialista)
}

const addDays = (date: string, n: number) => {
  const d = new Date(date + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return localDate(d)
}

/** Segunda-feira da semana de estudo atual e da anterior. */
export function weekBounds() {
  const d = studyNow()
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  const current = localDate(d)
  return {
    current,                         // semana em disputa
    last:    addDays(current, -7),   // última semana fechada (títulos entregues)
    before:  addDays(current, -14),  // base de comparação da Arrancada
    today:   localDate(),
  }
}

export const weekEnd = (monday: string) => addDays(monday, 6)

/** Sequência que termina em `asOf` (ou no dia anterior, se `asOf` não teve estudo). */
function streakAsOf(days: Set<string>, asOf: string): number {
  let day = asOf
  if (!days.has(day)) day = addDays(day, -1)
  let n = 0
  while (days.has(day)) { n++; day = addDays(day, -1) }
  return n
}

/**
 * Calcula os títulos de uma semana.
 * @param monday    segunda-feira da semana
 * @param asOf      último dia considerado (domingo, ou hoje na semana em disputa)
 * @param rows      linhas de get_weekly_stats
 * @param studyDays datas de estudo de cada usuário (histórico completo)
 */
export function computeWeeklyTitles(
  monday: string, asOf: string, rows: WeeklyRow[], studyDays: Map<string, string[]>,
): TitleWinner[] {
  const prevMonday = addDays(monday, -7)
  const week = new Map<string, WeeklyRow>()
  const prev = new Map<string, WeeklyRow>()
  for (const r of rows) {
    if (r.week_start === monday) week.set(r.user_id, r)
    else if (r.week_start === prevMonday) prev.set(r.user_id, r)
  }

  const users = new Set<string>([...week.keys(), ...studyDays.keys()])
  const score = (id: TitleId, uid: string): number => {
    const w = week.get(uid)
    switch (id) {
      case 'inabalavel': {
        const days = studyDays.get(uid)
        if (!days?.length) return 0
        // só conta se estudou nesta semana
        if (!days.some(d => d >= monday && d <= asOf)) return 0
        const s = streakAsOf(new Set(days.filter(d => d <= asOf)), asOf)
        return s >= 3 ? s : 0
      }
      case 'bibliotecario': return (w?.conceitos ?? 0) >= 3 ? w!.conceitos : 0
      case 'arrancada': {
        const q = Number(w?.questions ?? 0)
        const p = Number(prev.get(uid)?.questions ?? 0)
        if (q < 20 || q <= p) return 0
        return Math.round(((q - p) / Math.max(p, 10)) * 100)
      }
      case 'explorador': return (w?.discs ?? 0) >= 2 ? Number(w!.discs) : 0
      case 'especialista': return Number(w?.top_disc_q ?? 0) >= 20 ? Number(w!.top_disc_q) : 0
      case 'coruja':       return (w?.night_q ?? 0) >= 5 ? Number(w!.night_q) : 0
      case 'maratonista':  return Number(w?.best_day_q ?? 0) >= 20 ? Number(w!.best_day_q) : 0
    }
  }

  return TITLE_DEFS.map(def => {
    let best = 0
    let ids: string[] = []
    let bestQ = -1
    for (const uid of users) {
      const v = score(def.id, uid)
      if (v <= 0) continue
      const q = Number(week.get(uid)?.questions ?? 0)   // desempate: questões da semana
      if (v > best || (v === best && q > bestQ)) { best = v; bestQ = q; ids = [uid] }
      else if (v === best && q === bestQ) ids.push(uid)
    }
    const detail = def.id === 'especialista' && ids.length === 1 ? week.get(ids[0])?.top_disc ?? undefined : undefined
    return { def, userIds: ids, value: best, detail }
  })
}
