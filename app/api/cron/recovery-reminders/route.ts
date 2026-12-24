import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase-server'
import { logServerError, logServerInfo } from '@/lib/logging'
import { buildReminder, getMilestoneStartDates, pickReminderDays, toDateString } from '@/lib/push'
import { isPushConfigured } from '@/lib/push-config'
import { sendPush } from '@/lib/push-send'

// Called by Vercel Cron once a day (see vercel.json). Sends a push to people who opted in and
// whose no-contact streak reaches a milestone today. Requires CRON_SECRET: unlike the quota
// reset, an open version of this would let anyone set off notifications.

const PAGE = 200 // user ids go in the query URL, so keep pages small
const CONCURRENCY = 20

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret) return NextResponse.json({ error: 'CRON_SECRET is not set' }, { status: 503 })
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!isPushConfigured()) return NextResponse.json({ ok: true, skipped: 'push is not configured' })

  const supabase = createServiceClient()
  const now = new Date()
  const today = toDateString(now)
  const startDates = getMilestoneStartDates(now)
  const totals = { sent: 0, failed: 0, removed: 0 }

  // Page by id so that rows changed along the way don't shift later pages.
  let lastId: string | null = null
  for (;;) {
    let query = supabase
      .from('push_subscriptions')
      .select('*')
      .or(`last_sent_on.is.null,last_sent_on.lt.${today}`)
      .order('id')
      .limit(PAGE)
    if (lastId) query = query.gt('id', lastId)
    const { data: subscriptions, error } = await query
    if (error) {
      logServerError('Recovery reminders failed', { route: 'cron/recovery-reminders', code: error.code })
      return NextResponse.json({ error: error.message, ...totals }, { status: 500 })
    }
    if (subscriptions.length === 0) break
    lastId = subscriptions[subscriptions.length - 1].id

    const { data: situations, error: situationsError } = await supabase
      .from('situations')
      .select('user_id, no_contact_started')
      .in('user_id', [...new Set(subscriptions.map(item => item.user_id))])
      .in('no_contact_started', [...startDates.keys()])
      .eq('stage', 'no_contact')
    if (situationsError) {
      logServerError('Recovery reminders failed', { route: 'cron/recovery-reminders', code: situationsError.code })
      return NextResponse.json({ error: situationsError.message, ...totals }, { status: 500 })
    }

    const daysByUser = pickReminderDays(situations, startDates)
    const due = subscriptions.filter(item => daysByUser.has(item.user_id))

    for (let i = 0; i < due.length; i += CONCURRENCY) {
      await Promise.all(due.slice(i, i + CONCURRENCY).map(async item => {
        const result = await sendPush(item, buildReminder(daysByUser.get(item.user_id)!, item.discreet))
        if (result === 'sent') {
          totals.sent += 1
          await supabase.from('push_subscriptions').update({ last_sent_on: today }).eq('id', item.id)
        } else if (result === 'gone') {
          totals.removed += 1
          await supabase.from('push_subscriptions').delete().eq('id', item.id)
        } else {
          totals.failed += 1
        }
      }))
    }

    if (subscriptions.length < PAGE) break
  }

  logServerInfo('Recovery reminders complete', { route: 'cron/recovery-reminders' })
  return NextResponse.json({ ok: true, ...totals })
}
