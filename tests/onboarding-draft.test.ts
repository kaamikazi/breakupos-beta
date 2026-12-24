import { describe, expect, it } from 'vitest'
import { parseDraft } from '@/lib/onboarding-draft'

const draft = {
  step: 3, displayName: 'Sam', age: '29', bio: 'Hi', city: 'Leeds',
  gender: 'female', interestedIn: 'male', relationshipGoal: 'figuring_out', interests: 'coffee',
}

describe('parseDraft', () => {
  it('restores a saved draft and keeps the step in range', () => {
    expect(parseDraft(JSON.stringify(draft), 5)).toEqual(draft)
    expect(parseDraft(JSON.stringify({ ...draft, step: 99 }), 5)?.step).toBe(5)
    expect(parseDraft(JSON.stringify({ ...draft, step: 'x' }), 5)?.step).toBe(1)
  })

  it('ignores anything damaged', () => {
    for (const raw of [null, '', '{', 'null', '[]', '{"step":2}', JSON.stringify({ ...draft, age: 29 })]) {
      expect(parseDraft(raw, 5)).toBeNull()
    }
  })
})
