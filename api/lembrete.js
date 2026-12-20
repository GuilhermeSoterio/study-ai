// Lembrete de sequência (Vercel Cron, todo dia 00:30 UTC = 21:30 em Brasília).
// Para cada usuário com lembrete ativado que tem sequência de 2+ dias e ainda
// não estudou no dia de estudo atual (vira às 4h), manda um Web Push.
//
// Variáveis no Vercel (Settings → Environment Variables):
//   VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
//   VAPID_PUBLIC_KEY (= VITE_VAPID_PUBLIC_KEY), VAPID_PRIVATE_KEY, CRON_SECRET
import webpush from 'web-push'
import { createClient } from '@supabase/supabase-js'

const BRT_OFFSET_H = 3        // Brasília = UTC-3
const DAY_START_H  = 4        // o dia de estudo vira às 4h (src/lib/utils.ts)

const ymd = d => d.toISOString().slice(0, 10)

// Dia de estudo atual em Brasília, como YYYY-MM-DD
function studyToday() {
  return new Date(Date.now() - (BRT_OFFSET_H + DAY_START_H) * 3600_000)
}

// Sequência que termina ontem (hoje ainda sem estudo)
function streakUntilYesterday(days) {
  const d = studyToday()
  let n = 0
  d.setUTCDate(d.getUTCDate() - 1)
  while (days.has(ymd(d))) { n++; d.setUTCDate(d.getUTCDate() - 1) }
  return n
}

export default async function handler(req, res) {
  // O Vercel Cron manda "Authorization: Bearer <CRON_SECRET>"
  if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'unauthorized' })
  }
  const { VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = process.env
  if (!VITE_SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    return res.status(500).json({ error: 'variáveis de ambiente faltando' })
  }

  webpush.setVapidDetails('https://study-ai-snowy.vercel.app', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)
  const db = createClient(VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

  const { data: subs, error: subErr } = await db.from('push_subscriptions').select('user_id, endpoint, p256dh, auth')
  if (subErr) return res.status(500).json({ error: subErr.message })
  if (!subs?.length) return res.json({ sent: 0, users: 0 })

  // Dias estudados de todos (sessões com questões + ajustes de streak_fixes)
  // _get_ranking_extras_all = todos os usuários (scripts/sql/grupos.sql); get_ranking_extras
  // passou a filtrar pelo grupo de quem chama. Antes do SQL de grupos, só existe a antiga.
  let { data: extras, error: exErr } = await db.rpc('_get_ranking_extras_all', { p_since: null })
  if (exErr?.code === 'PGRST202') ({ data: extras, error: exErr } = await db.rpc('get_ranking_extras', { p_since: null }))
  if (exErr) return res.status(500).json({ error: exErr.message })
  const daysOf = new Map((extras ?? []).map(r => [r.user_id, new Set(r.study_days ?? [])]))

  const today = ymd(studyToday())
  let sent = 0, removed = 0
  const users = new Set()

  for (const s of subs) {
    const days = daysOf.get(s.user_id)
    if (!days || days.has(today)) continue
    const streak = streakUntilYesterday(days)
    if (streak < 2) continue
    users.add(s.user_id)
    const payload = JSON.stringify({
      title: `🔥 Sua sequência de ${streak} dias está em risco`,
      body:  'Ela zera às 4h. Umas questões agora e o fogo continua aceso!',
      tag:   `streak-${today}`,
      url:   '/#/dashboard',
    })
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 6 * 3600 })
      sent++
    } catch (e) {
      // Assinatura expirada/cancelada: remove
      if (e?.statusCode === 404 || e?.statusCode === 410) {
        await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint)
        removed++
      }
    }
  }
  return res.json({ today, sent, removed, users: users.size })
}
