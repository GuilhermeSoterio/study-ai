import { useMemo } from 'react'
import { useStore } from '@/store'
import { localDate, studyNow, currentStreakFrom } from '@/lib/utils'
import { useScopedSessionStats, useScopedSessions } from '@/lib/seasonScope'

function todayStr() {
  return localDate()
}

function calcBestStreak(days: Set<string>) {
  if (days.size < 2) {
    return days.size
  }

  // Datas únicas, ordenadas para garantir a sequência correta.
  const uniqueDays = [...days].sort()

  let bestStreak = 1
  let currentStreak = 1
  const oneDayInMs = 86400000 // milissegundos em um dia

  for (let i = 1; i < uniqueDays.length; i++) {
    const day1 = new Date(uniqueDays[i - 1]).getTime()
    const day2 = new Date(uniqueDays[i]).getTime()

    currentStreak = (day2 - day1) === oneDayInMs ? currentStreak + 1 : 1
    if (currentStreak > bestStreak) bestStreak = currentStreak
  }
  return bestStreak
}

export function useStats() {
  // sessionStats = all-time, lightweight (6 colunas) — para totais, streak, acc
  // sessions     = 500 recentes, completo — para daily/weekly/monthly
  const sessionStats = useScopedSessionStats()
  const sessions     = useScopedSessions()
  const config       = useStore(s => s.config)
  const streakFixes  = useStore(s => s.streakFixes)

  return useMemo(() => {
    const total   = sessionStats.reduce((s, r) => s + r.total, 0)
    const correct = sessionStats.reduce((s, r) => s + r.correct, 0)
    const errors  = total - correct
    const acc     = total > 0 ? Math.round((correct / total) * 100) : 0

    const today        = todayStr()
    const todayTotal   = sessions.filter(s => s.date === today)
                                 .reduce((s, r) => s + r.total, 0)

    const weekStart    = studyNow()
    weekStart.setDate(weekStart.getDate() - 6)
    const weekTotal    = sessionStats
      .filter(s => s.date >= localDate(weekStart))
      .reduce((s, r) => s + r.total, 0)

    const monthStart   = studyNow()
    monthStart.setDate(1)
    const monthTotal   = sessionStats
      .filter(s => s.date >= localDate(monthStart))
      .reduce((s, r) => s + r.total, 0)

    // Sequência: mesma regra do ranking (hoje ainda sem estudo não zera; conta
    // até ontem) e com os dias lançados em streak_fixes (falha de registro).
    const first      = sessionStats.reduce<string | null>((m, s) => (m === null || s.date < m ? s.date : m), null)
    const days       = new Set([
      ...sessionStats.map(s => s.date),
      ...streakFixes.filter(d => first !== null && d >= first),   // respeita o escopo da temporada
    ])
    const streak     = currentStreakFrom(days)
    const bestStreak = calcBestStreak(days)
    const goalPct    = Math.min(100, Math.round((total / config.big_goal) * 100))
    const dailyPct   = Math.min(100, Math.round((todayTotal / config.daily) * 100))

    return {
      total, correct, errors, acc,
      todayTotal, weekTotal, monthTotal,
      streak, bestStreak,
      goalPct, dailyPct,
    }
  }, [sessionStats, sessions, config, streakFixes])
}
