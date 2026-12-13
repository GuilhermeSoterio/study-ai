import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { localDate } from './utils'
import { CURRENT_SEASON } from './seasons'

// Tempo de revisão dos conceitos: timer da aba Revisar, métrica do painel e do
// ranking. Tabela `review_time` (scripts/sql/review-time.sql). Sem a tabela
// ainda, o timer conta na tela e as gravações/leituras falham em silêncio.

/** Sem interação por mais que isso, o timer para de contar (card esquecido aberto). */
const IDLE_MS = 2 * 60_000

/** 75 → "1min15s", 3900 → "1h05", 0 → "0min". */
export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (h > 0) return `${h}h${String(m).padStart(2, '0')}`
  if (m > 0) return s % 60 && m < 10 ? `${m}min${String(s % 60).padStart(2, '0')}s` : `${m}min`
  return s > 0 ? `${s}s` : '0min'
}

/** Relógio mm:ss (ou h:mm:ss) para o timer da revisão. */
export function formatClock(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

/**
 * Timer de uma sessão de revisão. Conta só tempo ativo: pausa com a aba oculta
 * ou após IDLE_MS sem interação. Grava a sessão numa linha só (upsert pelo id)
 * a cada `markCard()` e ao sair, para não perder o tempo se a página fechar.
 */
export function useReviewTimer(practice: boolean) {
  const [seconds, setSeconds] = useState(0)
  const [idle,    setIdle]    = useState(false)
  const secRef    = useRef(0)
  const cardsRef  = useRef(0)
  const lastInput = useRef(Date.now())
  const savedRef  = useRef({ seconds: 0, cards: 0 })
  const idRef     = useRef<string>(crypto.randomUUID())
  const dateRef   = useRef(localDate())   // dia de estudo em que a sessão começou

  function save() {
    const s = secRef.current, c = cardsRef.current
    if (s < 5 && c === 0) return                                  // abriu e saiu
    if (s === savedRef.current.seconds && c === savedRef.current.cards) return
    savedRef.current = { seconds: s, cards: c }
    supabase.from('review_time').upsert({
      id: idRef.current, date: dateRef.current, seconds: s, cards: c, practice,
      updated_at: new Date().toISOString(),
    }).then(({ error }) => { if (error) console.warn('[review_time]', error.message) })
  }

  useEffect(() => {
    const onInput = () => { lastInput.current = Date.now() }
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    events.forEach(e => window.addEventListener(e, onInput, { passive: true }))

    const tick = setInterval(() => {
      const isIdle = document.hidden || Date.now() - lastInput.current > IDLE_MS
      setIdle(isIdle)
      if (isIdle) return
      secRef.current += 1
      setSeconds(secRef.current)
    }, 1000)

    // Aba escondida/fechada: grava o que tem
    const onHide = () => { if (document.hidden) save() }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', save)

    return () => {
      clearInterval(tick)
      events.forEach(e => window.removeEventListener(e, onInput))
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', save)
      save()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Um card foi avaliado/classificado/excluído: conta e grava. */
  function markCard() {
    cardsRef.current += 1
    lastInput.current = Date.now()
    save()
  }

  return { seconds, idle, markCard }
}

export interface MyReviewTime {
  today:  number   // segundos no dia de estudo atual
  season: number   // segundos na temporada atual (ou desde sempre, sem temporada)
}

/** Tempo de revisão da própria pessoa (painel). null = tabela ainda não existe. */
export function useMyReviewTime(): MyReviewTime | null {
  const [data, setData] = useState<MyReviewTime | null>(null)
  useEffect(() => {
    let q = supabase.from('review_time').select('date, seconds')
    if (CURRENT_SEASON.start) q = q.gte('date', CURRENT_SEASON.start)
    q.then(({ data: rows, error }) => {
      if (error || !rows) return
      const today = localDate()
      let t = 0, s = 0
      for (const r of rows as { date: string; seconds: number }[]) {
        s += r.seconds
        if (r.date === today) t += r.seconds
      }
      setData({ today: t, season: s })
    })
  }, [])
  return data
}
