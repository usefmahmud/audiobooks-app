import { describe, expect, it } from 'vitest'
import {
  filterAdminBooks,
  fileExtension,
  isAudioFile,
  moveArrayItem,
  moveItemById,
  moveItemByStep,
  nextChapterPosition,
  publishedAtFor,
  sortByPosition,
  titleFromFilename,
  topPlayedBooks,
  withSequentialPositions,
  errorMessage,
} from '@/features/admin/admin-utils'

describe('moveArrayItem / moveItemByStep / moveItemById', () => {
  const items = ['a', 'b', 'c', 'd']

  it('moves an item forwards and backwards', () => {
    expect(moveArrayItem(items, 0, 2)).toEqual(['b', 'c', 'a', 'd'])
    expect(moveArrayItem(items, 3, 1)).toEqual(['a', 'd', 'b', 'c'])
  })

  it('returns the same array when the move is a no-op or out of range', () => {
    expect(moveArrayItem(items, 1, 1)).toBe(items)
    expect(moveArrayItem(items, -1, 0)).toBe(items)
    expect(moveArrayItem(items, 0, 9)).toBe(items)
    expect(items).toEqual(['a', 'b', 'c', 'd'])
  })

  it('moves one step while respecting boundaries', () => {
    expect(moveItemByStep(items, 1, 1)).toEqual(['a', 'c', 'b', 'd'])
    expect(moveItemByStep(items, 1, -1)).toEqual(['b', 'a', 'c', 'd'])
    expect(moveItemByStep(items, 0, -1)).toBe(items)
    expect(moveItemByStep(items, 3, 1)).toBe(items)
  })

  it('moves by id and ignores unknown ids', () => {
    const rows = [
      { id: 'x', position: 1 },
      { id: 'y', position: 2 },
      { id: 'z', position: 3 },
    ]
    expect(moveItemById(rows, 'x', 'z').map((row) => row.id)).toEqual(['y', 'z', 'x'])
    expect(moveItemById(rows, 'x', 'x')).toBe(rows)
    expect(moveItemById(rows, 'nope', 'z')).toBe(rows)
  })
})

describe('chapter position helpers', () => {
  it('sorts by position without mutating the input', () => {
    const rows = [
      { id: 'b', position: 2 },
      { id: 'a', position: 1 },
    ]
    const sorted = sortByPosition(rows)
    expect(sorted.map((row) => row.id)).toEqual(['a', 'b'])
    expect(rows[0].id).toBe('b')
  })

  it('normalises positions to 1..n', () => {
    const rows = [
      { id: 'a', position: 1 },
      { id: 'b', position: 5 },
      { id: 'c', position: 9 },
    ]
    expect(withSequentialPositions(rows).map((row) => row.position)).toEqual([1, 2, 3])
    expect(withSequentialPositions(rows)[0]).toBe(rows[0])
  })

  it('computes the next position from the max, not the length', () => {
    expect(nextChapterPosition([])).toBe(1)
    expect(nextChapterPosition([{ position: 1 }])).toBe(2)
    expect(nextChapterPosition([{ position: 1 }, { position: 4 }])).toBe(5)
  })
})

describe('upload helpers', () => {
  it('turns filenames into chapter titles', () => {
    expect(titleFromFilename('01_الرحيل.mp3')).toBe('01 الرحيل')
    expect(titleFromFilename('chapter_two.mp3')).toBe('chapter two')
    expect(titleFromFilename('  spaced  name .wav')).toBe('spaced name')
    expect(titleFromFilename('.mp3')).toBe('فصل')
    expect(titleFromFilename('')).toBe('فصل')
  })

  it('extracts safe, lowercase extensions', () => {
    expect(fileExtension('Audio.MP3')).toBe('mp3')
    expect(fileExtension('archive.tar.gz')).toBe('gz')
    expect(fileExtension('no-extension')).toBe('bin')
    expect(fileExtension('weird.<script>')).toBe('bin')
    expect(fileExtension('trailing.')).toBe('bin')
    expect(fileExtension('/dir.with.dot/file')).toBe('bin')
    expect(fileExtension('file', 'mp3')).toBe('mp3')
  })

  it('recognises audio files by mime type or extension', () => {
    expect(isAudioFile({ name: 'a.mp3' })).toBe(true)
    expect(isAudioFile({ name: 'a.M4B' })).toBe(true)
    expect(isAudioFile({ name: 'voice-note', type: 'audio/ogg' })).toBe(true)
    expect(isAudioFile({ name: 'cover.jpg', type: 'image/jpeg' })).toBe(false)
    expect(isAudioFile({ name: 'notes.pdf' })).toBe(false)
    expect(isAudioFile({ name: 'no-ext' })).toBe(false)
  })
})

