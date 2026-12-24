import { differenceInDays, parseISO } from 'date-fns'

// Client-safe helpers for no-contact streaks and milestones.

export interface RecoveryMilestone {
  label: string
  days: number
}

// The labels are what older versions stored in situations.recovery_milestones,
// so they must stay the same.
export const RECOVERY_MILESTONES: readonly RecoveryMilestone[] = [
  { label: '24 hours', days: 1 },
  { label: '3 days', days: 3 },
  { label: '1 week', days: 7 },
  { label: '2 weeks', days: 14 },
  { label: '30 days', days: 30 },
  { label: '60 days', days: 60 },
  { label: '90 days', days: 90 },
]

const AUTOMATIC_LABELS = new Set(RECOVERY_MILESTONES.map(item => item.label))

export function getStreakDays(startedOn: string | null | undefined, now: Date = new Date()): number {
  if (!startedOn) return 0
  const days = differenceInDays(now, parseISO(startedOn))
  return Number.isFinite(days) ? Math.max(0, days) : 0
}

export function getBestStreak(savedBest: number | null | undefined, currentStreak: number): number {
  return Math.max(savedBest ?? 0, currentStreak)
}

export function getLatestMilestone(streak: number): RecoveryMilestone | null {
  return RECOVERY_MILESTONES.filter(item => item.days <= streak).at(-1) ?? null
}

export function getNextMilestone(streak: number): RecoveryMilestone | null {
  return RECOVERY_MILESTONES.find(item => item.days > streak) ?? null
}

/** Milestones this streak has reached that haven't been recorded (and celebrated) yet. */
export function getUnrecordedMilestones(streak: number, recorded: readonly string[]): RecoveryMilestone[] {
  return RECOVERY_MILESTONES.filter(item => item.days <= streak && !recorded.includes(item.label))
}

/** Milestones the user wrote themselves, as opposed to the automatic day counts. */
export function getCustomMilestones(recorded: readonly string[]): string[] {
  return recorded.filter(item => !AUTOMATIC_LABELS.has(item))
}
