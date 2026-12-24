'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { LazySituationForm, preloadSituationForm } from '@/components/Situation/LazySituationForm'
import { InlineAlert } from '@/components/shared/InlineAlert'

export function OnboardingGuide() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [addingSample, setAddingSample] = useState(false)

  const addSample = async () => {
    setAddingSample(true)
    try {
      const res = await fetch('/api/situations/sample', { method: 'POST' })
      if (!res.ok) throw new Error()
      router.refresh() // the guide gives way to the board once this lands
    } catch {
      toast.error('Could not add the sample')
      setAddingSample(false)
    }
  }

  return (
    <section className="mb-6 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="mb-2 inline-flex rounded-full border border-pink-500/30 bg-pink-500/10 px-3 py-1 text-xs text-pink-800 dark:text-pink-200">
            First run
          </div>
          <h2 className="text-xl font-semibold text-foreground">Create your first situation</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-subtle">
            A situation is any connection you want to understand: a talking stage, date, ex, ghost, or no-contact recovery case. Start lightweight; you can add flags, notes, and interactions later.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <Button variant="outline" onClick={addSample} disabled={addingSample} className="border-input text-soft">
            {addingSample ? 'Adding...' : 'Look around with a sample'}
          </Button>
          <Button
            onClick={() => setOpen(true)}
            onPointerEnter={preloadSituationForm}
            onFocus={preloadSituationForm}
            className="bg-pink-500 text-white hover:bg-pink-600">
            Create first situation
          </Button>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
        <InlineAlert tone="info" title="Interaction examples">
          Message, date, call, ghost, left on read, conflict, repair, boundary, or relapse.
        </InlineAlert>
        <InlineAlert tone="success" title="Privacy expectation">
          Use nicknames if you want. You can export or delete relationship data from Privacy.
        </InlineAlert>
        <InlineAlert tone="warning" title="Safety note">
          BreakupOS is not therapy or crisis support. Use trusted help for danger, abuse, or self-harm risk.
        </InlineAlert>
      </div>
      <LazySituationForm open={open} onClose={() => setOpen(false)} />
    </section>
  )
}
