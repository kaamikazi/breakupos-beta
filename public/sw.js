// Shows recovery reminders. It deliberately has no fetch handler and caches nothing, so no
// private page is ever stored on the device by it.

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

self.addEventListener('push', event => {
  let message = {}
  try {
    message = event.data ? event.data.json() : {}
  } catch {
    // Fall through to the default text: browsers require a notification for every push.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || 'A small win today', {
      body: message.body || 'Open when you have a moment.',
      icon: '/icons/icon-192.png',
      tag: 'recovery-reminder',
      data: { url: message.url || '/recovery' },
    })
  )
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || '/recovery', self.location.origin)
  const url = target.origin === self.location.origin ? target.href : self.location.origin
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of windows) {
      try {
        await client.focus()
        await client.navigate(url)
        return
      } catch {
        // That window can't be reused; try the next one, or open a new one.
      }
    }
    await self.clients.openWindow(url)
  })())
})
