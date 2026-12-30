import { describe, expect, it } from 'vitest'
import { bookmarksFileName, buildBookmarksMarkdown } from '@/utils/bookmark-export'
import type { Book, Bookmark } from '@/types'

function makeBookmark(overrides: Partial<Bookmark> & { chapterTitle?: string; chapterPosition?: number } = {}): Bookmark {
  const { chapterTitle = 'الفصل الأول', chapterPosition = 1, ...rest } = overrides
  const book = { id: 'b1', slug: 'test-book', title: 'كتاب تجريبي' } as unknown as Book
  return {
    id: 'm1',
    user_id: 'u1',
    chapter_id: 'c1',
    position_sec: 65,
    note: '',
    created_at: '2026-12-30T00:00:00Z',
    chapters: {
      id: 'c1',
      book_id: 'b1',
      title: chapterTitle,
      chapter_number: chapterPosition,
      position: chapterPosition,
      duration_sec: 600,
      audio_path: 'a.mp3',
      created_at: '',
      books: book,
    } as unknown as NonNullable<Bookmark['chapters']>,
    ...rest,
  }
}

describe('buildBookmarksMarkdown', () => {
  it('groups by book and includes chapter, time and note', () => {
    const md = buildBookmarksMarkdown([
      makeBookmark({ id: 'm1', note: 'فكرة مهمة' }),
      makeBookmark({ id: 'm2', chapter_id: 'c2', position_sec: 120, chapterTitle: 'الفصل الثاني', chapterPosition: 2 }),
    ])
    expect(md).toContain('# علامات أصداء')
    expect(md).toContain('## كتاب تجريبي')
    expect(md).toContain('- **الفصل الأول** — 1:05: فكرة مهمة')
    expect(md).toContain('- **الفصل الثاني** — 2:00')
  })

  it('ignores bookmarks without a book', () => {
    const orphan = makeBookmark()
    orphan.chapters = { ...orphan.chapters!, books: null } as Bookmark['chapters']
    expect(buildBookmarksMarkdown([orphan]).trim()).toBe('# علامات أصداء')
  })

  it('builds a dated file name', () => {
    expect(bookmarksFileName(new Date('2026-12-30T12:00:00Z'))).toBe('asdaa-bookmarks-2026-12-30.md')
  })
})
