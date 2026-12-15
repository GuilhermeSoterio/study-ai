// Service worker do AkatPosse: só para instalar como app e receber o lembrete
// de sequência (Web Push). Sem cache offline, para nunca servir versão velha.

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))

self.addEventListener('push', e => {
  let data = {}
  try { data = e.data ? e.data.json() : {} } catch { data = { body: e.data && e.data.text() } }
  e.waitUntil(self.registration.showNotification(data.title || 'AkatPosse', {
    body:  data.body || '',
    icon:  '/icon-192.png',
    badge: '/favicon.png',
    tag:   data.tag || 'akat',
    data:  { url: data.url || '/#/dashboard' },
  }))
})

self.addEventListener('notificationclick', e => {
  e.notification.close()
  const url = (e.notification.data && e.notification.data.url) || '/#/dashboard'
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const w of wins) {
      if ('focus' in w) { await w.focus(); if ('navigate' in w) w.navigate(url); return }
    }
    await self.clients.openWindow(url)
  })())
})
