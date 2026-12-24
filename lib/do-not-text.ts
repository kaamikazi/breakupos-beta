// The Do Not Text pause: a 20-minute countdown that survives reloads, tab switches and
// closing the dialog. Only the end time is stored, on this device.

export const PAUSE_MS = 20 * 60 * 1000
const STORAGE_KEY = 'breakupos-do-not-text-until'

const listeners = new Set<() => void>()
const finishListeners = new Set<() => void>()
let memoryUntil = 0 // used when storage is blocked
let timer: ReturnType<typeof setTimeout> | undefined

export function getPauseUntil(): number {
  if (typeof window === 'undefined') return 0
  try {
    return Number(window.localStorage.getItem(STORAGE_KEY)) || memoryUntil
  } catch {
    return memoryUntil
  }
}

function setPauseUntil(until: number) {
  memoryUntil = until
  try {
    if (until) window.localStorage.setItem(STORAGE_KEY, String(until))
    else window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage is blocked; memoryUntil still covers this page.
  }
  changed()
}

export function isPauseRunning(): boolean {
  return getPauseUntil() > Date.now()
}

export function startPause() {
  setPauseUntil(Date.now() + PAUSE_MS)
}

export function endPause() {
  setPauseUntil(0)
}

function changed() {
  scheduleFinish()
  listeners.forEach(listener => listener())
}

function scheduleFinish() {
  clearTimeout(timer)
  const left = getPauseUntil() - Date.now()
  if (left <= 0 || listeners.size === 0) return
  timer = setTimeout(() => {
    listeners.forEach(listener => listener())
    finishListeners.forEach(listener => listener())
  }, left + 50)
}

function onStorage(event: StorageEvent) {
  if (event.key !== STORAGE_KEY) return
  memoryUntil = Number(event.newValue) || 0
  changed()
}

/** For useSyncExternalStore: fires when a pause starts, ends early or runs out. */
export function subscribePause(listener: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage)
  listeners.add(listener)
  scheduleFinish()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      window.removeEventListener('storage', onStorage)
      clearTimeout(timer)
    }
  }
}

/** Fires only when the full 20 minutes have passed. */
export function onPauseFinished(listener: () => void) {
  finishListeners.add(listener)
  return () => { finishListeners.delete(listener) }
}

export function formatCountdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
