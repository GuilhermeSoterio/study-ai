import { useMemo } from 'react'
import { useStore } from '@/store'
import { localDate, studyNow } from '@/lib/utils'
import { useScopedSessionStats } from '@/lib/seasonScope'
import { computeAchievements, type Achievement } from './useAchievements'
import { computeMedals, MEDAL_DEFS, ELITE_TAXA, ELITE_MIN_Q, type MedalDef } from './useMedals'
import { rankIndexFor, RANKS } from './useRank'
import type { SessionStat } from '@/types'

// Resumo do último dia (ontem): compara o estado "até anteontem" com "até ontem"
// para descobrir o que mudou — conquistas, medalhas, patente, sequência, matérias.

export interface MatProgress {
  mat:       string
  disc:      string
  qYesterday: number
  accYesterday: number
  taxaBefore: number | null   // null = matéria nova (sem histórico suficiente)
  taxaAfter:  number
  delta:      number | null
}

export interface MedalChange {
  mat:      string
  medal:    MedalDef
  upgraded: boolean   // true = já tinha uma medalha menor
}

export interface DailyRecap {
  date:          string   // YYYY-MM-DD de ontem
  questions:     number
  correct:       number
  acc:           number
  sessions:      number
  matsCount:     number
  avgQ:          number | null   // média diária dos 7 dias anteriores (dias com estudo)
  accBefore:     number | null   // acerto da temporada até anteontem
  streak:        number
  isStreakRecord: boolean
  goalMet:       boolean
  dailyGoal:     number
  eliteDay:      boolean
  newAchievements: Achievement[]
  medalChanges:  MedalChange[]
  rankUp:        { from: typeof RANKS[number]; to: typeof RANKS[number] } | null
  improved:      MatProgress[]   // matérias que subiram a taxa
  topMats:       MatProgress[]   // matérias mais estudadas ontem
  seasonTotal:   number
  goalPct:       number
  bigGoal:       number
}

function sum(list: SessionStat[]) {
  let total = 0, correct = 0
  for (const s of list) { total += s.total; correct += s.correct }
  return { total, correct }
}

const pct = (c: number, t: number) => (t > 0 ? Math.round((c / t) * 100) : 0)

export function useDailyRecap(): DailyRecap | null {
  const sessionStats = useScopedSessionStats()            // temporada atual
  const allStats     = useStore(s => s.sessionStats)       // histórico completo
  const statsResets  = useStore(s => s.statsResets)
  const config       = useStore(s => s.config)

  return useMemo(() => {
    const yDate = studyNow()
    yDate.setDate(yDate.getDate() - 1)
    const y = localDate(yDate)
    const dbDate = new Date(yDate)
    dbDate.setDate(dbDate.getDate() - 1)

    const yday = sessionStats.filter(s => s.date === y)
    if (yday.length === 0) return null

    const before = sessionStats.filter(s => s.date < y)
    const upto   = sessionStats.filter(s => s.date <= y)

    const { total: questions, correct } = sum(yday)
    const acc = pct(correct, questions)

    // Média dos 7 dias anteriores (só dias em que houve estudo) — histórico
    // completo: a semana não recomeça quando a temporada muda.
    const weekStart = new Date(yDate)
    weekStart.setDate(weekStart.getDate() - 7)
    const ws = localDate(weekStart)
    const perDay = new Map<string, number>()
    for (const s of allStats) if (s.date >= ws && s.date < y) perDay.set(s.date, (perDay.get(s.date) ?? 0) + s.total)
    const avgQ = perDay.size > 0
      ? Math.round([...perDay.values()].reduce((a, b) => a + b, 0) / perDay.size)
      : null

    const sb = sum(before)
    const accBefore = sb.total >= 10 ? pct(sb.correct, sb.total) : null

    // Conquistas e sequência
    const achBefore = computeAchievements(before, dbDate)
    const achAfter  = computeAchievements(upto, yDate)
    const unlockedBefore = new Set(achBefore.achievements.filter(a => a.unlocked).map(a => a.id))
    const newAchievements = achAfter.achievements.filter(a => a.unlocked && !unlockedBefore.has(a.id))
    // Sequência é hábito: conta o histórico completo, não só a temporada
    const streakAfter  = computeAchievements(allStats.filter(s => s.date <= y), yDate).stats
    const streakBefore = computeAchievements(allStats.filter(s => s.date < y), dbDate).stats
    const streak = streakAfter.currentStreak
    const isStreakRecord = streak >= 2 && streak > streakBefore.bestStreak

    // Medalhas por matéria
    const tierOf = (m: MedalDef) => MEDAL_DEFS.indexOf(m)
    const medalsBefore = new Map(computeMedals(before, statsResets).map(m => [m.mat, tierOf(m.medal)]))
    const medalChanges: MedalChange[] = computeMedals(upto, statsResets)
      .filter(m => (medalsBefore.get(m.mat) ?? -1) < tierOf(m.medal))
      .map(m => ({ mat: m.mat, medal: m.medal, upgraded: medalsBefore.has(m.mat) }))

    // Patente
    const bigGoal = config.big_goal
    const goalOf  = (t: number) => (bigGoal > 0 ? Math.min(100, Math.round((t / bigGoal) * 100)) : 0)
    const seasonTotal = achAfter.stats.totalQ
    const rFrom = rankIndexFor(goalOf(achBefore.stats.totalQ))
    const rTo   = rankIndexFor(goalOf(seasonTotal))
    const rankUp = rTo > rFrom ? { from: RANKS[rFrom], to: RANKS[rTo] } : null

    // Matérias (respeita o Marco Zero de cada uma)
    const inCycle = (s: SessionStat) => {
      const base = statsResets[s.mat]?.baseline_date
      return !base || s.date >= base
    }
    const byMat = new Map<string, MatProgress>()
    for (const s of yday) {
      const cur = byMat.get(s.mat)
      if (cur) { cur.qYesterday += s.total; cur.accYesterday += s.correct }
      else byMat.set(s.mat, { mat: s.mat, disc: s.disc, qYesterday: s.total, accYesterday: s.correct, taxaBefore: null, taxaAfter: 0, delta: null })
    }
    for (const m of byMat.values()) {
      m.accYesterday = pct(m.accYesterday, m.qYesterday)
      const b = sum(before.filter(s => s.mat === m.mat && inCycle(s)))
      const a = sum(upto.filter(s => s.mat === m.mat && inCycle(s)))
      m.taxaAfter = pct(a.correct, a.total)
      if (b.total >= 5) {
        m.taxaBefore = pct(b.correct, b.total)
        m.delta = m.taxaAfter - m.taxaBefore
      }
    }
    const mats = [...byMat.values()]
    const improved = mats
      .filter(m => m.delta != null && m.delta > 0)
      .sort((a, b) => b.delta! - a.delta!)
      .slice(0, 4)
    const topMats = [...mats].sort((a, b) => b.qYesterday - a.qYesterday).slice(0, 4)

    return {
      date: y,
      questions, correct, acc,
      sessions:  yday.length,
      matsCount: byMat.size,
      avgQ, accBefore,
      streak, isStreakRecord,
      goalMet:   config.daily > 0 && questions >= config.daily,
      dailyGoal: config.daily,
      eliteDay:  questions >= ELITE_MIN_Q && acc >= ELITE_TAXA,
      newAchievements, medalChanges, rankUp,
      improved, topMats,
      seasonTotal,
      goalPct: goalOf(seasonTotal),
      bigGoal,
    }
  }, [sessionStats, allStats, statsResets, config])
}
