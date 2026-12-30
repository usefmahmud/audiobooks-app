import { createSignedAudioUrl } from '@/services/api'
import type { Book, Chapter } from '@/types'

const META_KEY = 'asdaa-downloads'
const CACHE_NAME = 'asdaa-audio-v1'

export type DownloadedChapter = {
  chapterId: string
  title: string
  durationSec?: number | null
  bytes: number
}

export type DownloadedBook = {
  bookId: string
  slug: string
  title: string
  author?: string
  coverPath?: string | null
  chapters: DownloadedChapter[]
  bytes: number
  downloadedAt: number
}

const audioKey = (chapterId: string) =>
  new URL(`/__audio__/${encodeURIComponent(chapterId)}`, window.location.origin).href

function readDownloads(): DownloadedBook[] {
  try {
    const raw = JSON.parse(localStorage.getItem(META_KEY) || '[]') as DownloadedBook[]
    return Array.isArray(raw) ? raw.filter((book) => book && typeof book.slug === 'string' && Array.isArray(book.chapters)) : []
  } catch {
    return []
  }
}

function writeDownloads(books: DownloadedBook[]) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(books))
  } catch {
    // Storage can be unavailable/full; in-memory cache still has the audio.
  }
}

export function getDownloadedBooks(): DownloadedBook[] {
  return readDownloads().sort((a, b) => b.downloadedAt - a.downloadedAt)
}

export function getDownloadedBook(slug: string): DownloadedBook | null {
  return readDownloads().find((book) => book.slug === slug) ?? null
}

export function isBookDownloaded(slug: string): boolean {
  return Boolean(getDownloadedBook(slug))
}

export function totalDownloadedBytes(): number {
  return readDownloads().reduce((sum, book) => sum + (Number(book.bytes) || 0), 0)
}

/** Returns an object URL for a cached chapter, or null when it isn't downloaded. */
export async function getDownloadedAudioUrl(chapterId: string): Promise<string | null> {
  if (typeof caches === 'undefined') return null
  try {
    const cache = await caches.open(CACHE_NAME)
    const response = await cache.match(audioKey(chapterId))
    if (!response) return null
    const blob = await response.blob()
    return URL.createObjectURL(blob)
  } catch {
    return null
  }
}

export async function downloadBookAudio(
  book: Book,
  chapters: Chapter[],
  onProgress?: (done: number, total: number, bytes: number) => void,
  options?: { signal?: AbortSignal },
): Promise<DownloadedBook> {
  if (!('caches' in window)) throw new Error('التنزيل غير مدعوم في المتصفح ده.')
  if (!chapters.length) throw new Error('مفيش فصول لتنزيلها.')

  const cache = await caches.open(CACHE_NAME)
  const downloaded: DownloadedChapter[] = []
  let totalBytes = 0

  for (let index = 0; index < chapters.length; index += 1) {
    const chapter = chapters[index]
    if (options?.signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    const cached = await cache.match(audioKey(chapter.id))
    if (cached) {
      const cachedBlob = await cached.blob()
      totalBytes += cachedBlob.size
      downloaded.push({ chapterId: chapter.id, title: chapter.title, durationSec: chapter.duration_sec, bytes: cachedBlob.size })
      onProgress?.(index + 1, chapters.length, totalBytes)
      continue
    }
    const signedUrl = await createSignedAudioUrl(chapter.audio_path)
    const response = await fetch(signedUrl, { signal: options?.signal })
    if (!response.ok) throw new Error(`تعذر تنزيل الفصل «${chapter.title}».`)
    const blob = await response.blob()
    await cache.put(
      audioKey(chapter.id),
      new Response(blob, {
        headers: {
          'Content-Type': blob.type || 'audio/mpeg',
          'Content-Length': String(blob.size),
        },
      }),
    )
    totalBytes += blob.size
    downloaded.push({
      chapterId: chapter.id,
      title: chapter.title,
      durationSec: chapter.duration_sec,
      bytes: blob.size,
    })
    onProgress?.(index + 1, chapters.length, totalBytes)
  }

  const meta: DownloadedBook = {
    bookId: book.id,
    slug: book.slug,
    title: book.title,
    author: book.authors?.name,
    coverPath: book.cover_path,
    chapters: downloaded,
    bytes: totalBytes,
    downloadedAt: Date.now(),
  }
  writeDownloads([...readDownloads().filter((entry) => entry.slug !== book.slug), meta])
  return meta
}

export async function removeDownloadedBook(slug: string) {
  const books = readDownloads()
  const target = books.find((book) => book.slug === slug)
  if (target && typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME)
      await Promise.all(target.chapters.map((chapter) => cache.delete(audioKey(chapter.chapterId))))
    } catch {
      // Metadata still gets removed if Cache Storage cleanup fails.
    }
  }
  writeDownloads(books.filter((book) => book.slug !== slug))
}

export async function removeAllDownloadedBooks() {
  const books = readDownloads()
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME)
      await Promise.all(books.flatMap((book) => book.chapters.map((chapter) => cache.delete(audioKey(chapter.chapterId)))))
    } catch {
      // Metadata still gets cleared if Cache Storage cleanup fails.
    }
  }
  writeDownloads([])
}

export function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB'
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
