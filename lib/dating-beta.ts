import { z } from 'zod'

export { getVerificationBadge, filterAdminReports, isReportStatus, isReportReason } from '@/lib/dating-shared'

export const onboardingStepSchema = z.object({
  step: z.number().int().min(1).max(5),
})
