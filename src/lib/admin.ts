import { useEffect, useState } from 'react'
import { supabase } from './supabase'

// Administrador e último acesso (scripts/sql/admin.sql). Sem o SQL aplicado,
// is_admin() falha e ninguém vê a tela; touch_last_seen() falha em silêncio.

let adminCache: Promise<boolean> | null = null
let adminUser:  string | null = null

/** true se o usuário logado está em app_admins. Uma consulta por sessão de login. */
export function useIsAdmin(userId: string | null): boolean {
  const [isAdmin, setIsAdmin] = useState(false)
  useEffect(() => {
    if (!userId) { setIsAdmin(false); return }
    if (!adminCache || adminUser !== userId) {
      adminUser  = userId
      adminCache = Promise.resolve(supabase.rpc('is_admin')).then(({ data, error }) => !error && data === true)
    }
    let alive = true
    adminCache.then(v => { if (alive) setIsAdmin(v) })
    return () => { alive = false }
  }, [userId])
  return isAdmin
}

const TOUCH_EVERY_MS = 5 * 60_000
let lastTouch = 0

/** Marca o último acesso ao app (no máximo a cada 5 min). */
export function touchLastSeen(force = false) {
  if (!force && Date.now() - lastTouch < TOUCH_EVERY_MS) return
  lastTouch = Date.now()
  Promise.resolve(supabase.rpc('touch_last_seen')).then(({ error }) => {
    if (error) console.warn('[touch_last_seen]', error.message)
  })
}

/** Marca o acesso ao abrir o app e sempre que a aba volta a ficar visível. */
export function useTrackLastSeen(userId: string | null) {
  useEffect(() => {
    if (!userId) return
    touchLastSeen(true)
    const onVisible = () => { if (!document.hidden) touchLastSeen() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [userId])
}

export interface AdminUserRow {
  user_id:           string
  display_name:      string
  email:             string | null
  concurso:          string | null
  created_at:        string | null
  last_sign_in_at:   string | null
  last_seen_at:      string | null
  last_question_at:  string | null
  last_review_at:    string | null
  questions_today:   number
  questions_7d:      number
  review_seconds_7d: number
  conceitos_total:   number
  // Saúde da extensão (extension-health.sql; ausentes até o SQL rodar)
  ext_version?:       string | null
  ext_last_seen_at?:  string | null
  ext_last_ok_at?:    string | null
  ext_last_error_at?: string | null
  ext_last_error?:    string | null
}

export type ActivityKind = 'questoes' | 'revisao' | 'conceito' | 'login'

export interface ActivityRow {
  kind:    ActivityKind
  at:      string
  ends_at: string | null
  title:   string | null
  detail:  string | null
  n1:      number | null
  n2:      number | null
}
