import type { Database } from '@/types/database'
import { calculateCompatibility } from '@/lib/compatibility'

type Tables = Database['public']['Tables']

// The board recognises the sample by this name to offer removing it, so there is no extra
// column to migrate. Renaming it makes it an ordinary situation.
export const SAMPLE_NAME = 'Alex (sample)'

export function isSampleSituation(situation: { name: string }): boolean {
  return situation.name === SAMPLE_NAME
}

export function buildSampleSituation(userId: string, now: Date = new Date()) {
  const daysAgo = (days: number) => {
    const date = new Date(now)
    date.setUTCDate(date.getUTCDate() - days)
    return date.toISOString().split('T')[0]
  }

  const interactions = [
    { type: 'message', sentiment: 'positive', date: daysAgo(27), note: 'Matched, then talked about music for two hours.' },
    { type: 'call', sentiment: 'positive', date: daysAgo(23), note: 'First call. Easy to talk to.' },
    { type: 'date', sentiment: 'positive', date: daysAgo(19), note: 'Coffee that turned into dinner.' },
    { type: 'left_on_read', sentiment: 'negative', date: daysAgo(14), note: 'No reply for three days.' },
    { type: 'breadcrumb', sentiment: 'negative', date: daysAgo(11), note: '"We should hang out soon" with no plan.' },
    { type: 'conflict', sentiment: 'negative', date: daysAgo(8), note: 'Cancelled an hour before. Said it bothered me.' },
    { type: 'repair', sentiment: 'positive', date: daysAgo(6), note: 'Apologised and suggested a real day.' },
    { type: 'date', sentiment: 'positive', date: daysAgo(2), note: 'Showed up on time. Good evening.' },
  ] as const

  const base = {
    user_id: userId,
    name: SAMPLE_NAME,
    avatar_emoji: '🎧',
    stage: 'talking',
    emotional_invest: 6,
    first_contact: daysAgo(27),
    last_interaction: daysAgo(2),
    vibe: 'warm',
    red_flags: ['Cancels last minute', 'Vague about plans'],
    green_flags: ['Apologises and follows through', 'Asks real questions'],
    contact_method: 'hinge',
    notes: 'This is a made-up example so you can look around. Change anything you like, or remove it from the Pipeline page when you are done.',
  }

  return {
    situation: {
      ...base,
      compatibility: calculateCompatibility(base, [...interactions]),
    } satisfies Tables['situations']['Insert'],
    interactions: interactions.map(item => ({ ...item, user_id: userId })),
  }
}
