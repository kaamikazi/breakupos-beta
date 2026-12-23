import { z } from 'zod'
import {
  DATING_FIELD_LIMITS,
  GENDER_VALUES,
  INTERESTED_IN_VALUES,
  RELATIONSHIP_GOAL_VALUES,
  VISIBILITY_VALUES,
  VERIFICATION_STATUS_VALUES,
  REPORT_REASON_VALUES,
  REPORT_STATUS_VALUES,
  PROFILE_PHOTO_MAX_COUNT,
} from '@/lib/dating-shared'

export * from '@/lib/dating-shared'

const cleanedString = (max: number) => z.string().trim().max(max)

function normalizeDatingGender(value: unknown) {
  if (value === 'woman' || value === 'women' || value === 'female') return 'female'
  if (value === 'man' || value === 'men' || value === 'male') return 'male'
  return value
}

export const datingProfileSchema = z.object({
  display_name: cleanedString(DATING_FIELD_LIMITS.displayName).min(1),
  age: z.number().int().min(18).max(99),
  bio: cleanedString(DATING_FIELD_LIMITS.bio).default(''),
  gender: z.preprocess(normalizeDatingGender, z.enum(GENDER_VALUES)),
  interested_in: z.preprocess(normalizeDatingGender, z.enum(INTERESTED_IN_VALUES)),
  relationship_goal: z.enum(RELATIONSHIP_GOAL_VALUES),
  interests: z
    .array(cleanedString(DATING_FIELD_LIMITS.interest).min(1))
    .max(12)
    .default([]),
  city: cleanedString(DATING_FIELD_LIMITS.city).default(''),
  visibility_status: z.enum(VISIBILITY_VALUES).default('visible'),
  verification_status: z.enum(VERIFICATION_STATUS_VALUES).optional().default('unverified'),
  use_nickname: z.boolean().default(true),
  onboarding_completed: z.boolean().default(true),
  photo_urls: z
    .array(cleanedString(DATING_FIELD_LIMITS.photoUrl).url())
    .max(PROFILE_PHOTO_MAX_COUNT)
    .default([]),
})

export const datingActionSchema = z.object({
  target_user_id: z.string().uuid(),
})

export const verificationRequestSchema = z.object({
  request_note: z.string().trim().max(500).optional().default(''),
})

export const datingReportSchema = datingActionSchema.extend({
  reason: z.enum(REPORT_REASON_VALUES),
  details: cleanedString(DATING_FIELD_LIMITS.reportDetails).optional().default(''),
})

export const adminReportStatusSchema = z.object({
  status: z.enum(REPORT_STATUS_VALUES),
  internal_notes: cleanedString(1000).optional().default(''),
  block_reported_user: z.boolean().optional().default(false),
})

export type DatingProfileInput = z.infer<typeof datingProfileSchema>
