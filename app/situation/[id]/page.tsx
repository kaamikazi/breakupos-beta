import { notFound, redirect } from 'next/navigation'
import { createServerSupabaseClient, getCurrentProfile, getCurrentUser } from '@/lib/supabase-server'
import { isVaultConfigured, readVault } from '@/lib/vault'
import { SituationDetailClient } from './SituationDetailClient'
import type { Situation, Interaction, AIAdvice, Profile } from '@/types'

export default async function SituationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ tab?: string | string[] }>
}) {
  const [{ id }, { tab }] = await Promise.all([params, searchParams])
  const supabase = await createServerSupabaseClient()
  const user = await getCurrentUser()

  if (!user) redirect('/auth')

  const [
    { data: situation },
    { data: interactions },
    { data: advice },
    { data: profile },
  ] = await Promise.all([
    supabase.from('situations').select('*').eq('id', id).eq('user_id', user.id).single(),
    supabase.from('interactions').select('*').eq('situation_id', id).eq('user_id', user.id).order('date', { ascending: false }),
    supabase.from('ai_advice').select('*').eq('situation_id', id).eq('user_id', user.id).order('created_at', { ascending: false }),
    getCurrentProfile().then(data => ({ data })),
  ])

  if (!situation) notFound()

  // Decrypt on the server; the browser only ever sees this user's plaintext.
  const vault = readVault(situation.private_vault, user.id)

  return (
    <SituationDetailClient
      situation={{ ...(situation as Situation), private_vault: vault.value }}
      vault={{ unavailable: vault.unavailable, configured: isVaultConfigured() }}
      interactions={(interactions ?? []) as Interaction[]}
      advice={(advice ?? []) as AIAdvice[]}
      profile={(profile ?? null) as unknown as Profile}
      initialTab={typeof tab === 'string' ? tab : undefined}
    />
  )
}
