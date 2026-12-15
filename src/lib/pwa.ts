import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

// App instalável (PWA) e lembrete de sequência por Web Push.
// O service worker (public/sw.js) só existe para instalar e receber push.

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

// ── Instalar ────────────────────────────────────────────────────────────────
// O Chrome/Android dispara beforeinstallprompt cedo: guarda aqui para o botão.
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
let deferred: InstallPromptEvent | null = null
const listeners = new Set<() => void>()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault()
    deferred = e as InstallPromptEvent
    listeners.forEach(f => f())
  })
  window.addEventListener('appinstalled', () => { deferred = null; listeners.forEach(f => f()) })
}

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)

/** canInstall: o navegador oferece instalar com um clique (Android/desktop Chrome). */
export function useInstallPrompt() {
  const [, force] = useState(0)
  useEffect(() => {
    const f = () => force(n => n + 1)
    listeners.add(f)
    return () => { listeners.delete(f) }
  }, [])
  return {
    canInstall: !!deferred,
    install: async () => {
      if (!deferred) return
      await deferred.prompt()
      await deferred.userChoice.catch(() => null)
      deferred = null
      listeners.forEach(f => f())
    },
  }
}

// ── Lembrete (Web Push) ────────────────────────────────────────────────────
export const pushSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!VAPID_PUBLIC_KEY

function urlBase64ToUint8Array(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)))
}

async function currentSubscription() {
  const reg = await navigator.serviceWorker.getRegistration('/')
  return reg ? reg.pushManager.getSubscription() : null
}

export async function isPushOn(): Promise<boolean> {
  if (!pushSupported()) return false
  return !!(await currentSubscription().catch(() => null))
}

/** Pede permissão, assina e grava em push_subscriptions. Devolve uma mensagem de erro ou null. */
export async function enablePush(): Promise<string | null> {
  if (!pushSupported()) return 'Este navegador não aceita notificações.'
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return 'Permissão de notificação negada. Libere nas configurações do navegador.'
  const reg = await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) ??
    await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY!) })
  const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }
  const { error } = await supabase.from('push_subscriptions').upsert({
    endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth,
  }, { onConflict: 'endpoint' })
  return error ? 'Não foi possível salvar o lembrete. Tente de novo.' : null
}

export async function disablePush() {
  const sub = await currentSubscription().catch(() => null)
  if (!sub) return
  await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
  await sub.unsubscribe().catch(() => {})
}
