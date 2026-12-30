import { supabase } from '@/services/api/client'
import type { Chapter } from '@/types'
import { publishedAtFor, topPlayedBooks, type AdminStatus, type PlayEventRow, type TopPlayedBook } from '@/features/admin/admin-utils'

export class AdminError extends Error {
  code?: string

  constructor(error: { message?: string; code?: string }) {
    super(error.message || 'خطأ غير معروف')
    this.name = 'AdminError'
    this.code = error.code
  }
}

function ensureNoError(result: { error: { message?: string; code?: string } | null }): void {
  if (result.error) throw new AdminError(result.error)
}

// ---------------------------------------------------------------------------
// Books
// ---------------------------------------------------------------------------

const ADMIN_BOOK_SELECT =
  'id, title, slug, description, cover_path, author_id, narrator_id, language, status, rights_note, published_at, created_at, updated_at, authors(name), narrators(name)'

export type AdminBook = {
  id: string
  title: string
  slug: string
  description: string
  cover_path: string | null
  author_id: string | null
  narrator_id: string | null
  language: string
  status: AdminStatus
  rights_note: string | null
  published_at: string | null
  created_at: string
  updated_at: string
  authors?: { name: string } | null
  narrators?: { name: string } | null
}

export type AdminBookDetails = AdminBook & {
  book_genres?: { genre_id: string; genres?: { name: string; slug: string } | null }[]
}

export type BookWriteInput = {
  title: string
  slug: string
  description: string
  cover_path: string | null
  author_id: string | null
  narrator_id: string | null
  language: string
  status: AdminStatus
  rights_note: string | null
  published_at: string | null
}

export async function fetchAdminBooks(): Promise<AdminBook[]> {
  const { data, error } = await supabase
    .from('books')
    .select(ADMIN_BOOK_SELECT)
    .order('created_at', { ascending: false })
  if (error) throw new AdminError(error)
  return (data ?? []) as unknown as AdminBook[]
}

export async function fetchAdminBook(id: string): Promise<AdminBookDetails> {
  const { data, error } = await supabase
    .from('books')
    .select(`${ADMIN_BOOK_SELECT}, book_genres(genre_id, genres(name, slug))`)
    .eq('id', id)
    .single()
  if (error) throw new AdminError(error)
  return data as unknown as AdminBookDetails
}

export async function createBook(input: BookWriteInput): Promise<AdminBook> {
  const { data, error } = await supabase
    .from('books')
    .insert(input)
    .select(ADMIN_BOOK_SELECT)
    .single()
  if (error) throw new AdminError(error)
  return data as unknown as AdminBook
}

export async function updateBook(id: string, input: BookWriteInput): Promise<AdminBook> {
  const { data, error } = await supabase
    .from('books')
    .update(input)
    .eq('id', id)
    .select(ADMIN_BOOK_SELECT)
    .single()
  if (error) throw new AdminError(error)
  return data as unknown as AdminBook
}

export async function setBookStatus(
  id: string,
  status: AdminStatus,
  previousPublishedAt: string | null,
): Promise<void> {
  const { error } = await supabase
    .from('books')
    .update({ status, published_at: publishedAtFor(status, previousPublishedAt) })
    .eq('id', id)
  if (error) throw new AdminError(error)
}

export async function queueReleaseNotification(bookId: string, dedupeKey = `publish:${Date.now()}`): Promise<void> {
  const { error } = await supabase.from('release_notification_queue').insert({ book_id: bookId, dedupe_key: dedupeKey })
  if (error) throw new AdminError(error)
}

export async function deleteBook(id: string): Promise<void> {
  const { error } = await supabase.from('books').delete().eq('id', id)
  if (error) throw new AdminError(error)
}

export async function setBookGenres(bookId: string, genreIds: string[]): Promise<void> {
  const { error: deleteError } = await supabase.from('book_genres').delete().eq('book_id', bookId)
  if (deleteError) throw new AdminError(deleteError)
  if (genreIds.length === 0) return
  const unique = [...new Set(genreIds)]
  const { error } = await supabase
    .from('book_genres')
    .insert(unique.map((genre_id) => ({ book_id: bookId, genre_id })))
  if (error) throw new AdminError(error)
}

// ---------------------------------------------------------------------------
// Chapters
// ---------------------------------------------------------------------------

const CHAPTER_ADMIN_SELECT = 'id, book_id, title, position, audio_path, duration_sec, peaks, created_at'

export type AdminChapter = Chapter & { created_at?: string }

export type ChapterInsertInput = {
  book_id: string
  title: string
  position: number
  audio_path: string
  duration_sec: number | null
}

export async function fetchAdminChapters(bookId: string): Promise<AdminChapter[]> {
  const { data, error } = await supabase
    .from('chapters')
    .select(CHAPTER_ADMIN_SELECT)
    .eq('book_id', bookId)
    .order('position', { ascending: true })
  if (error) throw new AdminError(error)
  return (data ?? []) as unknown as AdminChapter[]
}

