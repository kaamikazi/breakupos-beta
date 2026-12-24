// What someone has typed into dating sign-up, kept for this tab only (sessionStorage), so a
// refresh doesn't lose it but it isn't left behind on the device. Photos upload as they are
// picked, and the safety agreement is always asked again, so neither is stored.

const PREFIX = 'breakupos-dating-draft:'

export interface OnboardingDraft {
  step: number
  displayName: string
  age: string
  bio: string
  city: string
  gender: string
  interestedIn: string
  relationshipGoal: string
  interests: string
}

const TEXT_FIELDS = [
  'displayName', 'age', 'bio', 'city', 'gender', 'interestedIn', 'relationshipGoal', 'interests',
] as const

export function parseDraft(raw: string | null, lastStep: number): OnboardingDraft | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return null
    const record = value as Record<string, unknown>
    if (!TEXT_FIELDS.every(field => typeof record[field] === 'string')) return null
    const step = Number.isInteger(record.step) ? Math.min(lastStep, Math.max(1, record.step as number)) : 1
    return { ...(record as unknown as OnboardingDraft), step }
  } catch {
    return null
  }
}

export function readDraft(userId: string, lastStep: number): OnboardingDraft | null {
  try {
    return parseDraft(window.sessionStorage.getItem(PREFIX + userId), lastStep)
  } catch {
    return null
  }
}

export function saveDraft(userId: string, draft: OnboardingDraft) {
  try {
    window.sessionStorage.setItem(PREFIX + userId, JSON.stringify(draft))
  } catch {
    // Storage is blocked or full; the form still works, it just won't survive a refresh.
  }
}

export function clearDrafts() {
  try {
    Object.keys(window.sessionStorage)
      .filter(key => key.startsWith(PREFIX))
      .forEach(key => window.sessionStorage.removeItem(key))
  } catch {
    // Nothing was stored.
  }
}
