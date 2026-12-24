'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { differenceInDays, parseISO, format } from 'date-fns'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { CompatibilityRing } from '@/components/shared/CompatibilityRing'
import { StageBadge } from '@/components/shared/StageBadge'
import { HeartMeter } from '@/components/shared/HeartMeter'
import { FlagManager } from '@/components/Situation/FlagManager'
import { VibeSelector } from '@/components/Situation/VibeSelector'
import { CompatibilityBreakdown } from '@/components/Situation/CompatibilityBreakdown'
import { GenerateReportButton } from '@/components/Reports/GenerateReportButton'
import { STAGES, STAGE_SELECT_ITEMS, VIBE_COLORS } from '@/types'
import type { Situation, Interaction, AIAdvice, Profile, Stage, Vibe } from '@/types'
import { toast } from 'sonner'
import { useDebounceValue } from 'usehooks-ts'
import { useEffect, useRef } from 'react'
import dynamic from 'next/dynamic'

// Only the active tab's panel is mounted, so the other tabs' code is split out of the
// page bundle. It still server-renders when a tab is opened from the URL, and every
// tab is prefetched once the page is idle so switching tabs never waits on the network.
const InteractionLog = dynamic(() => import('@/components/Situation/InteractionLog').then(m => m.InteractionLog))
const SituationTimeline = dynamic(() => import('@/components/Situation/SituationTimeline').then(m => m.SituationTimeline))
const NoContactPanel = dynamic(() => import('@/components/Recovery/NoContactPanel').then(m => m.NoContactPanel))
const AdvisorChat = dynamic(() => import('@/components/Advisor/AdvisorChat').then(m => m.AdvisorChat))

function prefetchTabPanels() {
  void import('@/components/Situation/InteractionLog')
  void import('@/components/Situation/SituationTimeline')
  void import('@/components/Recovery/NoContactPanel')
  void import('@/components/Advisor/AdvisorChat')
}

interface SituationDetailClientProps {
  situation: Situation
  interactions: Interaction[]
  advice: AIAdvice[]
  profile: Profile
  initialTab?: string
  /** unavailable: stored vault can't be decrypted; configured: server has an encryption key. */
  vault?: { unavailable: boolean; configured: boolean }
}

const TABS = ['overview', 'interactions', 'recovery', 'advisor', 'settings'] as const
type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

function SaveIndicator({ status }: { status: SaveStatus }) {
  if (status === 'idle') return null
  const text = status === 'saving' ? 'Saving…' : status === 'saved' ? 'Saved' : 'Couldn’t save — keep this tab open and try again'
  const color = status === 'error' ? 'text-red-600 dark:text-red-400' : status === 'saved' ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'
  return <span className={`text-xs ${color}`} role="status" aria-live="polite">{text}</span>
}

