import { redirect } from 'next/navigation'
import { createServerSupabaseClient, getCurrentUser } from '@/lib/supabase-server'
import { DatingOnboardingClient } from '@/components/Dating/DatingOnboardingClient'

export default async function DatingOnboardingPage() {
  const supabase = await createServerSupabaseClient()
  const user = await getCurrentUser()

  if (!user) redirect('/auth')

  const [{ data: profile }, { count: photoCount }] = await Promise.all([
    supabase.from('dating_profiles').select('onboarding_completed').eq('user_id', user.id).maybeSingle(),
    supabase.from('profile_photos').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
  ])

  if (profile?.onboarding_completed) redirect('/dating/profile')

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mx-auto mb-6 max-w-3xl text-center">
        <p className="mb-2 text-sm font-medium uppercase tracking-wide text-pink-700 dark:text-pink-300">Dating onboarding</p>
        <h1 className="text-3xl font-bold text-foreground sm:text-4xl">Build a safer, clearer dating profile</h1>
        <p className="mt-3 text-sm leading-relaxed text-subtle">
          Five quick steps to set expectations, add a photo, and open discovery without oversharing.
        </p>
      </div>
      <DatingOnboardingClient userId={user.id} initialPhotoCount={photoCount ?? 0} />
    </div>
  )
}
