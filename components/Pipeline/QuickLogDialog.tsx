'use client'

import { useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { FIELD_LIMITS } from '@/lib/domain'
import { INTERACTION_ICONS, QUICK_LOG_OPTIONS, type QuickLogOption } from '@/lib/interaction-meta'
import type { Situation } from '@/types'

interface QuickLogDialogProps {
  situation: Situation | null
  onClose: () => void
  onLogged: (situationId: string, updates: Partial<Situation>) => void
}

export function QuickLogDialog({ situation, onClose, onLogged }: QuickLogDialogProps) {
  // Keep the last situation so its name doesn't vanish during the close animation.
  const [shown, setShown] = useState(situation)
  if (situation && situation !== shown) setShown(situation)

  return (
    <Dialog open={situation !== null} onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-md">
        {shown && <QuickLogBody key={shown.id} situation={shown} onClose={onClose} onLogged={onLogged} />}
      </DialogContent>
    </Dialog>
  )
}

function QuickLogBody({ situation, onClose, onLogged }: QuickLogDialogProps & { situation: Situation }) {
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState<string | null>(null)
  const inNoContact = situation.stage === 'no_contact'

  const log = async (option: QuickLogOption) => {
    if (saving) return
    setSaving(option.type)
    try {
      const res = await fetch('/api/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          situation_id: situation.id,
          type: option.type,
          sentiment: option.sentiment,
          note: note.trim(),
        }),
      })
      if (!res.ok) throw new Error()
      const saved = await res.json()
      onLogged(situation.id, saved.situation ?? { last_interaction: saved.date })
      toast.success(`${option.label} logged for today`)
      onClose()
    } catch {
      // Stay open with the note intact so it can be retried.
      toast.error('Could not log that. Try again.')
    } finally {
      setSaving(null)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          What happened with <span className="sensitive-name inline-block">{situation.name}</span>?
        </DialogTitle>
        <DialogDescription>Tap one to log it for today.</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-3 gap-2">
        {QUICK_LOG_OPTIONS.map(option => (
          <button
            key={option.type}
            type="button"
            onClick={() => log(option)}
            disabled={saving !== null}
            aria-busy={saving === option.type}
            className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border border-border bg-card px-1 py-2 text-xs text-soft transition-colors hover:border-pink-500/50 hover:bg-muted disabled:opacity-50"
          >
            <span className="text-lg leading-none" aria-hidden="true">{INTERACTION_ICONS[option.type]}</span>
            {saving === option.type ? 'Saving...' : option.label}
          </button>
        ))}
      </div>
      <Input
        value={note}
        onChange={e => setNote(e.target.value)}
        maxLength={FIELD_LIMITS.note}
        placeholder="Add a note first (optional)"
        aria-label="Note (optional)"
        className="border-input bg-muted text-foreground"
      />
      <p className="text-xs text-muted-foreground">
        {inNoContact ? (
          <>Broke no contact? <Link href={`/situation/${situation.id}?tab=recovery`} className="underline hover:text-foreground">Log it in Recovery</Link>, where you decide what happens to your streak.</>
        ) : (
          <>Different day or mood? <Link href={`/situation/${situation.id}?tab=interactions`} className="underline hover:text-foreground">Add it with details</Link>.</>
        )}
      </p>
    </>
  )
}
