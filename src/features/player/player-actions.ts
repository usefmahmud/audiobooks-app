import { usePlayer } from '@/features/player/player-provider'
import { useAuth } from '@/features/auth/auth-provider'
import { fetchBook, fetchChapters } from '@/shared/lib/api'
import type { Book, Chapter } from '@/shared/lib/types'
import type { QueueItem } from '@/features/player/player-provider'

export function chapterToQueueItem(book: Book, chapter: Chapter): QueueItem {
  return {
    chapterId: chapter.id,
    bookId: book.id,
    bookSlug: book.slug,
    bookTitle: book.title,
    title: chapter.title,
    author: book.authors?.name,
    coverPath: book.cover_path,
    audioPath: chapter.audio_path,
    durationSec: chapter.duration_sec,
  }
}

export function chaptersToQueue(book: Book, chapters: Chapter[]) {
  return chapters.map((chapter) => chapterToQueueItem(book, chapter))
}

export function usePlayActions() {
  const { user } = useAuth()
  const { playQueue } = usePlayer()

  function requireUser() {
    if (user) return true
    const next = window.location.pathname + window.location.search
    window.location.assign(`/signin?next=${encodeURIComponent(next)}`)
    return false
  }

  async function playChapters(book: Book, chapters: Chapter[], startChapterId?: string, startAt = 0) {
    if (!requireUser() || !chapters.length) return
    let index = startChapterId ? chapters.findIndex((chapter) => chapter.id === startChapterId) : 0
    if (index < 0) index = 0
    playQueue(chaptersToQueue(book, chapters), index, startAt)
  }

  async function playBook(book: Book, startChapterId?: string, startAt = 0) {
    if (!requireUser()) return
    const chapters = await fetchChapters(book.id)
    await playChapters(book, chapters, startChapterId, startAt)
  }

  async function playBookBySlug(slug: string, startChapterId?: string, startAt = 0) {
    if (!requireUser()) return
    const book = await fetchBook(slug)
    const chapters = await fetchChapters(book.id)
    await playChapters(book, chapters, startChapterId, startAt)
  }

  return { playChapters, playBook, playBookBySlug }
}
