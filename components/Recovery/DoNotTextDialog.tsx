'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { PAUSE_MS, endPause, formatCountdown, getPauseUntil, startPause, subscribePause } from '@/lib/do-not-text'
import { getStreakDays } from '@/lib/recovery'
import type { Situation } from '@/types'

export type DoNotTextSituation = Pick<
  Situation,
  'id' | 'name' | 'avatar_emoji' | 'no_contact_started' | 'no_contact_reasons'
>

interface DoNotTextDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Show this person only. Without it, everyone in no contact is loaded. */
  situation?: DoNotTextSituation
}

const FALLBACK_REASONS = [
  'They already showed you the pattern.',
  'Silence is data.',
  'Peace is better than a dopamine spike.',
]

export function DoNotTextDialog({ open, onOpenChange, situation }: DoNotTextDialogProps) {
  const done = () => {
    onOpenChange(false)
    // After the close animation, so the text doesn't change while it fades out.
    setTimeout(endPause, 200)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <DoNotTextBody situation={situation} onDone={done} />
      </DialogContent>
    </Dialog>
  )
}

function DoNotTextBody({ situation, onDone }: { situation?: DoNotTextSituation; onDone: () => void }) {
  const until = useSyncExternalStore(subscribePause, getPauseUntil, () => 0)
  const [now, setNow] = useState(() => Date.now())
  const [loaded, setLoaded] = useState<DoNotTextSituation[] | null>(null)

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (situation) return
    const controller = new AbortController()
    fetch('/api/recovery/do-not-text', { signal: controller.signal })
      .then(res => (res.ok ? res.json() : []))
      .then((rows: DoNotTextSituation[]) => setLoaded(rows))
      .catch(() => { if (!controller.signal.aborted) setLoaded([]) })
    return () => controller.abort()
  }, [situation])

  const situations = situation ? [situation] : loaded
  const left = Math.min(PAUSE_MS, Math.max(0, until - now))
  const finished = left === 0
  const hasReasons = situations?.some(item => (item.no_contact_reasons ?? []).length > 0)

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-lg">{finished ? 'You waited it out' : 'Not yet. Give it 20 minutes.'}</DialogTitle>
        <DialogDescription className="text-subtle">
          {finished
            ? 'The urge usually looks different from here. You can still choose not to.'
            : 'Drink some water. Write the message in a notes app, not to them. You can close this; the timer keeps going.'}
        </DialogDescription>
      </DialogHeader>

      <div className="rounded-xl border border-border bg-card p-5 text-center">
        <div role="timer" aria-label="Time left" className="text-5xl font-bold tabular-nums text-foreground">
          {formatCountdown(left)}
        </div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div
            className="h-full rounded-full bg-pink-500 transition-[width] duration-500 ease-linear"
            style={{ width: `${((PAUSE_MS - left) / PAUSE_MS) * 100}%` }}
          />
        </div>
      </div>

      <div className="space-y-4">
        {situations === null ? (
          <p className="text-sm text-muted-foreground">Loading your reasons...</p>
        ) : hasReasons ? (
          situations.filter(item => (item.no_contact_reasons ?? []).length > 0).map(item => {
            const streak = getStreakDays(item.no_contact_started, new Date(now))
            return (
              <section key={item.id}>
                <h3 className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground">
                  <span aria-hidden="true">{item.avatar_emoji}</span>
                  <span className="sensitive-name truncate">{item.name}</span>
                  {streak > 0 && (
                    <span className="ml-auto shrink-0 text-xs font-normal text-emerald-700 dark:text-emerald-300">
                      {streak} {streak === 1 ? 'day' : 'days'} so far
                    </span>
                  )}
                </h3>
                <ul className="space-y-1.5 text-sm text-soft">
                  {(item.no_contact_reasons ?? []).slice(0, 5).map(reason => (
                    <li key={reason} className="rounded-md border border-border bg-background p-2">{reason}</li>
                  ))}
                </ul>
              </section>
            )
          })
        ) : (
          <section>
            <ul className="space-y-1.5 text-sm text-soft">
              {FALLBACK_REASONS.map(reason => (
                <li key={reason} className="rounded-md border border-border bg-background p-2">{reason}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              Your own reasons work better. Add them in the Recovery tab of a situation and they will show up here.
            </p>
          </section>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <Button onClick={onDone} className="bg-pink-500 text-white hover:bg-pink-600 sm:flex-1">
          {finished ? 'I didn’t text' : 'The urge passed'}
        </Button>
        <Button variant="outline" onClick={startPause} className="border-input text-soft sm:flex-1">
          {finished ? 'Another 20 minutes' : 'Start over at 20:00'}
        </Button>
      </div>
      <p className="text-center text-xs text-muted-foreground">
        If you feel unsafe, see <Link href="/safety" className="underline hover:text-foreground">Safety</Link>.
      </p>
    </>
  )
}
