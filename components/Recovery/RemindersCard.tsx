'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { canInstall, promptInstall, subscribeInstall } from '@/lib/install-prompt'
import {
  disableReminders,
  enableReminders,
  getReminderStatus,
  setDiscreet,
  type ReminderStatus,
} from '@/lib/push-client'

const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong')

/** `publicKey` is null when the server has no push keys; only the install button shows then. */
export function RemindersCard({ publicKey }: { publicKey: string | null }) {
  const [status, setStatus] = useState<ReminderStatus | null>(null)
  const [discreet, setDiscreetChoice] = useState(true)
  const [busy, setBusy] = useState(false)
  const installable = useSyncExternalStore(subscribeInstall, canInstall, () => false)

  useEffect(() => {
    if (!publicKey) return
    let active = true
    getReminderStatus()
      .catch((): ReminderStatus => ({ state: 'off' }))
      .then(next => {
        if (!active) return
        setStatus(next)
        if (next.state === 'on') setDiscreetChoice(next.discreet)
      })
    return () => { active = false }
  }, [publicKey])

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    try {
      await action()
    } catch (error) {
      toast.error(errorText(error))
    } finally {
      setBusy(false)
    }
  }

  const turnOn = () => run(async () => {
    setStatus(await enableReminders(publicKey!, discreet))
  })

  const turnOff = () => run(async () => {
    await disableReminders()
    setStatus({ state: 'off' })
    toast.success('Reminders are off on this device')
  })

  const changeDiscreet = (value: boolean) => {
    setDiscreetChoice(value)
    if (status?.state !== 'on') return
    void run(async () => {
      try {
        await setDiscreet(value)
      } catch (error) {
        setDiscreetChoice(!value)
        throw error
      }
    })
  }

  const showReminders = publicKey !== null && status !== null && status.state !== 'unsupported'
  if (!showReminders && !installable) return null

  return (
    <section className="mt-6 space-y-5 rounded-xl border border-border bg-card p-5">
      {showReminders && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Milestone reminders</h2>
              <p className="mt-1 max-w-xl text-sm text-subtle">
                A short note on the days that count: 1, 3, 7, 14, 30, 60 and 90. Nothing in between.
              </p>
            </div>
            {status.state === 'on' && (
              <Button variant="outline" onClick={turnOff} disabled={busy} className="shrink-0 border-input text-soft">
                Turn off
              </Button>
            )}
            {status.state === 'off' && (
              <Button onClick={turnOn} disabled={busy} className="shrink-0 bg-pink-500 text-white hover:bg-pink-600">
                {busy ? 'Turning on...' : 'Turn on reminders'}
              </Button>
            )}
          </div>

          {status.state === 'needs-install' && (
            <p className="text-sm text-soft">
              On iPhone and iPad, add BreakupOS to your home screen first: tap Share, then Add to Home Screen. Open it from there and come back to this page.
            </p>
          )}
          {status.state === 'blocked' && (
            <p className="text-sm text-soft">
              Notifications are blocked for this site. Allow them in your browser settings, then reload this page.
            </p>
          )}
          {(status.state === 'on' || status.state === 'off') && (
            <>
              <label className="flex items-start gap-3 rounded-lg border border-border bg-background p-3 text-sm">
                <input
                  type="checkbox"
                  checked={discreet}
                  disabled={busy}
                  onChange={event => changeDiscreet(event.target.checked)}
                  className="mt-0.5 size-4 accent-pink-500"
                />
                <span>
                  <span className="block text-foreground">Keep the text discreet</span>
                  <span className="block text-subtle">
                    {discreet ? 'Reads: “A small win today”.' : 'Reads: “Day 7, well done. 7 days of no contact.”'}
                  </span>
                </span>
              </label>
              <p className="text-xs text-muted-foreground">
                Names are never included. Your phone may still show that it comes from BreakupOS. Signing out turns reminders off on this device.
              </p>
            </>
          )}
        </div>
      )}

      {installable && (
        <div className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${showReminders ? 'border-t border-border pt-5' : ''}`}>
          <div>
            <h2 className="text-sm font-semibold text-foreground">Install the app</h2>
            <p className="mt-1 text-sm text-subtle">Opens full screen from your home screen, like any other app.</p>
          </div>
          <Button variant="outline" onClick={() => void promptInstall()} className="shrink-0 border-input text-soft">Install</Button>
        </div>
      )}
    </section>
  )
}
