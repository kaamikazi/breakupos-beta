import type { InteractionType, Sentiment } from '@/types'

export const INTERACTION_ICONS: Record<InteractionType, string> = {
  message: '💬',
  date: '📅',
  call: '📞',
  ghost: '👻',
  breadcrumb: '🍞',
  left_on_read: '👁️',
  relapse: '↩',
  boundary: '🧱',
  conflict: '⚠️',
  repair: '🧩',
  stage_change: '➡',
}

export interface QuickLogOption {
  type: InteractionType
  label: string
  sentiment: Sentiment
}

/**
 * One-tap options for the board. Each has the sentiment it usually carries, so a tap is
 * enough. Relapses are left out on purpose: they go through the Recovery tab, which asks
 * what to do about the streak.
 */
export const QUICK_LOG_OPTIONS: readonly QuickLogOption[] = [
  { type: 'message', label: 'Message', sentiment: 'neutral' },
  { type: 'call', label: 'Call', sentiment: 'positive' },
  { type: 'date', label: 'Date', sentiment: 'positive' },
  { type: 'left_on_read', label: 'Left on read', sentiment: 'negative' },
  { type: 'ghost', label: 'Ghosted', sentiment: 'negative' },
  { type: 'breadcrumb', label: 'Breadcrumb', sentiment: 'negative' },
  { type: 'conflict', label: 'Conflict', sentiment: 'negative' },
  { type: 'repair', label: 'Repair', sentiment: 'positive' },
  { type: 'boundary', label: 'Boundary', sentiment: 'neutral' },
]
