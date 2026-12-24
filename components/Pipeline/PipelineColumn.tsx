'use client'

import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { SituationCard } from './SituationCard'
import type { Situation, Stage } from '@/types'

interface PipelineColumnProps {
  stage: { id: Stage; label: string; emoji: string; emptyMessage: string }
  situations: Situation[]
  onQuickLog: (situation: Situation) => void
}

export function PipelineColumn({ stage, situations, onQuickLog }: PipelineColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id })

  const avgCompat = situations.length
    ? Math.round(situations.reduce((s, sit) => s + sit.compatibility, 0) / situations.length)
    : null

  return (
    <section aria-label={`${stage.label}, ${situations.length} situation${situations.length === 1 ? '' : 's'}`} className="flex flex-col min-w-[240px] w-[240px] shrink-0 snap-start">
      {/* Column header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-1.5">
          <span className="text-base">{stage.emoji}</span>
          <span className="text-sm font-semibold text-foreground">{stage.label}</span>
          <span className="text-xs text-muted-foreground bg-muted rounded-full px-1.5 py-0.5">
            {situations.length}
          </span>
        </div>
        {avgCompat !== null && (
          <span className="text-xs text-muted-foreground">avg {avgCompat}</span>
        )}
      </div>

      {/* Droppable area */}
      <div
        ref={setNodeRef}
        className={`flex-1 min-h-[200px] rounded-lg p-2 transition-colors ${
          isOver ? 'bg-muted/60 ring-1 ring-pink-500/40' : 'bg-card/40'
        }`}
      >
        <SortableContext
          items={situations.map(s => s.id)}
          strategy={verticalListSortingStrategy}
        >
          {situations.length === 0 ? (
            <div className="flex items-center justify-center h-full min-h-[120px]">
              <p className="text-xs text-faint text-center px-4">{stage.emptyMessage}</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {situations.map(sit => (
                <SituationCard key={sit.id} situation={sit} onQuickLog={onQuickLog} />
              ))}
            </div>
          )}
        </SortableContext>
      </div>
    </section>
  )
}
