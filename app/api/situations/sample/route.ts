import { NextResponse } from 'next/server'
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase-server'
import { ensureProfileForUser } from '@/lib/quota'
import { jsonError } from '@/lib/api'
import { buildSampleSituation } from '@/lib/sample-situation'

// Adds one made-up situation with a month of history, for people whose board is still empty.
export async function POST() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return jsonError('Unauthorized', 401)

  await ensureProfileForUser(user)

  const serviceClient = createServiceClient()
  const { count, error: countError } = await serviceClient
    .from('situations')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)

  if (countError) return jsonError(countError.message, 500)
  if (count) return jsonError('The sample is only for an empty board.', 409)

  const sample = buildSampleSituation(user.id)
  const { data: situation, error } = await serviceClient
    .from('situations')
    .insert(sample.situation)
    .select('id')
    .single()

  if (error) return jsonError(error.message, 500)

  const { error: interactionsError } = await serviceClient
    .from('interactions')
    .insert(sample.interactions.map(item => ({ ...item, situation_id: situation.id })))

  if (interactionsError) {
    // A sample without history explains nothing, so don't leave half of one behind.
    await serviceClient.from('situations').delete().eq('id', situation.id).eq('user_id', user.id)
    return jsonError(interactionsError.message, 500)
  }

  return NextResponse.json({ id: situation.id }, { status: 201 })
}
