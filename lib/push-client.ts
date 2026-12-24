// Browser side of recovery reminders. The service worker is only registered when someone
// turns reminders on; nobody else gets one.

const API = '/api/push/subscription'

export type ReminderStatus =
  | { state: 'unsupported' | 'needs-install' | 'blocked' | 'off' }
  | { state: 'on'; discreet: boolean }

function toUint8Array(base64: string) {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(window.atob(padded), char => char.charCodeAt(0))
}

async function call(method: 'POST' | 'PATCH' | 'DELETE', body: unknown) {
  const res = await fetch(API, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  return { ok: res.ok, status: res.status, data }
}

async function getSubscription() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null
  const registration = await navigator.serviceWorker.getRegistration('/')
  return (await registration?.pushManager?.getSubscription()) ?? null
}

export async function getReminderStatus(): Promise<ReminderStatus> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    // iPhones and iPads only allow web notifications for apps on the home screen.
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    return { state: ios ? 'needs-install' : 'unsupported' }
  }
  if (Notification.permission === 'denied') return { state: 'blocked' }
  const subscription = await getSubscription()
  if (!subscription) return { state: 'off' }
  // Ask the server too: this browser may be subscribed for a different account.
  const { ok, data } = await call('PATCH', { endpoint: subscription.endpoint })
  return ok ? { state: 'on', discreet: data.discreet } : { state: 'off' }
}

export async function enableReminders(publicKey: string, discreet: boolean): Promise<ReminderStatus> {
  const permission = await Notification.requestPermission()
  if (permission === 'denied') return { state: 'blocked' }
  if (permission !== 'granted') return { state: 'off' }

  await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
  const registration = await navigator.serviceWorker.ready
  // Start clean: a subscription made with older server keys would make subscribe() fail.
  await (await registration.pushManager.getSubscription())?.unsubscribe()
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: toUint8Array(publicKey),
  })
  const { ok, data } = await call('POST', { subscription: subscription.toJSON(), discreet })
  if (!ok) {
    await subscription.unsubscribe()
    throw new Error(typeof data?.error === 'string' ? data.error : 'Could not turn on reminders')
  }
  return { state: 'on', discreet }
}

export async function setDiscreet(discreet: boolean) {
  const subscription = await getSubscription()
  if (!subscription) throw new Error('Reminders are off on this device')
  const { ok } = await call('PATCH', { endpoint: subscription.endpoint, discreet })
  if (!ok) throw new Error('Could not save that')
}

export async function disableReminders() {
  const subscription = await getSubscription()
  if (!subscription) return
  await call('DELETE', { endpoint: subscription.endpoint }).catch(() => undefined)
  // Dropping the browser's side stops notifications even if the server call failed.
  await subscription.unsubscribe()
}
