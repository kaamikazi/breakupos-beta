import { describe, expect, it } from 'vitest'
import {
  getBestStreak,
  getCustomMilestones,
  getLatestMilestone,
  getNextMilestone,
  getStreakDays,
  getUnrecordedMilestones,
} from '@/lib/recovery'
import { bestStreakBeforeRestart, updateSituationKeepingBest } from '@/lib/situation-updates'
import { formatCountdown } from '@/lib/do-not-text'

const now = new Date('2026-06-15T12:00:00')

describe('no-contact streaks', () => {
  it('counts whole days and never goes negative', () => {
    expect(getStreakDays('2026-06-08', now)).toBe(7)
    expect(getStreakDays('2026-06-15', now)).toBe(0)
    expect(getStreakDays('2026-06-17', now)).toBe(0)
    expect(getStreakDays(null, now)).toBe(0)
    expect(getStreakDays('not a date', now)).toBe(0)
  })

  it('keeps the longer of the saved best and the current streak', () => {
    expect(getBestStreak(20, 3)).toBe(20)
    expect(getBestStreak(2, 3)).toBe(3)
    expect(getBestStreak(undefined, 3)).toBe(3)
    expect(bestStreakBeforeRestart({ no_contact_started: '2026-06-01', best_no_contact_streak: 5 }, now)).toBe(14)
    expect(bestStreakBeforeRestart({ no_contact_started: null, best_no_contact_streak: 5 }, now)).toBe(5)
  })
})

describe('milestones', () => {
  it('finds the last one reached and the next one', () => {
    expect(getLatestMilestone(0)).toBeNull()
    expect(getLatestMilestone(8)?.label).toBe('1 week')
    expect(getNextMilestone(7)?.label).toBe('2 weeks')
    expect(getNextMilestone(90)).toBeNull()
  })

  it('only reports milestones that were not recorded yet', () => {
    expect(getUnrecordedMilestones(7, ['24 hours', '3 days']).map(m => m.label)).toEqual(['1 week'])
    expect(getUnrecordedMilestones(7, ['24 hours', '3 days', '1 week'])).toEqual([])
    expect(getUnrecordedMilestones(0, [])).toEqual([])
  })

  it('separates milestones the user wrote', () => {
    expect(getCustomMilestones(['1 week', 'Deleted the playlist', '24 hours'])).toEqual(['Deleted the playlist'])
  })
})

describe('updateSituationKeepingBest', () => {
  function fakeClient(responses: { data: unknown; error: unknown }[]) {
    const written: Record<string, unknown>[] = []
    const chain = { eq: () => chain, select: () => chain, single: async () => responses.shift() }
    const client = { from: () => ({ update: (values: Record<string, unknown>) => { written.push(values); return chain } }) }
    return { client: client as never, written }
  }
  const ids = { situationId: 's', userId: 'u' }

  it('saves the best streak with the update', async () => {
    const { client, written } = fakeClient([{ data: { id: 's' }, error: null }])
    const result = await updateSituationKeepingBest(client, ids, { stage: 'no_contact' }, 9)
    expect(result.bestSaved).toBe(true)
    expect(written).toEqual([{ stage: 'no_contact', best_no_contact_streak: 9 }])
  })

  it('still saves the rest when the column has not been added', async () => {
    const { client, written } = fakeClient([
      { data: null, error: { code: 'PGRST204' } },
      { data: { id: 's' }, error: null },
    ])
    const result = await updateSituationKeepingBest(client, ids, { stage: 'no_contact' }, 9)
    expect(result).toMatchObject({ data: { id: 's' }, error: null, bestSaved: false })
    expect(written[1]).toEqual({ stage: 'no_contact' })
  })

  it('does not retry other errors', async () => {
    const { client, written } = fakeClient([{ data: null, error: { code: '23514' } }])
    expect((await updateSituationKeepingBest(client, ids, {}, 9)).error).toEqual({ code: '23514' })
    expect(written).toHaveLength(1)
  })
})

describe('formatCountdown', () => {
  it('shows minutes and seconds', () => {
    expect(formatCountdown(20 * 60 * 1000)).toBe('20:00')
    expect(formatCountdown(61_000)).toBe('1:01')
    expect(formatCountdown(400)).toBe('0:01')
    expect(formatCountdown(-5)).toBe('0:00')
  })
})
