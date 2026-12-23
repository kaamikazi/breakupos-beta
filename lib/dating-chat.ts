import { z } from 'zod'
import { CHAT_MESSAGE_MAX_LENGTH, CHAT_PAGE_SIZE, REPLY_HELPER_TONES } from '@/lib/dating-chat-shared'

export * from '@/lib/dating-chat-shared'

export const chatMessageSchema = z.object({
  body: z.string().trim().min(1).max(CHAT_MESSAGE_MAX_LENGTH),
})

export const chatPaginationSchema = z.object({
  before: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(CHAT_PAGE_SIZE),
})

export const replyHelperSchema = z.object({
  tone: z.enum(REPLY_HELPER_TONES).default('gentle'),
})
