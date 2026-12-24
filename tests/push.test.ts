import { describe, expect, it } from 'vitest'
import { buildReminder, getMilestoneStartDates, isPushEndpoint, pickReminderDays } from '@/lib/push'

describe('isPushEndpoint', () => {
  it('accepts the push services browsers use', () => {
    for (const url of [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://web.push.apple.com/abc',
      'https://wns2-by3p.notify.windows.com/w/?token=abc',
    ]) expect(isPushEndpoint(url), url).toBe(true)
  })

  it('refuses anything that could point the server somewhere else', () => {
    for (const url of [
      'http://fcm.googleapis.com/x',
      'https://169.254.169.254/latest/meta-data',
      'https://localhost/x',
      'https://fcm.googleapis.com.evil.test/x',
      'https://evil.test/?x=fcm.googleapis.com',
      'https://evilpush.apple.com/x',
      'https://fcm.googleapis.com:8443/x',
      'https://user@fcm.googleapis.com/x',
      'nonsense',
    ]) expect(isPushEndpoint(url), url).toBe(false)
  })
})

describe('reminders', () => {
  const startDates = getMilestoneStartDates(new Date('2026-06-15T16:17:00Z'))

  it('only covers milestone days', () => {
    expect([...startDates.values()]).toEqual([1, 3, 7, 14, 30, 60, 90])
    expect(startDates.get('2026-06-08')).toBe(7)
    expect(startDates.has('2026-06-09')).toBe(false)
  })

  it('sends one per person, for the longest streak', () => {
    const days = pickReminderDays([
      { user_id: 'a', no_contact_started: '2026-06-12' },
      { user_id: 'a', no_contact_started: '2026-06-08' },
      { user_id: 'b', no_contact_started: '2026-06-10' },
      { user_id: 'c', no_contact_started: null },
    ], startDates)
    expect([...days]).toEqual([['a', 7]])
  })

  it('says nothing about breakups or streaks when discreet', () => {
    const { title, body } = buildReminder(7, true)
    expect(`${title} ${body}`).not.toMatch(/contact|breakup|streak|\d/i)
    expect(buildReminder(7, false).title).toBe('Day 7, well done')
  })
})
