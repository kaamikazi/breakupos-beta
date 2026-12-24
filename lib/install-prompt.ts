// Holds on to the browser's install prompt so the app can offer it from its own button.
// Only Chromium browsers fire this event; elsewhere people install from the browser menu.

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
}

let deferred: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()

function set(event: BeforeInstallPromptEvent | null) {
  deferred = event
  listeners.forEach(listener => listener())
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    set(event as BeforeInstallPromptEvent)
  })
  window.addEventListener('appinstalled', () => set(null))
}

export function subscribeInstall(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function canInstall() {
  return deferred !== null
}

export async function promptInstall() {
  const event = deferred
  if (!event) return
  set(null) // a prompt can only be used once
  await event.prompt()
}
