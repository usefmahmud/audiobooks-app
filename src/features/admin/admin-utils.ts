// Pure helpers used by the admin dashboard. Keep this file free of React,
// Supabase and DOM APIs so it can be unit-tested in Node.

export const AUDIO_EXTENSIONS = [
  'mp3',
  'm4a',
  'm4b',
  'wav',
  'ogg',
  'oga',
  'aac',
  'flac',
  'opus',
  'webm',
  'mp4',
] as const

const AUDIO_EXTENSION_SET: ReadonlySet<string> = new Set(AUDIO_EXTENSIONS)

export type AdminStatus = 'draft' | 'published'
export type StatusFilter = 'all' | AdminStatus

export function errorMessage(error: unknown, fallback = 'حصل خطأ، جرّب تاني.'): string {
  if (error instanceof Error && error.message.trim()) return error.message
  if (typeof error === 'string' && error.trim()) return error
  return fallback
}

export function moveArrayItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to) return items
  if (from < 0 || to < 0 || from >= items.length || to >= items.length) return items
  const next = items.slice()
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

export function moveItemById<T extends { id: string }>(items: T[], fromId: string, toId: string): T[] {
  if (fromId === toId) return items
  const from = items.findIndex((item) => item.id === fromId)
  const to = items.findIndex((item) => item.id === toId)
  if (from === -1 || to === -1) return items
  return moveArrayItem(items, from, to)
}

export function moveItemByStep<T>(items: T[], index: number, direction: -1 | 1): T[] {
  return moveArrayItem(items, index, index + direction)
}

export function sortByPosition<T extends { position: number }>(items: T[]): T[] {
  return items.slice().sort((a, b) => a.position - b.position)
}

export function withSequentialPositions<T extends { position: number }>(items: T[]): T[] {
  return items.map((item, index) =>
    item.position === index + 1 ? item : { ...item, position: index + 1 },
  )
}

export function nextChapterPosition(chapters: { position: number }[]): number {
  if (chapters.length === 0) return 1
  return chapters.reduce((max, chapter) => Math.max(max, chapter.position), 0) + 1
}

export function titleFromFilename(filename: string): string {
  const base = filename.split(/[\\/]/).pop() ?? ''
  const withoutExtension = base.replace(/\.[^.]+$/, '')
  const title = withoutExtension.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim()
  return title || 'فصل'
}

export function fileExtension(filename: string, fallback = 'bin'): string {
  const base = filename.split(/[\\/]/).pop() ?? ''
  const dot = base.lastIndexOf('.')
  if (dot <= 0 || dot === base.length - 1) return fallback
  const ext = base.slice(dot + 1).toLowerCase()
  return /^[a-z0-9]{1,8}$/.test(ext) ? ext : fallback
}

export function isAudioFile(file: { name: string; type?: string }): boolean {
  if (file.type?.startsWith('audio/')) return true
  const ext = fileExtension(file.name, '')
  return AUDIO_EXTENSION_SET.has(ext)
}

export function publishedAtFor(
  status: AdminStatus,
  previous: string | null | undefined,
  now: string = new Date().toISOString(),
): string | null {
  if (status !== 'published') return null
  return previous || now
}

export type AdminBookFilterRow = {
  title: string
  slug: string
  status: AdminStatus
  authors?: { name: string } | null
  narrators?: { name: string } | null
}

export function filterAdminBooks<T extends AdminBookFilterRow>(
  books: T[],
  search: string,
  status: StatusFilter,
): T[] {
  const needle = search.trim().toLowerCase()
  return books.filter((book) => {
    if (status !== 'all' && book.status !== status) return false
    if (!needle) return true
    return [book.title, book.slug, book.authors?.name ?? '', book.narrators?.name ?? '']
      .join(' ')
      .toLowerCase()
      .includes(needle)
  })
}

export type PlayedBookRef = {
  id: string
  title: string
  slug: string
  authors?: { name: string } | null
}

export type PlayEventRow = {
  chapters?:
    | { books?: PlayedBookRef | null }
    | { books?: PlayedBookRef | null }[]
    | null
}

export type TopPlayedBook = {
  id: string
  title: string
  slug: string
  author: string
  plays: number
}

export function topPlayedBooks(rows: PlayEventRow[], limit = 5): TopPlayedBook[] {
  const totals = new Map<string, TopPlayedBook>()
  for (const row of rows) {
    const chapter = Array.isArray(row.chapters) ? row.chapters[0] : row.chapters
    const book = chapter?.books
    if (!book) continue
    const existing = totals.get(book.id)
    if (existing) {
      existing.plays += 1
      continue
    }
    totals.set(book.id, {
      id: book.id,
      title: book.title,
      slug: book.slug,
      author: book.authors?.name ?? '',
      plays: 1,
    })
  }
  return [...totals.values()]
    .sort((a, b) => b.plays - a.plays || a.title.localeCompare(b.title, 'ar'))
    .slice(0, Math.max(0, limit))
}