export function SituationDetailClient({
  situation: initialSituation,
  interactions: initialInteractions,
  advice,
  profile,
  initialTab,
  vault: vaultInfo = { unavailable: false, configured: true },
}: SituationDetailClientProps) {
  const vaultLocked = vaultInfo.unavailable || !vaultInfo.configured
  const router = useRouter()

  useEffect(() => {
    // Warm the other tabs' code after the page has settled.
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(prefetchTabPanels, { timeout: 2000 })
      return () => window.cancelIdleCallback(handle)
    }
    const timer = window.setTimeout(prefetchTabPanels, 1000)
    return () => window.clearTimeout(timer)
  }, [])
  const [situation, setSituation] = useState(initialSituation)
  const [interactions, setInteractions] = useState(initialInteractions)
  const [notesStatus, setNotesStatus] = useState<SaveStatus>('idle')
  const [vaultStatus, setVaultStatus] = useState<SaveStatus>('idle')
  const [deleting, setDeleting] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [tab, setTab] = useState<string>(
    initialTab && (TABS as readonly string[]).includes(initialTab) ? initialTab : 'overview'
  )
  const [notes, setNotes] = useState(initialSituation.notes ?? '')
  const [vault, setVault] = useState(initialSituation.private_vault ?? '')
  const [debouncedNotes] = useDebounceValue(notes, 500)
  const [debouncedVault] = useDebounceValue(vault, 700)
  const isFirstNotesRender = useRef(true)
  const isFirstVaultRender = useRef(true)

  // Autosave notes
  useEffect(() => {
    if (isFirstNotesRender.current) {
      isFirstNotesRender.current = false
      return
    }
    const save = async () => {
      setNotesStatus('saving')
      try {
        const res = await fetch(`/api/situations/${situation.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notes: debouncedNotes }),
        })
        setNotesStatus(res.ok ? 'saved' : 'error')
      } catch {
        setNotesStatus('error')
      }
    }
    save()
  }, [debouncedNotes, situation.id])

  useEffect(() => {
    if (isFirstVaultRender.current) {
      isFirstVaultRender.current = false
      return
    }
    const save = async () => {
      setVaultStatus('saving')
      try {
        const res = await fetch(`/api/situations/${situation.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ private_vault: debouncedVault }),
        })
        setVaultStatus(res.ok ? 'saved' : 'error')
        if (!res.ok) {
          const payload = await res.json().catch(() => null)
          if (typeof payload?.error === 'string') toast.error(payload.error)
        }
      } catch {
        setVaultStatus('error')
      }
    }
    save()
  }, [debouncedVault, situation.id])

  // Warn before leaving while typed notes haven't been sent yet.
  const hasPendingText = notes !== debouncedNotes || vault !== debouncedVault
    || notesStatus === 'saving' || vaultStatus === 'saving'
  useEffect(() => {
    if (!hasPendingText) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [hasPendingText])

  // Keep the selected tab in the URL so refresh / share / back return to it,
  // without triggering a server round-trip.
  const handleTabChange = (value: unknown) => {
    const next = String(value)
    setTab(next)
    const url = new URL(window.location.href)
    if (next === 'overview') url.searchParams.delete('tab')
    else url.searchParams.set('tab', next)
    window.history.replaceState(window.history.state, '', url)
  }

  const updateSituation = useCallback(async (updates: Partial<Situation>) => {
    setSituation(prev => ({ ...prev, ...updates }))
    try {
      const res = await fetch(`/api/situations/${situation.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      })
      if (!res.ok) throw new Error()
      const updated = await res.json()
      setSituation(updated)
      return true
    } catch {
      toast.error('Failed to save')
      return false
    }
  }, [situation.id])

  const updateSituationAsync = useCallback(async (updates: Partial<Situation>) => {
    await updateSituation(updates)
  }, [updateSituation])

  // Commit the slider value once the user lets go (mouse, touch, or keyboard).
  const committedInvest = useRef(initialSituation.emotional_invest)
  const commitInvestment = (value: number) => {
    if (value === committedInvest.current) return
    committedInvest.current = value
    void updateSituation({ emotional_invest: value })
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      const res = await fetch(`/api/situations/${situation.id}`, {
        method: 'DELETE',
        headers: { 'x-breakupos-confirm-delete': 'situation' },
      })
      if (!res.ok) throw new Error()
      toast.success('Situation deleted')
      setConfirmDeleteOpen(false)
      router.push('/dashboard')
      router.refresh()
    } catch {
      toast.error('Failed to delete')
      setDeleting(false)
    }
  }

  const daysKnown = situation.first_contact
    ? differenceInDays(new Date(), parseISO(situation.first_contact))
    : null

  const vibeColor = VIBE_COLORS[situation.vibe as Vibe]

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-6 mb-8">
        <div className="flex items-start gap-4 flex-1">
          <div className="text-6xl">{situation.avatar_emoji}</div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap mb-2">
              <h1 className="text-3xl font-bold text-foreground sensitive-name">{situation.name}</h1>
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: vibeColor }}
                title={`Vibe: ${situation.vibe}`}
              />
            </div>
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <StageBadge stage={situation.stage as Stage} size="md" />
              <span className="text-sm text-muted-foreground capitalize">{situation.contact_method}</span>
            </div>
            <div className="flex gap-6 text-sm text-subtle">
              {situation.first_contact && (
                <div>
                  <span className="text-muted-foreground">Since</span>{' '}
                  {format(parseISO(situation.first_contact), 'MMM d, yyyy')}
                </div>
              )}
              {daysKnown !== null && (
                <div><span className="text-muted-foreground">Known</span> {daysKnown}d</div>
              )}
              <div><span className="text-muted-foreground">Interactions</span> {interactions.length}</div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div>
            <HeartMeter value={situation.emotional_invest} size="md" />
            <p className="text-xs text-muted-foreground mt-1 text-center">Investment</p>
          </div>
          <CompatibilityRing score={situation.compatibility} size={90} />
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={tab} onValueChange={handleTabChange}>
        <TabsList className="bg-card border border-border mb-6 max-w-full overflow-x-auto justify-start">
          <TabsTrigger value="overview" className="data-active:bg-muted">Overview</TabsTrigger>
          <TabsTrigger value="interactions" className="data-active:bg-muted">Timeline</TabsTrigger>
          <TabsTrigger value="recovery" className="data-active:bg-muted">Recovery</TabsTrigger>
          <TabsTrigger value="advisor" className="data-active:bg-muted">AI Advisor</TabsTrigger>
          <TabsTrigger value="settings" className="data-active:bg-muted">Settings</TabsTrigger>
        </TabsList>

        {/* Overview tab */}
        <TabsContent value="overview" className="space-y-6">
          {/* Stage selector */}
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="text-sm font-semibold text-foreground mb-3">Pipeline Stage</h3>
            <Select
              items={STAGE_SELECT_ITEMS}
              value={situation.stage}
              onValueChange={v => updateSituation({ stage: v as Stage })}
            >
              <SelectTrigger className="bg-muted border-input text-foreground w-full sm:w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-card border-input">
                {STAGES.map(s => (
                  <SelectItem key={s.id} value={s.id} className="text-foreground">
                    {s.emoji} {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Vibe + Investment */}
          <div className="bg-card border border-border rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground mb-3">Vibe</h3>
              <VibeSelector
                value={situation.vibe as Vibe}
                onChange={vibe => updateSituation({ vibe })}
              />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground mb-2">
                Emotional Investment: {situation.emotional_invest}/10
              </h3>
              <input
                type="range"
                min={1}
                max={10}
                value={situation.emotional_invest}
                onChange={e => {
                  const v = parseInt(e.target.value)
                  setSituation(prev => ({ ...prev, emotional_invest: v }))
                }}
                onPointerUp={e => commitInvestment(parseInt(e.currentTarget.value))}
                onKeyUp={e => commitInvestment(parseInt(e.currentTarget.value))}
                onBlur={e => commitInvestment(parseInt(e.currentTarget.value))}
                aria-label="Emotional investment"
                className="w-full accent-pink-500 cursor-pointer"
              />
            </div>
          </div>

          {/* Flags */}
          <div className="bg-card border border-border rounded-xl p-5">
            <FlagManager
              redFlags={situation.red_flags ?? []}
              greenFlags={situation.green_flags ?? []}
              onUpdate={(red, green) => updateSituation({ red_flags: red, green_flags: green })}
            />
          </div>

          <CompatibilityBreakdown situation={situation} interactions={interactions} />

          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Relationship Report</h3>
                <p className="mt-1 text-sm text-subtle">
                  No report is shown here yet. Generate a Pro report to open a private printable summary in a new tab.
                </p>
              </div>
              <GenerateReportButton situationId={situation.id} isPro={profile.plan === 'pro'} />
            </div>
          </div>

          {/* Notes */}
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-foreground">Private Notes</h3>
              <SaveIndicator status={notesStatus} />
            </div>
            <Textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Your private thoughts. No one else sees this. Saves automatically."
              className="bg-muted border-input text-foreground text-sm resize-y min-h-[120px]"
              rows={5}
            />
          </div>
        </TabsContent>

        {/* Interactions tab */}
        <TabsContent value="interactions">
          <div className="bg-card border border-border rounded-xl p-5 mb-5">
            <InteractionLog
              situationId={situation.id}
              interactions={interactions}
              onUpdate={setInteractions}
            />
          </div>
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="font-semibold text-foreground mb-4">Calendar Timeline</h3>
            <SituationTimeline situation={situation} interactions={interactions} advice={advice} />
          </div>
        </TabsContent>

        <TabsContent value="recovery">
          <NoContactPanel
            situation={situation}
            interactions={interactions}
            onSituationUpdate={updateSituationAsync}
            onInteractionAdded={interaction => setInteractions(prev => [interaction, ...prev])}
            onSituationReplaced={setSituation}
          />
        </TabsContent>

        {/* Advisor tab */}
        <TabsContent value="advisor">
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="text-sm font-semibold text-foreground mb-4">AI Advisor</h3>
            <AdvisorChat
              situationId={situation.id}
              isPro={profile.plan === 'pro'}
              initialAdvice={advice}
            />
          </div>
        </TabsContent>

        {/* Settings tab */}
        <TabsContent value="settings">
          <div className="bg-card border border-border rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-foreground">Danger Zone</h3>
            <p className="text-sm text-subtle">Actions here cannot be undone.</p>
            <div className="bg-background border border-border rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <h4 className="text-sm font-semibold text-foreground">Private Vault</h4>
                <SaveIndicator status={vaultStatus} />
              </div>
              <p className="text-xs text-muted-foreground">
                Encrypted on our servers (AES-256-GCM) before it&apos;s stored, kept out of the pipeline and analytics views, and never sent to AI features. It isn&apos;t end-to-end encrypted: the BreakupOS server decrypts it to show it to you.
              </p>
              {vaultInfo.unavailable ? (
                <p role="alert" className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-800 dark:text-red-200">
                  This vault can&apos;t be decrypted right now, so editing is locked to protect what&apos;s stored. Please contact support; nothing has been lost.
                </p>
              ) : !vaultInfo.configured ? (
                <p role="alert" className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-100">
                  The private vault isn&apos;t available yet: encryption hasn&apos;t been configured on this server.
                </p>
              ) : null}
              <Textarea
                value={vault}
                onChange={e => setVault(e.target.value)}
                disabled={vaultLocked}
                maxLength={8000}
                placeholder="Receipts, boundaries, reminders, or anything you need tucked away."
                className="bg-card border-input text-foreground text-sm min-h-[120px] disabled:opacity-50"
              />
            </div>
            <div className="flex gap-3 flex-wrap">
              <Button
                variant="outline"
                className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10"
                disabled={situation.stage === 'no_contact'}
                onClick={async () => {
                  const ok = await updateSituation({
                    is_breakup_mode: true,
                    stage: 'no_contact',
                    no_contact_started: situation.no_contact_started ?? new Date().toISOString().split('T')[0],
                  })
                  if (ok) {
                    toast.success('No contact started. Your streak is in the Recovery tab.', {
                      action: { label: 'Open', onClick: () => handleTabChange('recovery') },
                    })
                  }
                }}
              >
                Switch to No Contact
              </Button>
              <Button
                variant="outline"
                className="border-amber-500/40 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
                disabled={situation.stage === 'archived'}
                onClick={async () => {
                  const previous = { stage: situation.stage, is_archived: situation.is_archived }
                  const ok = await updateSituation({ stage: 'archived', is_archived: true })
                  if (ok) {
                    toast.success(`${situation.name} archived`, {
                      action: { label: 'Undo', onClick: () => void updateSituation(previous) },
                    })
                  }
                }}
              >
                Archive
              </Button>
              <Button
                variant="outline"
                className="border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                onClick={() => { setDeleteConfirmText(''); setConfirmDeleteOpen(true) }}
                disabled={deleting}
              >
                Delete Permanently
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={confirmDeleteOpen} onOpenChange={open => { if (!deleting) setConfirmDeleteOpen(open) }}>
        <DialogContent className="bg-background border-border text-foreground sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">Delete {situation.name}?</DialogTitle>
            <DialogDescription className="text-subtle">
              This permanently removes the situation, its {interactions.length} interaction{interactions.length === 1 ? '' : 's'}, notes, and advice history. If you just want it out of sight, archive it instead.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={e => {
              e.preventDefault()
              if (deleteConfirmText.trim().toLowerCase() === 'delete') void handleDelete()
            }}
            className="space-y-4"
          >
            <div>
              <label htmlFor="confirm-delete" className="mb-1 block text-xs text-subtle">
                Type <span className="font-mono text-foreground">delete</span> to confirm
              </label>
              <Input
                id="confirm-delete"
                autoFocus
                autoComplete="off"
                value={deleteConfirmText}
                onChange={e => setDeleteConfirmText(e.target.value)}
                className="bg-card border-input text-foreground"
              />
            </div>
            <DialogFooter className="border-border bg-transparent">
              <Button type="button" variant="ghost" className="text-subtle" onClick={() => setConfirmDeleteOpen(false)} disabled={deleting}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={deleting || deleteConfirmText.trim().toLowerCase() !== 'delete'}
                className="bg-red-600 text-white hover:bg-red-700"
              >
                {deleting ? 'Deleting...' : 'Delete permanently'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