export async function createChapter(input: ChapterInsertInput): Promise<AdminChapter> {
  const { data, error } = await supabase
    .from('chapters')
    .insert(input)
    .select(CHAPTER_ADMIN_SELECT)
    .single()
  if (error) throw new AdminError(error)
  return data as unknown as AdminChapter
}

export async function updateChapterTitle(id: string, title: string): Promise<AdminChapter> {
  const { data, error } = await supabase
    .from('chapters')
    .update({ title })
    .eq('id', id)
    .select(CHAPTER_ADMIN_SELECT)
    .single()
  if (error) throw new AdminError(error)
  return data as unknown as AdminChapter
}

export async function deleteChapter(id: string): Promise<void> {
  const { error } = await supabase.from('chapters').delete().eq('id', id)
  if (error) throw new AdminError(error)
}

export async function saveChapterOrder(bookId: string, orderedIds: string[]): Promise<void> {
  for (let index = 0; index < orderedIds.length; index += 1) {
    const { error } = await supabase
      .from('chapters')
      .update({ position: index + 1 })
      .eq('book_id', bookId)
      .eq('id', orderedIds[index])
    if (error) throw new AdminError(error)
  }
}

// ---------------------------------------------------------------------------
// Albums
// ---------------------------------------------------------------------------

const ALBUM_SELECT = 'id, title, slug, description, cover_path, status, published_at, created_at, updated_at'

export type AdminAlbum = {
  id: string
  title: string
  slug: string
  description: string
  cover_path: string | null
  status: AdminStatus
  published_at: string | null
  created_at: string
  updated_at: string
}

export type AdminAlbumListItem = AdminAlbum & {
  album_books?: { book_id: string }[]
}

export type AdminAlbumBook = {
  position: number
  book_id: string
  books: {
    id: string
    title: string
    slug: string
    status: AdminStatus
    cover_path: string | null
    authors?: { name: string } | null
  } | null
}

export type AdminAlbumDetails = AdminAlbum & { album_books?: AdminAlbumBook[] }

export type AlbumWriteInput = {
  title: string
  slug: string
  description: string
  cover_path: string | null
  status: AdminStatus
  published_at: string | null
}

export async function fetchAdminAlbums(): Promise<AdminAlbumListItem[]> {
  const { data, error } = await supabase
    .from('albums')
    .select(`${ALBUM_SELECT}, album_books(book_id)`)
    .order('created_at', { ascending: false })
  if (error) throw new AdminError(error)
  return (data ?? []) as unknown as AdminAlbumListItem[]
}

export async function fetchAdminAlbum(id: string): Promise<AdminAlbumDetails> {
  const { data, error } = await supabase
    .from('albums')
    .select(
      `${ALBUM_SELECT}, album_books(position, book_id, books(id, title, slug, status, cover_path, authors(name)))`,
    )
    .eq('id', id)
    .single()
  if (error) throw new AdminError(error)
  const album = data as unknown as AdminAlbumDetails
  album.album_books?.sort((a, b) => a.position - b.position)
  return album
}

export async function createAlbum(input: AlbumWriteInput): Promise<AdminAlbum> {
  const { data, error } = await supabase
    .from('albums')
    .insert(input)
    .select(ALBUM_SELECT)
    .single()
  if (error) throw new AdminError(error)
  return data as unknown as AdminAlbum
}

export async function updateAlbum(id: string, input: AlbumWriteInput): Promise<AdminAlbum> {
  const { data, error } = await supabase
    .from('albums')
    .update(input)
    .eq('id', id)
    .select(ALBUM_SELECT)
    .single()
  if (error) throw new AdminError(error)
  return data as unknown as AdminAlbum
}

export async function setAlbumStatus(
  id: string,
  status: AdminStatus,
  previousPublishedAt: string | null,
): Promise<void> {
  const { error } = await supabase
    .from('albums')
    .update({ status, published_at: publishedAtFor(status, previousPublishedAt) })
    .eq('id', id)
  if (error) throw new AdminError(error)
}

export async function deleteAlbum(id: string): Promise<void> {
  const { error } = await supabase.from('albums').delete().eq('id', id)
  if (error) throw new AdminError(error)
}

export async function replaceAlbumBooks(albumId: string, bookIds: string[]): Promise<void> {
  const { error: deleteError } = await supabase.from('album_books').delete().eq('album_id', albumId)
  if (deleteError) throw new AdminError(deleteError)
  if (bookIds.length === 0) return
  const rows = [...new Set(bookIds)].map((book_id, index) => ({
    album_id: albumId,
    book_id,
    position: index + 1,
  }))
  const { error } = await supabase.from('album_books').insert(rows)
  if (error) throw new AdminError(error)
}

// ---------------------------------------------------------------------------
// Taxonomy
// ---------------------------------------------------------------------------

export type AuthorItem = { id: string; name: string; created_at?: string }
export type NarratorItem = { id: string; name: string; created_at?: string }
export type GenreItem = { id: string; name: string; slug: string; created_at?: string }

export type TaxonomyData = {
  authors: AuthorItem[]
  narrators: NarratorItem[]
  genres: GenreItem[]
}

