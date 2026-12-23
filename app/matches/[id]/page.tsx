import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { after } from 'next/server'
import { Shield } from 'lucide-react'
import { createServiceClient, getCurrentUser } from '@/lib/supabase-server'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { MatchChatClient } from '@/components/Dating/MatchChatClient'
import { DATING_LABELS } from '@/lib/dating'
import { hasBlockBetween } from '@/lib/dating-chat'
import { isProUser } from '@/lib/premium'
import type { DatingMessage, DatingProfileWithPhotos, UserBlock } from '@/types'

interface MatchChatPageProps {
  params: Promise<{ id: string }>
}

export default async function MatchChatPage({ params }: MatchChatPageProps) {
  const { id } = await params
  const user = await getCurrentUser()

  if (!user) redirect('/auth')

  const serviceClient = createServiceClient()
  const { data: match } = await serviceClient
    .from('matches')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (!match || (match.user_one_id !== user.id && match.user_two_id !== user.id)) notFound()

  const otherUserId = match.user_one_id === user.id ? match.user_two_id : match.user_one_id
  const [{ data: profile }, { data: photos }, { data: messages }, { data: blocks }, isPro] = await Promise.all([
    serviceClient.from('dating_profiles').select('*').eq('user_id', otherUserId).maybeSingle(),
    serviceClient.from('profile_photos').select('*').eq('user_id', otherUserId).order('position'),
    serviceClient.from('dating_messages').select('*').eq('match_id', id).order('created_at', { ascending: true }).limit(50),
    serviceClient
      .from('user_blocks')
      .select('*')
      .or(`and(blocker_user_id.eq.${user.id},blocked_user_id.eq.${otherUserId}),and(blocker_user_id.eq.${otherUserId},blocked_user_id.eq.${user.id})`),
    isProUser(user.id),
  ])

  if (!profile) notFound()

  // Marking messages read doesn't change what this page shows (they were fetched
  // above), so run it after the response instead of making the reader wait for it.
  const readerId = user.id
  after(async () => {
    await serviceClient
      .from('dating_messages')
      .update({ read_at: new Date().toISOString() })
      .eq('match_id', id)
      .neq('sender_id', readerId)
      .is('read_at', null)
      .is('deleted_at', null)
  })

  const otherProfile = { ...profile, photos: (photos ?? []).map(photo => ({ ...photo, storage_path: null })) } as DatingProfileWithPhotos
  const primaryPhoto = otherProfile.photos[0]?.photo_url
  const typedBlocks = (blocks ?? []) as UserBlock[]
  const blocked = hasBlockBetween(typedBlocks, user.id, otherUserId)
  const blockedByCurrentUser = typedBlocks.some(block => block.blocker_user_id === user.id && block.blocked_user_id === otherUserId)

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6">
        <Link href="/matches" className="text-sm text-subtle hover:text-foreground">Back to matches</Link>
        <h1 className="mt-3 text-3xl font-bold text-foreground sm:text-4xl">Chat with {otherProfile.display_name}</h1>
        <p className="mt-2 text-sm text-subtle">Realtime match chat with safety controls and optional AI reply help.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <aside className="grid content-start gap-4">
          <Card className="border-border bg-card">
            <div className="aspect-[4/5] bg-muted">
              {primaryPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={primaryPhoto} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground">No photo</div>
              )}
            </div>
            <CardContent className="space-y-3 p-4">
              <div>
                <h2 className="text-2xl font-semibold text-foreground">{otherProfile.display_name}, {otherProfile.age}</h2>
                <p className="text-sm text-subtle">{otherProfile.city || 'City not shared'}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">{DATING_LABELS.relationshipGoal[otherProfile.relationship_goal]}</Badge>
                {otherProfile.interests.slice(0, 5).map(interest => <Badge key={interest} variant="secondary">{interest}</Badge>)}
              </div>
            </CardContent>
          </Card>

          <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm leading-relaxed text-amber-800 dark:text-amber-100">
            <Shield className="mt-0.5 size-4 shrink-0" />
            Keep personal addresses, financial details, workplace routines, and crisis-sensitive content out of early dating chats. Use block/report if anything feels unsafe.
          </div>
        </aside>

        <MatchChatClient
          matchId={id}
          currentUserId={user.id}
          otherProfile={otherProfile}
          initialMessages={(messages ?? []) as DatingMessage[]}
          isBlocked={blocked}
          blockedByCurrentUser={blockedByCurrentUser}
          isPro={isPro}
        />
      </div>
    </div>
  )
}
