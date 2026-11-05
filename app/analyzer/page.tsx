import { redirect } from 'next/navigation'
import { getCurrentProfile, getCurrentUser } from '@/lib/supabase-server'
import { MessageAnalyzer } from '@/components/Advisor/MessageAnalyzer'
import type { Profile } from '@/types'

export default async function AnalyzerPage() {
  const user = await getCurrentUser()

  if (!user) redirect('/auth')

  const profile = await getCurrentProfile()

  const prof = profile as Profile | null

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-foreground mb-2">Message Analyzer</h1>
      <p className="text-sm text-subtle mb-6">
        Paste a conversation and get signal, risk, and a sane next reply.
      </p>
      <MessageAnalyzer isPro={prof?.plan === 'pro'} />
    </div>
  )
}