describe('publishedAtFor', () => {
  const now = '2026-11-16T10:00:00.000Z'

  it('returns null for drafts', () => {
    expect(publishedAtFor('draft', '2026-01-01T00:00:00.000Z', now)).toBeNull()
    expect(publishedAtFor('draft', null, now)).toBeNull()
  })

  it('keeps the previous date when publishing again', () => {
    expect(publishedAtFor('published', '2026-01-01T00:00:00.000Z', now)).toBe(
      '2026-01-01T00:00:00.000Z',
    )
  })

  it('uses now when there is no previous date', () => {
    expect(publishedAtFor('published', null, now)).toBe(now)
    expect(publishedAtFor('published', undefined, now)).toBe(now)
  })
})

describe('filterAdminBooks', () => {
  const books = [
    { title: 'طريق الملح', slug: 'tariq-al-milh', status: 'published' as const, authors: { name: 'نادية هارون' }, narrators: { name: 'كريم عادل' } },
    { title: 'The Long Road', slug: 'the-long-road', status: 'draft' as const, authors: null, narrators: null },
    { title: 'حكاية أخرى', slug: 'hikaya', status: 'draft' as const, authors: { name: 'أحمد' }, narrators: null },
  ]

  it('matches title, slug, author and narrator case-insensitively', () => {
    expect(filterAdminBooks(books, 'LONG', 'all').map((b) => b.slug)).toEqual(['the-long-road'])
    expect(filterAdminBooks(books, 'tariq', 'all').map((b) => b.slug)).toEqual(['tariq-al-milh'])
    expect(filterAdminBooks(books, 'نادية', 'all').map((b) => b.slug)).toEqual(['tariq-al-milh'])
    expect(filterAdminBooks(books, 'كريم', 'all').map((b) => b.slug)).toEqual(['tariq-al-milh'])
    expect(filterAdminBooks(books, 'مش موجود', 'all')).toEqual([])
  })

  it('filters by status and combines with search', () => {
    expect(filterAdminBooks(books, '', 'draft').map((b) => b.slug)).toEqual(['the-long-road', 'hikaya'])
    expect(filterAdminBooks(books, '', 'published').map((b) => b.slug)).toEqual(['tariq-al-milh'])
    expect(filterAdminBooks(books, 'حكاية', 'published')).toEqual([])
    expect(filterAdminBooks(books, '  ', 'all')).toHaveLength(3)
  })
})

describe('topPlayedBooks', () => {
  const row = (id: string, title: string, author: string) => ({
    chapters: { books: { id, title, slug: id, authors: author ? { name: author } : null } },
  })

  it('counts plays per book and sorts by plays then title', () => {
    const rows = [
      row('a', 'أ', 'مؤلف'),
      row('b', 'ب', 'مؤلف'),
      row('a', 'أ', 'مؤلف'),
      row('c', 'ج', ''),
      row('b', 'ب', 'مؤلف'),
      row('a', 'أ', 'مؤلف'),
    ]
    const result = topPlayedBooks(rows, 2)
    expect(result).toHaveLength(2)
    expect(result[0]).toMatchObject({ id: 'a', plays: 3, title: 'أ', author: 'مؤلف' })
    expect(result[1]).toMatchObject({ id: 'b', plays: 2 })
  })

  it('ignores rows without a book and handles chapter arrays', () => {
    const rows = [
      { chapters: null },
      { chapters: { books: null } },
      { chapters: [{ books: { id: 'x', title: 'إكس', slug: 'x', authors: null } }] },
      { chapters: [{ books: { id: 'x', title: 'إكس', slug: 'x', authors: null } }] },
    ]
    expect(topPlayedBooks(rows)).toEqual([{ id: 'x', title: 'إكس', slug: 'x', author: '', plays: 2 }])
  })

  it('returns an empty list for no rows and honours limit 0', () => {
    expect(topPlayedBooks([])).toEqual([])
    expect(topPlayedBooks([row('a', 'أ', '')], 0)).toEqual([])
  })
})

describe('errorMessage', () => {
  it('uses Error messages, strings, then fallback', () => {
    expect(errorMessage(new Error('boom'))).toBe('boom')
    expect(errorMessage('  text  ')).toBe('  text  ')
    expect(errorMessage(null)).toBe('حصل خطأ، جرّب تاني.')
    expect(errorMessage('', 'بديل')).toBe('بديل')
    expect(errorMessage(new Error('   '), 'بديل')).toBe('بديل')
  })
})
