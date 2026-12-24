'use client'

import { useState, useCallback, useMemo } from 'react'
import dynamic from 'next/dynamic'
import {
  type CollisionDetection,
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  closestCorners,
  pointerWithin,
  DragOverlay,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { Search, X } from 'lucide-react'
import { PipelineColumn } from './PipelineColumn'
import { SituationCard } from './SituationCard'
import { STAGES } from '@/types'
import type { Situation, Stage } from '@/types'
import { toast } from 'sonner'

const QuickLogDialog = dynamic(() => import('./QuickLogDialog').then(m => m.QuickLogDialog), { ssr: false })

// Drop where the pointer is. closestCorners alone compares corner distances, so a small card
// in a neighbouring column beats the tall empty column the pointer is actually over. It is
// still right for keyboard moves, which have no pointer.
const dropTarget: CollisionDetection = args => {
  const underPointer = pointerWithin(args)
  return underPointer.length > 0 ? underPointer : closestCorners(args)
}

interface PipelineBoardProps {
  initialSituations: Situation[]
}

export function PipelineBoard({ initialSituations }: PipelineBoardProps) {
  const [situations, setSituations] = useState<Situation[]>(initialSituations)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [quickLog, setQuickLog] = useState<Situation | null>(null)
  // The dialog's code loads on the first tap, then stays mounted for its close animation.
  const [quickLogUsed, setQuickLogUsed] = useState(false)

  const sensors = useSensors(
    // Mouse: start dragging after a small move so clicks still open the card.
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // Touch: press-and-hold to drag, so swiping still scrolls the board.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    // Keyboard: Space picks up a card, arrows move it, Space drops, Escape cancels.
    // Enter is left free so it can open the card.
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    })
  )

  const openQuickLog = useCallback((situation: Situation) => {
    setQuickLogUsed(true)
    setQuickLog(situation)
  }, [])

  const handleLogged = useCallback((id: string, updates: Partial<Situation>) => {
    setSituations(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s))
  }, [])

  const activeSituation = situations.find(s => s.id === activeId) ?? null

  const visibleSituations = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return situations
    return situations.filter(s =>
      s.name.toLowerCase().includes(q) ||
      s.red_flags?.some(flag => flag.toLowerCase().includes(q)) ||
      s.green_flags?.some(flag => flag.toLowerCase().includes(q))
    )
  }, [situations, query])

  const getStageSituations = useCallback(
    (stage: Stage) => visibleSituations.filter(s => s.stage === stage),
    [visibleSituations]
  )

  const stageLabel = (stage: Stage) => STAGES.find(s => s.id === stage)?.label ?? stage

  // Optimistically moves a card and persists it; reverts and reports on failure.
  const persistStage = async (situation: Situation, from: Stage, to: Stage) => {
    setSituations(prev => prev.map(s => s.id === situation.id ? { ...s, stage: to } : s))
    try {
      const res = await fetch(`/api/situations/${situation.id}/stage`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage: to }),
      })
      if (!res.ok) throw new Error()
      return true
    } catch {
      setSituations(prev => prev.map(s => s.id === situation.id ? { ...s, stage: from } : s))
      toast.error('Failed to update stage')
      return false
    }
  }

  const moveSituation = async (situation: Situation, from: Stage, to: Stage) => {
    if (!(await persistStage(situation, from, to))) return
    toast.success(`Moved ${situation.name} to ${stageLabel(to)}`, {
      action: {
        label: 'Undo',
        onClick: async () => {
          if (await persistStage(situation, to, from)) {
            toast.success(`Moved ${situation.name} back to ${stageLabel(from)}`)
          }
        },
      },
    })
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    setActiveId(null)
    if (!over) return

    const activeSit = situations.find(s => s.id === active.id)
    if (!activeSit) return

    // overId is either a stage id or a situation id
    const overId = over.id as string
    const targetStage = STAGES.find(s => s.id === overId)?.id
      ?? situations.find(s => s.id === overId)?.stage

    if (!targetStage || targetStage === activeSit.stage) return
    await moveSituation(activeSit, activeSit.stage, targetStage)
  }

  const filtering = query.trim().length > 0

  return (
    <>
      {situations.length > 0 && (
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => { if (e.key === 'Escape') setQuery('') }}
              placeholder="Search by name or flag"
              aria-label="Search situations"
              className="h-9 w-full rounded-lg border border-border bg-card pl-8 pr-8 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-pink-500/50 [&::-webkit-search-cancel-button]:hidden"
            />
            {filtering && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {filtering
              ? `${visibleSituations.length} of ${situations.length} match`
              : <><span className="sm:hidden">Press and hold a card to move it</span><span className="hidden sm:inline">Drag cards between columns · Space to pick up with keyboard</span></>}
          </p>
        </div>
      )}
      <DndContext
        id="pipeline-board" // stable id avoids SSR/client aria-describedby mismatch
        sensors={sensors}
        collisionDetection={dropTarget}
        onDragStart={e => setActiveId(e.active.id as string)}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="flex gap-4 overflow-x-auto pb-4 min-h-[calc(100vh-200px)] snap-x snap-mandatory sm:snap-none">
          {STAGES.map(stage => (
            <PipelineColumn
              key={stage.id}
              stage={stage}
              situations={getStageSituations(stage.id)}
              onQuickLog={openQuickLog}
            />
          ))}
        </div>
        <DragOverlay>
          {activeSituation && (
            <div className="rotate-3 scale-105">
              <SituationCard situation={activeSituation} />
            </div>
          )}
        </DragOverlay>
      </DndContext>
      {quickLogUsed && (
        <QuickLogDialog situation={quickLog} onClose={() => setQuickLog(null)} onLogged={handleLogged} />
      )}
    </>
  )
}
