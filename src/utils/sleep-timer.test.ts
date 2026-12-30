import { describe, expect, it } from 'vitest'
import { SLEEP_FADE_SECONDS, parseLastSleepMinutes, sleepFadeFactor } from '@/utils/sleep-timer'

describe('sleep timer helpers', () => {
  it('fades linearly over the last 30 seconds', () => {
    expect(SLEEP_FADE_SECONDS).toBe(30)
    expect(sleepFadeFactor(30)).toBe(1)
    expect(sleepFadeFactor(15)).toBe(0.5)
    expect(sleepFadeFactor(0)).toBe(0)
    expect(sleepFadeFactor(-5)).toBe(0)
  })

  it('keeps full volume before the fade window', () => {
    expect(sleepFadeFactor(120)).toBe(1)
    expect(sleepFadeFactor(Number.NaN)).toBe(1)
  })

  it('accepts only integer durations between 5 and 120 minutes', () => {
    expect(parseLastSleepMinutes('20')).toBe(20)
    expect(parseLastSleepMinutes('120')).toBe(120)
    expect(parseLastSleepMinutes('4')).toBeNull()
    expect(parseLastSleepMinutes('121')).toBeNull()
    expect(parseLastSleepMinutes('12.5')).toBeNull()
    expect(parseLastSleepMinutes(null)).toBeNull()
  })
})
