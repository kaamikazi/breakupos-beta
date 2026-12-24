import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { jsonError } from '@/lib/api'

// Just what the Do Not Text screen shows: who the user is staying away from, and why.
export async function GET() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return jsonError('Unauthorized', 401)

  const { data, error } = await supabase
    .from('situations')
    .select('id, name, avatar_emoji, no_contact_started, no_contact_reasons')
    .eq('user_id', user.id)
    .or('is_breakup_mode.eq.true,stage.eq.no_contact')
    .order('updated_at', { ascending: false })
    .limit(10)

  if (error) return jsonError(error.message, 500)
  return NextResponse.json(data ?? [], { headers: { 'Cache-Control': 'no-store' } })
}
