import { formatDuration } from '@/utils/format'
import type { Bookmark } from '@/types'

export function buildBookmarksMarkdown(bookmarks: Bookmark[]): string {
  const groups = new Map<string, { title: string; items: Bookmark[] }>()
  for (const bookmark of bookmarks) {
    const book = bookmark.chapters?.books
    if (!book) continue
    const group = groups.get(book.slug) ?? { title: book.title, items: [] }
    group.items.push(bookmark)
    groups.set(book.slug, group)
  }
  const lines: string[] = ['# علامات أصداء', '']
  for (const group of groups.values()) {
    lines.push(`## ${group.title}`, '')
    for (const bookmark of group.items.sort((a, b) => (a.chapters?.position ?? 0) - (b.chapters?.position ?? 0) || a.position_sec - b.position_sec)) {
      const chapter = bookmark.chapters?.title ?? 'فصل'
      const note = bookmark.note?.trim()
      lines.push(`- **${chapter}** — ${formatDuration(bookmark.position_sec)}${note ? `: ${note}` : ''}`)
    }
    lines.push('')
  }
  return lines.join('\n').trimEnd() + '\n'
}

export function bookmarksFileName(date = new Date()): string {
  return `asdaa-bookmarks-${date.toISOString().slice(0, 10)}.md`
}
