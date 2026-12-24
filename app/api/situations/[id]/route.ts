import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase-server'
import { calculateCompatibility } from '@/lib/compatibility'
import { CONTACT_METHOD_VALUES, FIELD_LIMITS, STAGE_VALUES, VIBE_VALUES } from '@/lib/domain'
import { jsonError, parseJson } from '@/lib/api'
import { bestStreakBeforeRestart, updateSituationKeepingBest } from '@/lib/situation-updates'
import { VaultKeyMissingError, encryptVault, omitVault, readVault } from '@/lib/vault'

const updateSituationSchema = z.object({
  name: z.string().trim().min(1).max(FIELD_LIMITS.name).optional(),
  avatar_emoji: z.string().trim().max(16).optional(),
  stage: z.enum(STAGE_VALUES).optional(),
  emotional_invest: z.number().int().min(1).max(10).optional(),
  first_contact: z.string().nullable().optional(),
  last_interaction: z.string().nullable().optional(),
  vibe: z.enum(VIBE_VALUES).optional(),
  red_flags: z.array(z.string().trim().min(1).max(FIELD_LIMITS.flag)).max(100).optional(),
  green_flags: z.array(z.string().trim().min(1).max(FIELD_LIMITS.flag)).max(100).optional(),
  notes: z.string().max(FIELD_LIMITS.privateNotes).optional(),
  contact_method: z.enum(CONTACT_METHOD_VALUES).optional(),
  is_archived: z.boolean().optional(),
  is_breakup_mode: z.boolean().optional(),
  no_contact_started: z.string().nullable().optional(),
  no_contact_reasons: z.array(z.string().trim().min(1).max(FIELD_LIMITS.reason)).max(50).optional(),
  recovery_milestones: z.array(z.string().trim().min(1).max(FIELD_LIMITS.milestone)).max(50).optional(),
  memory_summary: z.string().max(1000).nullable().optional(),
  private_vault: z.string().max(FIELD_LIMITS.privateVault).optional(),
})

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return jsonError('Unauthorized', 401)

  const { data, error } = await supabase
    .from('situations')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (error || !data) return jsonError('Not found', 404)
  const vault = readVault(data.private_vault, user.id)
  return NextResponse.json({
    ...data,
    private_vault: vault.value,
    ...(vault.unavailable ? { private_vault_unavailable: true } : {}),
  })
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return jsonError('Unauthorized', 401)

  const parsed = await parseJson(req, updateSituationSchema)
  if (parsed.error) return parsed.error

  // Encrypt the vault before it goes anywhere near the database.
  const updates = { ...parsed.data }
  if (updates.private_vault !== undefined) {
    try {
      updates.private_vault = encryptVault(updates.private_vault, user.id)
    } catch (error) {
      if (error instanceof VaultKeyMissingError) {
        return jsonError('Private vault encryption is not configured on this server.', 503)
      }
      throw error
    }
  }

  const serviceClient = createServiceClient()
  const { data: current } = await serviceClient
    .from('situations')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!current) return jsonError('Not found', 404)

  const { data: interactions } = await serviceClient
    .from('interactions')
    .select('type, date, sentiment')
    .eq('situation_id', id)
    .eq('user_id', user.id)

  const merged = { ...current, ...updates }
  const compatibility = calculateCompatibility(merged, interactions ?? [])

  const values = { ...updates, compatibility }
  const changesStreak = updates.no_contact_started !== undefined
    && updates.no_contact_started !== current.no_contact_started
  const { data, error } = changesStreak
    ? await updateSituationKeepingBest(
        serviceClient,
        { situationId: id, userId: user.id },
        values,
        bestStreakBeforeRestart(current)
      )
    : await serviceClient
        .from('situations')
        .update(values)
        .eq('id', id)
        .eq('user_id', user.id)
        .select()
        .single()

  if (error || !data) return jsonError(error?.message ?? 'Not found', error ? 500 : 404)

  if (parsed.data.stage && parsed.data.stage !== current.stage) {
    await serviceClient.from('interactions').insert({
      situation_id: id,
      user_id: user.id,
      type: 'stage_change',
      sentiment: parsed.data.stage === 'no_contact' || parsed.data.stage === 'red_flag_hold' ? 'neutral' : 'positive',
      note: `Moved from ${current.stage} to ${parsed.data.stage}`,
      date: new Date().toISOString().split('T')[0],
    })
  }

  return NextResponse.json(omitVault(data))
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return jsonError('Unauthorized', 401)
  if (req.headers.get('x-breakupos-confirm-delete') !== 'situation') {
    return jsonError('Missing delete confirmation header', 400)
  }

  const serviceClient = createServiceClient()
  const { error } = await serviceClient
    .from('situations')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) return jsonError(error.message, 500)
  return NextResponse.json({ success: true })
}
