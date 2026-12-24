import { describe, expect, it } from 'vitest'
import { CONTACT_METHOD_VALUES, INTERACTION_TYPE_VALUES, STAGE_VALUES, VIBE_VALUES } from '@/lib/domain'
import { QUICK_LOG_OPTIONS } from '@/lib/interaction-meta'
import { buildSampleSituation, isSampleSituation } from '@/lib/sample-situation'

describe('sample situation', () => {
  const { situation, interactions } = buildSampleSituation('user-1', new Date('2026-03-02T10:00:00Z'))

  it('uses only values the database accepts', () => {
    expect(STAGE_VALUES).toContain(situation.stage)
    expect(VIBE_VALUES).toContain(situation.vibe)
    expect(CONTACT_METHOD_VALUES).toContain(situation.contact_method)
    for (const item of interactions) expect(INTERACTION_TYPE_VALUES).toContain(item.type)
    expect(situation.compatibility).toBeGreaterThanOrEqual(0)
    expect(situation.compatibility).toBeLessThanOrEqual(100)
  })

  it('belongs to the user, is in the past and is recognisable', () => {
    expect(interactions.every(item => item.user_id === 'user-1' && item.date <= '2026-03-02')).toBe(true)
    expect(interactions[0].date).toBe('2026-02-03')
    expect(isSampleSituation(situation)).toBe(true)
    expect(isSampleSituation({ name: 'Alex' })).toBe(false)
  })
})

describe('quick log', () => {
  it('leaves relapses to the Recovery tab', () => {
    const types = QUICK_LOG_OPTIONS.map(option => option.type)
    expect(types).not.toContain('relapse')
    expect(types).not.toContain('stage_change')
    expect(new Set(types).size).toBe(types.length)
  })
})
