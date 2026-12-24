'use client'

import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { differenceInDays, parseISO } from 'date-fns'
import { HeartMeter } from '@/components/shared/HeartMeter'
import { getCompatibilityColor } from '@/lib/compatibility'
import { VIBE_COLORS } from '@/types'
import type { Situation, Vibe } from '@/types'

interface SituationCardProps {
  situation: Situation
  /** Opens the quick log. Left out for the copy shown while dragging. */
  onQuickLog?: (situation: Situation) => void
}

export function SituationCard({ situation, onQuickLog }: SituationCardProps) {
  const router = useRouter()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: situation.id,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  const daysSinceLast = situation.last_interaction
    ? differenceInDays(new Date(), parseISO(situation.last_interaction))
    : null

  const compatColor = getCompatibilityColor(situation.compatibility)
  const vibeColor = VIBE_COLORS[situation.vibe as Vibe]
  const topRedFlag = situation.red_flags?.[0]

  const href = `/situation/${situation.id}`

  const handleClick = () => {
    if (isDragging) return
    router.push(href)
  }

  // Warm the route on hover/focus so opening a card feels instant.
  const prefetch = () => router.prefetch(href)

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    listeners?.onKeyDown?.(e)
    if (e.key === 'Enter' && !isDragging) {
      e.preventDefault()
      router.push(href)
    }
  }

  // The button sits inside the draggable, clickable card, so keep its events to itself.
  const stop = (e: React.SyntheticEvent) => e.stopPropagation()

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onPointerEnter={prefetch}
      onFocus={prefetch}
      aria-label={`${situation.name}, compatibility ${situation.compatibility}. Press Enter to open, Space to move.`}
      className="bg-card border border-border rounded-lg p-3 cursor-pointer hover:border-muted-foreground/60 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/30 transition-all select-none group outline-none focus-visible:ring-2 focus-visible:ring-pink-500/60 touch-manipulation"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xl shrink-0">{situation.avatar_emoji}</span>
          <span className="font-medium text-foreground text-sm truncate sensitive-name">{situation.name}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Vibe dot */}
          <div
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: vibeColor }}
            title={situation.vibe}
          />
          {/* Compatibility badge */}
          <span
            className="text-xs font-bold tabular-nums"
            style={{ color: compatColor }}
          >
            {situation.compatibility}
          </span>
        </div>
      </div>

      {/* Heart meter */}
      <HeartMeter value={situation.emotional_invest} size="sm" />

      {/* Last interaction and quick log */}
      <div className="mt-1 flex min-h-8 items-center justify-between gap-2">
        <span className={`text-xs ${daysSinceLast !== null && daysSinceLast > 7 ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground'}`}>
          {daysSinceLast === null
            ? ''
            : daysSinceLast <= 0
            ? 'Today'
            : daysSinceLast === 1
            ? 'Yesterday'
            : `${daysSinceLast}d ago`}
        </span>
        {onQuickLog && (
          <button
            type="button"
            aria-label={`Log an interaction with ${situation.name}`}
            title="Quick log"
            onClick={e => { stop(e); onQuickLog(situation) }}
            onPointerDown={stop}
            onMouseDown={stop}
            onTouchStart={stop}
            onKeyDown={stop}
            className="-mb-1 -mr-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-pink-500/10 hover:text-pink-700 dark:hover:text-pink-300"
          >
            <Plus className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Top red flag */}
      {topRedFlag && (
        <div className="mt-1.5 text-xs text-red-600 dark:text-red-400 truncate">
          🚩 {topRedFlag}
        </div>
      )}
    </div>
  )
}
