import { describe, expect, it } from 'vitest'
import { nextQueueIndex } from '@/features/player/queue-utils'

describe('nextQueueIndex', () => {
  it('advances until the last chapter', () => {
    expect(nextQueueIndex(0, 4, 'off', false)).toBe(1)
    expect(nextQueueIndex(2, 4, 'off', false)).toBe(3)
  })

  it('stops instead of wrapping when repeat is off', () => {
    expect(nextQueueIndex(3, 4, 'off', false)).toBeNull()
    expect(nextQueueIndex(0, 1, 'off', false)).toBeNull()
  })

  it('wraps to the first chapter when repeating the queue', () => {
    expect(nextQueueIndex(3, 4, 'queue', false)).toBe(0)
  })

  it('keeps chapter repeat out of index selection', () => {
    expect(nextQueueIndex(1, 4, 'chapter', false)).toBe(2)
    expect(nextQueueIndex(3, 4, 'chapter', false)).toBeNull()
  })

  it('returns null for an empty queue', () => {
    expect(nextQueueIndex(0, 0, 'queue', false)).toBeNull()
  })

  it('picks a different index when shuffling', () => {
    const target = nextQueueIndex(1, 4, 'off', true)
    expect(target).not.toBe(1)
    expect(target).toBeGreaterThanOrEqual(0)
    expect(target).toBeLessThan(4)
  })
})
