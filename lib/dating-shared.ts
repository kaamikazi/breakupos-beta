// Dating constants and pure helpers with no runtime dependencies.
// Client components import from here so validation libraries (zod) stay out of
// their bundles; server code keeps importing '@/lib/dating', which re-exports this.

export const DATING_FIELD_LIMITS = {
  displayName: 80,
  bio: 500,
  city: 80,
  interest: 40,
  reportDetails: 500,
  photoUrl: 500,
} as const

export const PROFILE_PHOTO_BUCKET = 'profile-photos'
export const PROFILE_PHOTO_MAX_SIZE = 5 * 1024 * 1024
export const PROFILE_PHOTO_MAX_COUNT = 6
export const PROFILE_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export const GENDER_VALUES = ['female', 'male'] as const
export const INTERESTED_IN_VALUES = ['female', 'male'] as const
export const RELATIONSHIP_GOAL_VALUES = ['long_term', 'short_term', 'friendship', 'figuring_out'] as const
export const VISIBILITY_VALUES = ['visible', 'hidden'] as const
export const VERIFICATION_STATUS_VALUES = ['unverified', 'pending', 'verified', 'rejected'] as const
export const REPORT_REASON_VALUES = [
  'harassment',
  'scam',
  'explicit_content',
  'spam',
  'fake_profile',
  'underage_concern',
  'other',
] as const
export const REPORT_STATUS_VALUES = ['open', 'reviewed', 'dismissed', 'actioned'] as const

export const DATING_LABELS = {
  gender: {
    female: 'Female',
    male: 'Male',
  },
  interestedIn: {
    female: 'Female',
    male: 'Male',
  },
  relationshipGoal: {
    long_term: 'Long-term',
    short_term: 'Short-term',
    friendship: 'Friendship',
    figuring_out: 'Figuring it out',
  },
  visibility: {
    visible: 'Visible',
    hidden: 'Hidden',
  },
  verification: {
    unverified: 'Unverified',
    pending: 'Pending verification',
    verified: 'Verified',
    rejected: 'Verification rejected',
  },
  reportReason: {
    harassment: 'Harassment',
    scam: 'Scam',
    explicit_content: 'Explicit content',
    spam: 'Spam',
    fake_profile: 'Fake profile',
    underage_concern: 'Underage concern',
    other: 'Other',
  },
  reportStatus: {
    open: 'Open',
    reviewed: 'Reviewed',
    dismissed: 'Dismissed',
    actioned: 'Actioned',
  },
} as const

export function getOppositeDatingGender(gender: string) {
  return gender === 'male' ? 'female' : 'male'
}


export function validateProfilePhotoFile(file: Pick<File, 'type' | 'size'>) {
  if (!PROFILE_PHOTO_TYPES.includes(file.type as (typeof PROFILE_PHOTO_TYPES)[number])) {
    return { valid: false, error: 'Use a JPG, PNG, or WebP image.' }
  }
  if (file.size > PROFILE_PHOTO_MAX_SIZE) {
    return { valid: false, error: 'Profile photos must be 5MB or smaller.' }
  }
  return { valid: true, error: null }
}

export function splitInterests(value: string) {
  return value
    .split(',')
    .map(item => item.trim())
    .filter(Boolean)
    .slice(0, 12)
}

export function splitPhotoUrls(value: string) {
  return value
    .split(/\r?\n|,/)
    .map(item => item.trim())
    .filter(Boolean)
    .slice(0, 6)
}

export type QualityProfile = {
  bio?: string | null
  interests?: string[] | null
  relationship_goal?: string | null
  city?: string | null
  visibility_status?: string | null
  photos?: unknown[] | null
}

export function calculateProfileQuality(profile: QualityProfile) {
  const recommendations: string[] = []
  const photoCount = profile.photos?.length ?? 0
  let score = 0

  score += Math.min(photoCount, 3) * 15
  if (photoCount === 0) recommendations.push('Add at least one clear profile photo to become visible in discovery.')
  if (photoCount < 3) recommendations.push('Add a few more photos for a stronger profile.')

  const bioLength = profile.bio?.trim().length ?? 0
  if (bioLength >= 120) score += 20
  else if (bioLength >= 40) score += 12
  else recommendations.push('Write a short bio with what you enjoy and what you are looking for.')

  const interestCount = profile.interests?.filter(Boolean).length ?? 0
  score += Math.min(interestCount, 4) * 5
  if (interestCount < 3) recommendations.push('Add at least three interests to improve matching signal.')

  if (profile.relationship_goal && profile.relationship_goal !== 'figuring_out') score += 10
  else recommendations.push('Choose a clearer relationship goal if you know it.')

  if (profile.city?.trim()) score += 5
  else recommendations.push('Add a city or region if you are comfortable sharing it.')

  if (profile.visibility_status === 'visible') score += 10
  else recommendations.push('Turn visibility on when you are ready to appear in discovery.')

  return { score: Math.max(0, Math.min(100, score)), recommendations }
}

export function rankDiscoveryProfiles<T extends QualityProfile & { updated_at?: string; relationship_goal?: string | null; interests?: string[] | null }>(
  profiles: T[],
  currentProfile?: QualityProfile | null
) {
  const currentInterests = new Set(currentProfile?.interests ?? [])
  const currentGoal = currentProfile?.relationship_goal

  return [...profiles].sort((a, b) => {
    const scoreFor = (profile: T) => {
      const quality = calculateProfileQuality(profile).score
      const sharedInterests = (profile.interests ?? []).filter(interest => currentInterests.has(interest)).length
      const goalMatch = currentGoal && profile.relationship_goal === currentGoal ? 10 : 0
      const recency = profile.updated_at
        ? Math.max(0, 10 - Math.floor((Date.now() - new Date(profile.updated_at).getTime()) / 86400000))
        : 0
      return quality + sharedInterests * 8 + goalMatch + recency
    }
    return scoreFor(b) - scoreFor(a)
  })
}

export function getOrderedMatchPair(userA: string, userB: string) {
  return [userA, userB].sort() as [string, string]
}

export function getVerificationBadge(status: string | null | undefined) {
  const safe = VERIFICATION_STATUS_VALUES.includes(status as (typeof VERIFICATION_STATUS_VALUES)[number])
    ? status
    : 'unverified'
  if (safe === 'verified') return { label: 'Verified', tone: 'success' as const }
  if (safe === 'pending') return { label: 'Verification pending', tone: 'warning' as const }
  if (safe === 'rejected') return { label: 'Verification rejected', tone: 'danger' as const }
  return { label: 'Unverified', tone: 'neutral' as const }
}

export function filterAdminReports<T extends { status: string; reason: string }>(
  reports: T[],
  filters: { status?: string; reason?: string }
) {
  return reports.filter(report => {
    if (filters.status && filters.status !== 'all' && report.status !== filters.status) return false
    if (filters.reason && filters.reason !== 'all' && report.reason !== filters.reason) return false
    return true
  })
}

export function isReportStatus(value: string) {
  return REPORT_STATUS_VALUES.includes(value as (typeof REPORT_STATUS_VALUES)[number])
}

export function isReportReason(value: string) {
  return REPORT_REASON_VALUES.includes(value as (typeof REPORT_REASON_VALUES)[number])
}
