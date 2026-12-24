import type { createServiceClient } from '@/lib/supabase-server'
import type { Database } from '@/types/database'
import { getBestStreak, getStreakDays } from '@/lib/recovery'

type ServiceClient = ReturnType<typeof createServiceClient>
type SituationUpdate = Database['public']['Tables']['situations']['Update']

interface StreakState {
  no_contact_started?: string | null
  best_no_contact_streak?: number | null
}

/** The best streak to keep when a no-contact start date is about to be replaced. */
export function bestStreakBeforeRestart(current: StreakState, now: Date = new Date()): number {
  return getBestStreak(current.best_no_contact_streak, getStreakDays(current.no_contact_started, now))
}

/** PostgREST: the column isn't in the schema, i.e. supabase/schema.sql hasn't been rerun yet. */
export function isMissingColumnError(error: { code?: string } | null): boolean {
  return error?.code === 'PGRST204' || error?.code === '42703'
}

/** The table doesn't exist yet, for the same reason. */
export function isMissingTableError(error: { code?: string } | null): boolean {
  return error?.code === 'PGRST205' || error?.code === '42P01'
}

/**
 * Updates a situation, saving its best streak too. On a database without the
 * best_no_contact_streak column the rest of the update still goes through.
 */
export async function updateSituationKeepingBest(
  client: ServiceClient,
  ids: { situationId: string; userId: string },
  updates: SituationUpdate,
  bestStreak: number
) {
  const run = (values: SituationUpdate) => client
    .from('situations')
    .update(values)
    .eq('id', ids.situationId)
    .eq('user_id', ids.userId)
    .select()
    .single()

  const result = await run({ ...updates, best_no_contact_streak: bestStreak })
  if (!isMissingColumnError(result.error)) return { ...result, bestSaved: !result.error }
  return { ...(await run(updates)), bestSaved: false }
}
