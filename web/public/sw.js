// The Studia site's service worker: it shows the daily plan's reminders, and keeps the last copy
// of the site so the installed app still opens offline. Pages come from the network first (so
// you always get the latest), and from this copy only when there's no connection. Supabase and
// /api calls are never cached. The push function sends { id, title, body, url, tag }; tapping a
// notification opens that page.

const CACHE = 'studia-v1'
// The site's folder: /studia/ on GitHub Pages, / elsewhere. Every path below lives inside it.
const SCOPE = new URL(self.registration.scope)
const inScope = (path) => new URL(path.replace(/^\//, ''), SCOPE)

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)

self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE.pathname) || url.pathname.includes('/api/')) return
  // Built files never change (their names carry a hash): the saved copy is fine.
  if (url.pathname.startsWith(`${SCOPE.pathname}assets/`)) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone()
            if (res.ok) caches.open(CACHE).then((c) => c.put(req, copy))
            return res
          }),
      ),
    )
    return
  }
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          if (res.ok) caches.open(CACHE).then((c) => c.put(inScope('/index.html'), copy))
          return res
        })
        .catch(async () => (await caches.match(inScope('/index.html'))) || Response.error()),
    )
  }
})

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Studia', {
      body: data.body || '',
      // One per kind: the 17:00 nudge replaces an unread 11:00 list.
      tag: data.tag || 'studia',
      icon: inScope('/apple-touch-icon.png').href,
      data: { url: data.url || '/today' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  // "/today" is the site's own page: resolve it inside the site's folder.
  const wanted = (event.notification.data && event.notification.data.url) || '/today'
  const target = wanted.startsWith('/') && !wanted.startsWith('//') && !wanted.startsWith(SCOPE.pathname) ? inScope(wanted) : new URL(wanted, SCOPE)
  if (target.origin !== self.location.origin) return
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const client of windows) {
        try {
          await client.focus()
          await client.navigate(target.href)
          return
        } catch {
          // Not ours to steer: open a new window instead.
        }
      }
      await self.clients.openWindow(target.href)
    })(),
  )
})

// The push service replaced the subscription (rare): move this browser's reminders to the new one.
self.addEventListener('pushsubscriptionchange', (event) => {
  const old = event.oldSubscription
  const key = old && old.options && old.options.applicationServerKey
  if (!key) return
  event.waitUntil(
    (async () => {
      const fresh = event.newSubscription || (await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }))
      // The page registers this worker as sw.js?push=<the push function's address> (notify.ts).
      const push = new URL(self.location.href).searchParams.get('push') || inScope('/api/push').href
      await fetch(push, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: fresh.toJSON(), previousEndpoint: old.endpoint }),
      })
    })(),
  )
})