export async function fetchTaxonomy(): Promise<TaxonomyData> {
  const [authorsRes, narratorsRes, genresRes] = await Promise.all([
    supabase.from('authors').select('id, name, created_at').order('name'),
    supabase.from('narrators').select('id, name, created_at').order('name'),
    supabase.from('genres').select('id, name, slug, created_at').order('name'),
  ])
  if (authorsRes.error) throw new AdminError(authorsRes.error)
  if (narratorsRes.error) throw new AdminError(narratorsRes.error)
  if (genresRes.error) throw new AdminError(genresRes.error)
  return {
    authors: (authorsRes.data ?? []) as AuthorItem[],
    narrators: (narratorsRes.data ?? []) as NarratorItem[],
    genres: (genresRes.data ?? []) as GenreItem[],
  }
}

export async function createAuthor(name: string): Promise<AuthorItem> {
  const { data, error } = await supabase
    .from('authors')
    .insert({ name })
    .select('id, name, created_at')
    .single()
  ensureNoError({ error })
  return data as AuthorItem
}

export async function updateAuthor(id: string, name: string): Promise<AuthorItem> {
  const { data, error } = await supabase
    .from('authors')
    .update({ name })
    .eq('id', id)
    .select('id, name, created_at')
    .single()
  ensureNoError({ error })
  return data as AuthorItem
}

export async function deleteAuthor(id: string): Promise<void> {
  const { error } = await supabase.from('authors').delete().eq('id', id)
  if (error) throw new AdminError(error)
}

export async function createNarrator(name: string): Promise<NarratorItem> {
  const { data, error } = await supabase
    .from('narrators')
    .insert({ name })
    .select('id, name, created_at')
    .single()
  ensureNoError({ error })
  return data as NarratorItem
}

export async function updateNarrator(id: string, name: string): Promise<NarratorItem> {
  const { data, error } = await supabase
    .from('narrators')
    .update({ name })
    .eq('id', id)
    .select('id, name, created_at')
    .single()
  ensureNoError({ error })
  return data as NarratorItem
}

export async function deleteNarrator(id: string): Promise<void> {
  const { error } = await supabase.from('narrators').delete().eq('id', id)
  if (error) throw new AdminError(error)
}

export async function createGenre(input: { name: string; slug: string }): Promise<GenreItem> {
  const { data, error } = await supabase
    .from('genres')
    .insert(input)
    .select('id, name, slug, created_at')
    .single()
  ensureNoError({ error })
  return data as GenreItem
}

export async function updateGenre(
  id: string,
  input: { name: string; slug: string },
): Promise<GenreItem> {
  const { data, error } = await supabase
    .from('genres')
    .update(input)
    .eq('id', id)
    .select('id, name, slug, created_at')
    .single()
  ensureNoError({ error })
  return data as GenreItem
}

export async function deleteGenre(id: string): Promise<void> {
  const { error } = await supabase.from('genres').delete().eq('id', id)
  if (error) throw new AdminError(error)
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

export type AdminOverviewData = {
  counts: {
    books: number
    publishedBooks: number
    draftBooks: number
    chapters: number
    albums: number
    users: number
    plays: number
  }
  topBooks: TopPlayedBook[]
  recentBooks: AdminBook[]
}

export async function fetchAdminOverview(): Promise<AdminOverviewData> {
  const [booksRes, publishedRes, draftRes, chaptersRes, albumsRes, usersRes, playsRes, playRowsRes, recentRes] =
    await Promise.all([
      supabase.from('books').select('id', { count: 'exact', head: true }),
      supabase.from('books').select('id', { count: 'exact', head: true }).eq('status', 'published'),
      supabase.from('books').select('id', { count: 'exact', head: true }).eq('status', 'draft'),
      supabase.from('chapters').select('id', { count: 'exact', head: true }),
      supabase.from('albums').select('id', { count: 'exact', head: true }),
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('play_events').select('id', { count: 'exact', head: true }),
      supabase
        .from('play_events')
        .select('chapters(books(id, title, slug, authors(name)))')
        .order('started_at', { ascending: false })
        .limit(1000),
      supabase
        .from('books')
        .select(ADMIN_BOOK_SELECT)
        .order('created_at', { ascending: false })
        .limit(5),
    ])

  for (const result of [booksRes, publishedRes, draftRes, chaptersRes, albumsRes, usersRes, playsRes]) {
    if (result.error) throw new AdminError(result.error)
  }
  if (playRowsRes.error) throw new AdminError(playRowsRes.error)
  if (recentRes.error) throw new AdminError(recentRes.error)

  return {
    counts: {
      books: booksRes.count ?? 0,
      publishedBooks: publishedRes.count ?? 0,
      draftBooks: draftRes.count ?? 0,
      chapters: chaptersRes.count ?? 0,
      albums: albumsRes.count ?? 0,
      users: usersRes.count ?? 0,
      plays: playsRes.count ?? 0,
    },
    topBooks: topPlayedBooks((playRowsRes.data ?? []) as unknown as PlayEventRow[], 5),
    recentBooks: (recentRes.data ?? []) as unknown as AdminBook[],
  }
}
