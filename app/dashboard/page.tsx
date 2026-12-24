import { redirect } from 'next/navigation'
import { createServerSupabaseClient, getCurrentProfile, getCurrentUser } from '@/lib/supabase-server'
import { omitVault } from '@/lib/vault'
import { PipelineBoard } from '@/components/Pipeline/PipelineBoard'
import { DashboardHeader } from './DashboardHeader'
import { WeeklySummaryWidget } from '@/components/Dashboard/WeeklySummaryWidget'
import { OnboardingGuide } from '@/components/Dashboard/OnboardingGuide'
import { SampleBanner } from '@/components/Dashboard/SampleBanner'
import { isSampleSituation } from '@/lib/sample-situation'
import { ensureProfileForUser } from '@/lib/quota'
import type { Situation, Profile, WeeklySummary } from '@/types'

export default async function DashboardPage() {
  const supabase = await createServerSupabaseClient()
  const user = await getCurrentUser()

  if (!user) redirect('/auth')

  const [{ data: situations }, profile, { data: weeklySummary }] = await Promise.all([
    supabase.from('situations').select('*').eq('user_id', user.id).order('updated_at', { ascending: false }),
    getCurrentProfile(),
    supabase.from('weekly_summaries').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ])
  // Profiles are created by the on_auth_user_created trigger; only fall back to
  // creating one here (an extra service-role write) when it's actually missing.
  const prof = (profile ?? (await ensureProfileForUser(user)) ?? null) as unknown as Profile
  // The pipeline never shows the vault, so it doesn't leave the server.
  const sits = ((situations ?? []) as Situation[]).map(omitVault)

  const sample = sits.find(isSampleSituation)

  return (
    <div className="max-w-[1600px] mx-auto px-4 py-6">
      <DashboardHeader
        profile={prof}
        situationCount={(situations ?? []).length}
      />
      <WeeklySummaryWidget
        initialSummary={(weeklySummary ?? null) as WeeklySummary | null}
        isPro={prof?.plan === 'pro'}
      />
      {sits.length === 0 && <OnboardingGuide />}
      {sample && <SampleBanner situationId={sample.id} />}
      {/* The board keeps its own copy; start it again when situations are added or removed. */}
      <PipelineBoard key={sits.map(s => s.id).sort().join()} initialSituations={sits} />
    </div>
  )
}
