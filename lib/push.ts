import { RECOVERY_MILESTONES } from '@/lib/recovery'

// Server-side rules for recovery reminders, kept apart from the sending code so they can be tested.

// The server posts to whatever endpoint a browser hands over, so only accept the push
// services browsers actually use. Anything else could aim our server at an internal address.
const PUSH_HOSTS = ['fcm.googleapis.com', 'android.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com']
const PUSH_HOST_SUFFIXES = ['.push.apple.com', '.notify.windows.com', '.push.services.mozilla.com']

export function isPushEndpoint(value: string): boolean {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return false
  }
  return url.protocol === 'https:'
    && url.port === ''
    && !url.username
    && (PUSH_HOSTS.includes(url.hostname) || PUSH_HOST_SUFFIXES.some(suffix => url.hostname.endsWith(suffix)))
}

export interface PushMessage {
  title: string
  body: string
  url: string
}

/** Lock-screen text. Never names anyone; the discreet version doesn't say what it is about. */
export function buildReminder(days: number, discreet: boolean): PushMessage {
  const url = '/recovery'
  if (discreet) {
    return { title: 'A small win today', body: 'Open when you have a moment.', url }
  }
  return {
    title: `Day ${days}, well done`,
    body: days === 1 ? 'One day of no contact. The first one counts.' : `${days} days of no contact. That took work.`,
    url,
  }
}

export function buildWelcome(discreet: boolean): PushMessage {
  return {
    title: 'Reminders are on',
    body: discreet ? 'They will look about like this.' : 'You will hear from us on milestone days.',
    url: '/recovery',
  }
}

export function toDateString(date: Date): string {
  return date.toISOString().split('T')[0]
}

/** Start dates whose streak reaches a milestone today, mapped to the number of days. */
export function getMilestoneStartDates(today: Date): Map<string, number> {
  return new Map(RECOVERY_MILESTONES.map(({ days }) => {
    const start = new Date(today)
    start.setUTCDate(start.getUTCDate() - days)
    return [toDateString(start), days]
  }))
}

/** One reminder per person a day: the longest streak wins. */
export function pickReminderDays(
  situations: readonly { user_id: string; no_contact_started: string | null }[],
  startDates: Map<string, number>
): Map<string, number> {
  const byUser = new Map<string, number>()
  for (const { user_id, no_contact_started } of situations) {
    const days = no_contact_started ? startDates.get(no_contact_started) : undefined
    if (days && days > (byUser.get(user_id) ?? 0)) byUser.set(user_id, days)
  }
  return byUser
}
