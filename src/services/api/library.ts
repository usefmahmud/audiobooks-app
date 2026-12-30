import { getCachedAccessToken, supabase, supabaseAnonKey, supabaseUrl } from '@/services/api/client'
import type { Bookmark, Favorite, Progress } from '@/types'
import { cleanBookmarkNote } from '@/utils/bookmark-note'
import { isOffline, queueOfflineMutation } from '@/services/api/offline-queue'

const CHAPTER_SELECT = 'id, book_id, title, position, audio_path, duration_sec, peaks'
const BOOK_SELECT = '*, authors(name), narrators(name), book_genres(genres(name, slug))'

export async function fetchFavorites(userId: string): Promise<Favorite[]> {
  const { data, error } = await supabase
    .from('favorites')
    .select(`user_id, book_id, created_at, books(${BOOK_SELECT})`)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as Favorite[]
}

export async function fetchProgress(userId: string): Promise<Progress[]> {
  const { data, error } = await supabase
    .from('progress')
    .select(`user_id, chapter_id, position_sec, completed, updated_at, chapters(${CHAPTER_SELECT}, books(title, slug, cover_path, authors(name)))`)
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as Progress[]
}

export async function fetchBookmarks(userId: string): Promise<Bookmark[]> {
  const { data, error } = await supabase
    .from('bookmarks')
    .select(`id, user_id, chapter_id, position_sec, note, created_at, chapters(${CHAPTER_SELECT}, books(title, slug, cover_path, authors(name)))`)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as Bookmark[]
}

export async function fetchUserProgressForBook(userId: string, bookId: string): Promise<Progress[]> {
  const rows = await fetchProgress(userId)
  return rows.filter((row) => row.chapters?.book_id === bookId)
}

export async function saveProgress(input: { userId: string; chapterId: string; positionSec: number; completed?: boolean }) {
  if (isOffline()) { queueOfflineMutation({ type: 'progress', ...input }); return }
  const { error } = await supabase.from('progress').upsert(
    {
      user_id: input.userId,
      chapter_id: input.chapterId,
      position_sec: Math.max(0, Math.round(input.positionSec)),
      completed: input.completed ?? false,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,chapter_id' },
  )
  if (error) throw error
}

/**
 * Fire-and-forget progress flush that survives pagehide/beforeunload. Uses the
 * cached access token so no async session lookup is needed during teardown.
 */
export function saveProgressKeepalive(input: { userId: string; chapterId: string; positionSec: number; completed?: boolean }) {
  const token = getCachedAccessToken()
  if (!token) return false
  try {
    void fetch(`${supabaseUrl}/rest/v1/progress?on_conflict=user_id,chapter_id`, {
      method: 'POST',
      keepalive: true,
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify({
        user_id: input.userId,
        chapter_id: input.chapterId,
        position_sec: Math.max(0, Math.round(input.positionSec)),
        completed: input.completed ?? false,
        updated_at: new Date().toISOString(),
      }),
    }).catch(() => {})
    return true
  } catch {
    return false
  }
}

export async function toggleFavorite(userId: string, bookId: string, isFavorite: boolean) {
  if (isOffline()) { queueOfflineMutation({ type: 'favorite', userId, bookId, isFavorite }); return }
  if (isFavorite) {
    const { error } = await supabase.from('favorites').delete().eq('user_id', userId).eq('book_id', bookId)
    if (error) throw error
    return
  }
  const { error } = await supabase.from('favorites').insert({ user_id: userId, book_id: bookId })
  if (error) throw error
}

export async function addBookmark(input: { userId: string; chapterId: string; positionSec: number; note?: string }) {
  if (isOffline()) { queueOfflineMutation({ type: 'bookmark_add', userId: input.userId, chapterId: input.chapterId, positionSec: input.positionSec, note: cleanBookmarkNote(input.note) }); return }
  const { error } = await supabase.from('bookmarks').insert({
    user_id: input.userId,
    chapter_id: input.chapterId,
    position_sec: Math.max(0, Math.round(input.positionSec)),
    note: cleanBookmarkNote(input.note),
    })
    if (error) throw error
    }

    export async function updateBookmarkNote(input: { userId: string; bookmarkId: string; note: string }) {
      const note = cleanBookmarkNote(input.note)
      if (isOffline()) { queueOfflineMutation({ type: 'bookmark_note', userId: input.userId, bookmarkId: input.bookmarkId, note }); return { id: input.bookmarkId, note } }
      const { data, error } = await supabase
    .from('bookmarks')
    .update({ note: cleanBookmarkNote(input.note) })
    .eq('user_id', input.userId)
    .eq('id', input.bookmarkId)
    .select('id, note')
    .single()
    if (error) throw error
    return data as { id: string; note: string }
    }

    export async function deleteBookmark(userId: string, bookmarkId: string) {
    const { data, error } = await supabase
    .from('bookmarks')
    .delete()
    .eq('user_id', userId)
    .eq('id', bookmarkId)
    .select('id, user_id, chapter_id, position_sec, note, created_at')
    .single()
    if (error) throw error
    return data as Bookmark
    }

export async function recordPlay(userId: string, chapterId: string) {
  const { error } = await supabase.from('play_events').insert({ user_id: userId, chapter_id: chapterId })
  if (error) throw error
}
