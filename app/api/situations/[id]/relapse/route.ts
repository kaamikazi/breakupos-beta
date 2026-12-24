import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase-server'
import { calculateCompatibility } from '@/lib/compatibility'
import { FIELD_LIMITS } from '@/lib/domain'
import { jsonError, parseJson } from '@/lib/api'
import { omitVault } from '@/lib/vault'
import { getCustomMilestones } from '@/lib/recovery'
import { bestStreakBeforeRestart, updateSituationKeepingBest } from '@/lib/situation-updates'

const relapseSchema = z.object({
  note: z.string().trim().max(FIELD_LIMITS.note).optional().default(''),
  // The user decides whether contact restarts the count.
  restart_streak: z.boolean(),
})

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return jsonError('Unauthorized', 401)

  const parsed = await parseJson(req, relapseSchema)
  if (parsed.error) return parsed.error

  const serviceClient = createServiceClient()
  const { data: current } = await serviceClient
    .from('situations')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!current) return jsonError('Not found', 404)

  const today = new Date().toISOString().split('T')[0]
  const { data: interaction, error: interactionError } = await serviceClient
    .from('interactions')
    .insert({
      situation_id: id,
      user_id: user.id,
      type: 'relapse',
      sentiment: 'negative',
      note: parsed.data.note || 'Contact relapse logged',
      date: today,
    })
    .select()
    .single()

  if (interactionError) return jsonError(interactionError.message, 500)

  const { data: interactions } = await serviceClient
    .from('interactions')
    .select('type, date, sentiment')
    .eq('situation_id', id)
    .eq('user_id', user.id)

  const restart = parsed.data.restart_streak && Boolean(current.no_contact_started)
  const { data: situation, error } = await updateSituationKeepingBest(
    serviceClient,
    { situationId: id, userId: user.id },
    {
      last_interaction: today,
      compatibility: calculateCompatibility(current, interactions ?? []),
      ...(restart
        ? {
            no_contact_started: today,
            // Day-count milestones belong to a streak; the new one earns them again.
            // Milestones the user wrote themselves stay.
            recovery_milestones: getCustomMilestones(current.recovery_milestones ?? []),
          }
        : {}),
    },
    bestStreakBeforeRestart(current)
  )

  if (error || !situation) return jsonError(error?.message ?? 'Could not update the streak', 500)

  return NextResponse.json({ interaction, situation: omitVault(situation) }, { status: 201 })
}
