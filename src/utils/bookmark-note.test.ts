import { describe, expect, it } from 'vitest'
import { BOOKMARK_NOTE_MAX, cleanBookmarkNote } from '@/utils/bookmark-note'

describe('cleanBookmarkNote', () => {
  it('trims surrounding whitespace', () => {
    expect(cleanBookmarkNote('  فكرة مهمة  ')).toBe('فكرة مهمة')
  })

  it('handles empty and missing notes', () => {
    expect(cleanBookmarkNote(undefined)).toBe('')
    expect(cleanBookmarkNote(null)).toBe('')
    expect(cleanBookmarkNote('   ')).toBe('')
  })

  it('caps long notes at the limit', () => {
    expect(cleanBookmarkNote('a'.repeat(BOOKMARK_NOTE_MAX + 20))).toHaveLength(BOOKMARK_NOTE_MAX)
  })
})
