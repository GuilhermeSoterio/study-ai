import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { studyNow, STUDY_DAY_START_HOUR } from '@/lib/utils'

// Feed do grupo: cards automáticos (scripts/sql/feed.sql → get_feed) + reações.

export type FeedKind  = 'estudo' | 'sequencia' | 'revisao'
export type FeedEmoji = 'fogo' | 'forca' | 'palmas' | 'cerebro'

export const EMOJIS: { key: FeedEmoji; icon: string; label: string }[] = [
  { key: 'fogo',    icon: '🔥', label: 'Mandou bem' },
  { key: 'forca',   icon: '💪', label: 'Força' },
  { key: 'palmas',  icon: '👏', label: 'Parabéns' },
  { key: 'cerebro', icon: '🧠', label: 'Estudou com a cabeça' },
]

export interface FeedReaction { emoji: FeedEmoji; by: string }

export interface FeedCard {
  user_id:      string
  display_name: string
  avatar_url:   string | null
  day:          string
  kind:         FeedKind
  total:        number | null
  mats:         { mat: string; total: number }[] | null
  streak:       number | null
  last_at:      string
  reactions:    FeedReaction[]
}

export const cardKey = (c: Pick<FeedCard, 'user_id' | 'day' | 'kind'>) => `${c.user_id}|${c.day}|${c.kind}`

/** Início (timestamp) do dia de estudo atual: hoje às 4h, ou ontem às 4h de madrugada. */
export function studyDayStart(): Date {
  const d = studyNow()
  d.setHours(0, 0, 0, 0)
  return new Date(d.getTime() + STUDY_DAY_START_HOUR * 3600000)
}

/** Reações recebidas no dia de estudo atual (aviso do dashboard). null = indisponível. */
export function useReactionsToday(userId: string | null) {
  const [n, setN] = useState<number | null>(null)
  useEffect(() => {
    if (!userId) return
    let alive = true
    Promise.resolve(
      supabase.from('feed_reacoes')
        .select('reactor', { count: 'exact', head: true })
        .eq('target_user', userId)
        .gte('created_at', studyDayStart().toISOString()),
    ).then(({ count, error }) => { if (alive) setN(error ? null : count ?? 0) })
    return () => { alive = false }
  }, [userId])
  return n
}
