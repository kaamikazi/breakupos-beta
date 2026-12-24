import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase-server'
import { jsonError, parseJson, rateLimit } from '@/lib/api'
import { buildWelcome, isPushEndpoint } from '@/lib/push'
import { isPushConfigured } from '@/lib/push-config'
import { sendPush } from '@/lib/push-send'
import { isMissingTableError } from '@/lib/situation-updates'

const endpointSchema = z.string().max(2000).refine(isPushEndpoint, 'Unsupported push service')

const subscribeSchema = z.object({
  subscription: z.object({
    endpoint: endpointSchema,
    keys: z.object({
      p256dh: z.string().regex(/^[\w-]{80,100}=*$/),
      auth: z.string().regex(/^[\w-]{16,40}=*$/),
    }),
  }),
  discreet: z.boolean().default(true),
})

const updateSchema = z.object({ endpoint: endpointSchema, discreet: z.boolean().optional() })
const deleteSchema = z.object({ endpoint: endpointSchema })

const NOT_SET_UP = 'Reminders are not set up on this server yet.'

async function getUser() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export async function POST(req: NextRequest) {
  const user = await getUser()
  if (!user) return jsonError('Unauthorized', 401)
  if (!isPushConfigured()) return jsonError(NOT_SET_UP, 503)
  if (rateLimit(`push:${user.id}`, 10, 60 * 60 * 1000).limited) {
    return jsonError('Too many attempts. Try again later.', 429)
  }

  const parsed = await parseJson(req, subscribeSchema)
  if (parsed.error) return parsed.error

  const { subscription, discreet } = parsed.data
  const row = { endpoint: subscription.endpoint, ...subscription.keys }

  const service = createServiceClient()
  // A browser has one endpoint, so if someone else used it before, it now belongs to this user.
  const { error } = await service
    .from('push_subscriptions')
    .upsert({ ...row, user_id: user.id, discreet, last_sent_on: null }, { onConflict: 'endpoint' })

  if (isMissingTableError(error)) return jsonError(NOT_SET_UP, 503)
  if (error) return jsonError(error.message, 500)

  // Doubles as a preview and as proof that this device can be reached.
  if (await sendPush(row, buildWelcome(discreet)) !== 'sent') {
    await service.from('push_subscriptions').delete().eq('endpoint', row.endpoint).eq('user_id', user.id)
    return jsonError('Your browser’s push service did not accept the reminder. Try again later.', 502)
  }

  return NextResponse.json({ discreet }, { status: 201 })
}

/** Changes the wording, or without `discreet` just reports whether this device is on. */
export async function PATCH(req: NextRequest) {
  const user = await getUser()
  if (!user) return jsonError('Unauthorized', 401)

  const parsed = await parseJson(req, updateSchema)
  if (parsed.error) return parsed.error

  const { endpoint, discreet } = parsed.data
  const table = createServiceClient().from('push_subscriptions')
  const query = discreet === undefined
    ? table.select('discreet').eq('endpoint', endpoint).eq('user_id', user.id)
    : table.update({ discreet }).eq('endpoint', endpoint).eq('user_id', user.id).select('discreet')
  const { data, error } = await query.maybeSingle()

  if (error && !isMissingTableError(error)) return jsonError(error.message, 500)
  if (!data) return jsonError('Not found', 404)
  return NextResponse.json({ discreet: data.discreet })
}

export async function DELETE(req: NextRequest) {
  const user = await getUser()
  if (!user) return jsonError('Unauthorized', 401)

  const parsed = await parseJson(req, deleteSchema)
  if (parsed.error) return parsed.error

  const { error } = await createServiceClient()
    .from('push_subscriptions')
    .delete()
    .eq('endpoint', parsed.data.endpoint)
    .eq('user_id', user.id)

  if (error && !isMissingTableError(error)) return jsonError(error.message, 500)
  return NextResponse.json({ success: true })
}
