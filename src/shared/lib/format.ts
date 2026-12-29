export function formatDuration(totalSeconds: number | null | undefined) {
  const seconds = Math.max(0, Math.round(totalSeconds ?? 0))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export function formatLongDuration(totalSeconds: number | null | undefined) {
  const seconds = Math.max(0, Math.round(totalSeconds ?? 0))
  const h = Math.floor(seconds / 3600)
  const m = Math.round((seconds % 3600) / 60)
  if (h > 0) return `${h} س ${m} د`
  return `${m} د`
}

export function coverUrl(path: string | null | undefined) {
  if (!path) return null
  const base = import.meta.env.VITE_SUPABASE_URL as string
  return `${base}/storage/v1/object/public/covers/${path}`
}

export function bookAuthors(book: { authors?: { name: string } | null } | null | undefined) {
  return book?.authors?.name ?? ''
}

export function bookGenres(book: { book_genres?: { genres: { name: string } | null }[] } | null | undefined) {
  return (book?.book_genres ?? []).map((x) => x.genres?.name).filter(Boolean) as string[]
}

export function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
}
