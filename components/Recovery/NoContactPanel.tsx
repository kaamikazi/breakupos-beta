'use client'

import { useEffect, useRef, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { LazyDoNotTextDialog, preloadDoNotText } from '@/components/Recovery/LazyDoNotTextDialog'
import { isPauseRunning, startPause } from '@/lib/do-not-text'
import { FIELD_LIMITS } from '@/lib/domain'
import {
  RECOVERY_MILESTONES,
  getBestStreak,
  getCustomMilestones,
  getLatestMilestone,
  getNextMilestone,
  getStreakDays,
  getUnrecordedMilestones,
} from '@/lib/recovery'
import type { Interaction, Situation } from '@/types'
import { toast } from 'sonner'

interface NoContactPanelProps {
  situation: Situation
  interactions: Interaction[]
  onSituationUpdate: (updates: Partial<Situation>) => Promise<void>
  onInteractionAdded?: (interaction: Interaction) => void
  /** Called with the saved situation after a relapse, which can change the streak. */
  onSituationReplaced?: (situation: Situation) => void
}

const days = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`

export function NoContactPanel({
  situation,
  interactions,
  onSituationUpdate,
  onInteractionAdded,
  onSituationReplaced,
}: NoContactPanelProps) {
  const [reason, setReason] = useState('')
  const [milestone, setMilestone] = useState('')
  const [relapseNote, setRelapseNote] = useState('')
  const [askAboutStreak, setAskAboutStreak] = useState(false)
  const [savingRelapse, setSavingRelapse] = useState(false)
  const [emergencyOpen, setEmergencyOpen] = useState(false)

  const noContactStarted = situation.no_contact_started ?? null
  const streak = getStreakDays(noContactStarted)
  const best = getBestStreak(situation.best_no_contact_streak, streak)
  const relapses = interactions.filter(i => i.type === 'relapse')
  const reasons = situation.no_contact_reasons ?? []
  const milestones = situation.recovery_milestones ?? []
  const customMilestones = getCustomMilestones(milestones)
  const latestMilestone = getLatestMilestone(streak)
  const nextMilestone = getNextMilestone(streak)

  // Record and celebrate milestones as the days add up. Saving them is what stops the
  // same one from being celebrated on every visit.
  const recordedFor = useRef<string | null>(null)
  useEffect(() => {
    if (!noContactStarted) return
    const recorded = situation.recovery_milestones ?? []
    const reached = getUnrecordedMilestones(streak, recorded)
    const key = `${noContactStarted}:${streak}`
    if (reached.length === 0 || recordedFor.current === key) return
    recordedFor.current = key
    toast.success(`${reached[reached.length - 1].label} of no contact`, {
      description: 'You did that. It counts, however it felt.',
    })
    void onSituationUpdate({ recovery_milestones: [...reached.map(item => item.label).reverse(), ...recorded] })
  }, [noContactStarted, streak, situation.recovery_milestones, onSituationUpdate])

  const startNoContact = async () => {
    await onSituationUpdate({
      is_breakup_mode: true,
      stage: 'no_contact',
      no_contact_started: new Date().toISOString().split('T')[0],
    })
    toast.success('No-contact mode started. One sane day at a time.')
  }

  const addReason = async () => {
    if (!reason.trim()) return
    await onSituationUpdate({ no_contact_reasons: [reason.trim(), ...reasons] })
    setReason('')
  }

  const addMilestone = async () => {
    const value = milestone.trim()
    if (!value) return
    if (!milestones.includes(value)) await onSituationUpdate({ recovery_milestones: [value, ...milestones] })
    setMilestone('')
  }

  const openDoNotText = () => {
    if (!isPauseRunning()) startPause()
    setEmergencyOpen(true)
  }

  const logRelapse = async (restartStreak: boolean) => {
    setSavingRelapse(true)
    try {
      const res = await fetch(`/api/situations/${situation.id}/relapse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: relapseNote, restart_streak: restartStreak }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data) {
        toast.error(typeof data?.error === 'string' ? data.error : 'Could not log relapse')
        return
      }
      onInteractionAdded?.(data.interaction)
      onSituationReplaced?.(data.situation)
      setRelapseNote('')
      setAskAboutStreak(false)
      toast.success(
        !noContactStarted
          ? 'Logged. Reset does not mean ruined.'
          : restartStreak ? 'Logged. Your new streak starts today.' : 'Logged. Your streak continues.',
        { description: best > 0 ? `Your best so far is ${days(best)}. Nothing takes that away.` : undefined }
      )
    } catch {
      toast.error('Could not log relapse')
    } finally {
      setSavingRelapse(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-foreground">No-Contact Mode</h3>
            <p className="text-sm text-emerald-800/80 dark:text-emerald-100/80 mt-1">
              The goal is not to win the breakup. The goal is to get your nervous system back.
            </p>
          </div>
          {noContactStarted ? (
            <div className="text-right">
              <div className="text-4xl font-bold text-foreground">{streak}</div>
              <div className="text-xs text-emerald-800 dark:text-emerald-200">day streak since {format(parseISO(noContactStarted), 'MMM d')}</div>
              {best > 0 && (
                <div className="mt-1 text-xs text-muted-foreground">
                  {best > streak ? `Best: ${days(best)}` : 'Your best so far'}
                </div>
              )}
            </div>
          ) : (
            <Button onClick={startNoContact} className="bg-emerald-500 hover:bg-emerald-600 text-white">
              Start No Contact
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">Emergency Screen</h3>
            <Button
              size="sm"
              variant="outline"
              className="border-red-500/40 text-red-700 dark:text-red-300 hover:bg-red-500/10"
              onClick={openDoNotText}
              onPointerEnter={preloadDoNotText}
              onFocus={preloadDoNotText}
            >
              Do Not Text
            </Button>
          </div>
          <p className="text-sm text-subtle">
            About to text them? Start a 20-minute timer with your reasons in front of you.
          </p>
          <LazyDoNotTextDialog open={emergencyOpen} onOpenChange={setEmergencyOpen} situation={situation} />

          <div className="space-y-2">
            <label className="text-xs text-subtle">Reason to stay no-contact</label>
            <div className="flex gap-2">
              <Input
                value={reason}
                onChange={e => setReason(e.target.value)}
                placeholder="Because I deserve consistency."
                className="bg-muted border-input text-foreground"
              />
              <Button onClick={addReason} className="bg-pink-500 hover:bg-pink-600 text-white">Add</Button>
            </div>
          </div>
          <div className="space-y-2">
            {reasons.length === 0 ? (
              <p className="text-sm text-muted-foreground">Add reasons for your future self. Future you has excellent taste.</p>
            ) : reasons.map(item => (
              <div key={item} className="text-sm text-soft bg-background border border-border rounded-md p-2">
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-foreground">Relapse Log</h3>
          <Textarea
            value={relapseNote}
            onChange={e => setRelapseNote(e.target.value)}
            placeholder="What happened, what triggered it, and what will help next time?"
            maxLength={FIELD_LIMITS.note}
            className="bg-muted border-input text-foreground min-h-[96px]"
          />
          {askAboutStreak ? (
            <div role="group" aria-labelledby="streak-question" className="space-y-3 rounded-lg border border-border bg-background p-4">
              <div>
                <p id="streak-question" className="text-sm font-medium text-foreground">Do you want to restart your streak?</p>
                <p className="mt-1 text-xs text-subtle">
                  You are on {days(streak)}. One slip does not undo them, so it is your call.
                  {best > 0 && ` Your best of ${days(best)} stays on record.`}
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button size="sm" disabled={savingRelapse} onClick={() => logRelapse(false)} className="bg-emerald-600 text-white hover:bg-emerald-700">
                  Keep my streak
                </Button>
                <Button size="sm" variant="outline" disabled={savingRelapse} onClick={() => logRelapse(true)} className="border-input text-soft hover:bg-muted">
                  Restart from today
                </Button>
                <Button size="sm" variant="ghost" disabled={savingRelapse} onClick={() => setAskAboutStreak(false)} className="text-subtle">
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <Button
              onClick={() => (noContactStarted ? setAskAboutStreak(true) : logRelapse(false))}
              disabled={savingRelapse}
              variant="outline"
              className="border-input text-soft hover:bg-muted"
            >
              Log Relapse
            </Button>
          )}
          <div className="space-y-2">
            {relapses.length === 0 ? (
              <p className="text-sm text-muted-foreground">No relapses logged. Keep it boring. Boring is healing.</p>
            ) : relapses.map(item => (
              <div key={item.id} className="text-sm text-soft border border-border rounded-md p-2">
                <span className="text-muted-foreground">{format(parseISO(item.date), 'MMM d')}:</span> {item.note}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Recovery Milestones</h3>
            <p className="text-xs text-muted-foreground">
              {!noContactStarted
                ? 'These fill in by themselves once no contact starts.'
                : nextMilestone
                ? `${latestMilestone ? `${latestMilestone.label} done. ` : ''}${days(nextMilestone.days - streak)} until ${nextMilestone.label}.`
                : 'Every milestone reached. Keep choosing peace.'}
            </p>
          </div>
          <div className="flex gap-2">
            <Input
              value={milestone}
              onChange={e => setMilestone(e.target.value)}
              placeholder="Custom milestone"
              className="bg-muted border-input text-foreground h-9"
            />
            <Button size="sm" onClick={addMilestone} className="bg-pink-500 hover:bg-pink-600 text-white">Add</Button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {RECOVERY_MILESTONES.map(item => {
            const reached = item.days <= streak
            const before = !reached && (item.days <= best || milestones.includes(item.label))
            return (
              <span
                key={item.label}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${
                  reached
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                    : before
                    ? 'border-dashed border-emerald-500/40 text-subtle'
                    : 'border-border text-muted-foreground'
                }`}
              >
                {reached && <Check className="size-3" aria-hidden="true" />}
                {item.label}
                {reached && <span className="sr-only">reached</span>}
                {before && <span>· reached before</span>}
              </span>
            )
          })}
        </div>
        {customMilestones.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {customMilestones.map(item => (
              <div key={item} className="text-sm text-emerald-800 dark:text-emerald-200 bg-emerald-500/10 border border-emerald-500/20 rounded-md p-2">
                {item}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
