import { supabase } from '@/shared/lib/supabase'
import type { Album, Book, Bookmark, Chapter, Favorite, Profile, Progress } from '@/shared/lib/types'

const BOOK_SELECT = '*, authors(name), narrators(name), book_genres(genres(name, slug))'
const CHAPTER_SELECT = 'id, book_id, title, position, audio_path, duration_sec, peaks'

export async function fetchBooks(): Promise<Book[]> {
  const { data, error } = await supabase
    .from('books')
    .select(BOOK_SELECT)
    .eq('status', 'published')
    .order('published_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as Book[]
}

export async function fetchBook(slug: string): Promise<Book> {
  const { data, error } = await supabase
    .from('books')
    .select(BOOK_SELECT)
    .eq('slug', slug)
    .single()
  if (error) throw error
  return data as unknown as Book
}

export async function fetchChapters(bookId: string): Promise<Chapter[]> {
  const { data, error } = await supabase
    .from('chapters')
    .select(CHAPTER_SELECT)
    .eq('book_id', bookId)
    .order('position', { ascending: true })
  if (error) throw error
  return (data ?? []) as Chapter[]
}

export async function fetchAlbums(): Promise<Album[]> {
  const { data, error } = await supabase
    .from('albums')
    .select(`*, album_books(position, books(${BOOK_SELECT}))`)
    .eq('status', 'published')
    .order('published_at', { ascending: false })
  if (error) throw error
  const albums = (data ?? []) as unknown as Album[]
  for (const album of albums) album.album_books?.sort((a, b) => a.position - b.position)
  return albums
}

export async function fetchAlbum(slug: string): Promise<Album> {
  const { data, error } = await supabase
    .from('albums')
    .select(`*, album_books(position, books(${BOOK_SELECT}))`)
    .eq('slug', slug)
    .single()
  if (error) throw error
  const album = data as unknown as Album
  album.album_books?.sort((a, b) => a.position - b.position)
  return album
}

export async function fetchGenres(): Promise<{ name: string; slug: string }[]> {
  const { data, error } = await supabase.from('genres').select('name, slug').order('name')
  if (error) throw error
  return (data ?? []) as { name: string; slug: string }[]
}

export async function fetchFeaturedBook(): Promise<Book | null> {
  const { data, error } = await supabase
    .from('featured')
    .select(`book_id, books(${BOOK_SELECT})`)
    .not('book_id', 'is', null)
    .order('position')
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return ((data as unknown as { books: Book | null } | null)?.books ?? null)
}

export async function fetchProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase.from('profiles').select('id, name, avatar_url, role, playback_speed').eq('id', userId).single()
  if (error) throw error
  return data as Profile
}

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

export async function toggleFavorite(userId: string, bookId: string, isFavorite: boolean) {
  if (isFavorite) {
    const { error } = await supabase.from('favorites').delete().eq('user_id', userId).eq('book_id', bookId)
    if (error) throw error
    return
  }
  const { error } = await supabase.from('favorites').insert({ user_id: userId, book_id: bookId })
  if (error) throw error
}

export async function addBookmark(input: { userId: string; chapterId: string; positionSec: number; note?: string }) {
  const { error } = await supabase.from('bookmarks').insert({
    user_id: input.userId,
    chapter_id: input.chapterId,
    position_sec: Math.max(0, Math.round(input.positionSec)),
    note: input.note ?? '',
  })
  if (error) throw error
}

export async function deleteBookmark(userId: string, bookmarkId: string) {
  const { error } = await supabase.from('bookmarks').delete().eq('user_id', userId).eq('id', bookmarkId)
  if (error) throw error
}

export async function createSignedAudioUrl(audioPath: string, expiresIn = 3600) {
  const { data, error } = await supabase.storage.from('audio').createSignedUrl(audioPath, expiresIn)
  if (error) throw error
  return data.signedUrl
}

export async function recordPlay(userId: string, chapterId: string) {
  const { error } = await supabase.from('play_events').insert({ user_id: userId, chapter_id: chapterId })
  if (error) throw error
}

export async function updatePlaybackSpeed(userId: string, speed: number) {
  const { error } = await supabase.from('profiles').update({ playback_speed: speed }).eq('id', userId)
  if (error) throw error
}
