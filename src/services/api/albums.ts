import { supabase } from '@/services/api/client'
import type { Album, Book } from '@/types'
import { withOfflineCache } from '@/services/api/offline-cache'

const BOOK_SELECT = '*, authors(name), narrators(name), book_genres(genres(name, slug))'

export async function fetchAlbums(): Promise<Album[]> {
  return withOfflineCache('albums', async () => {
    const { data, error } = await supabase
      .from('albums')
      .select(`*, album_books(position, books(${BOOK_SELECT}))`)
      .eq('status', 'published')
      .order('published_at', { ascending: false })
    if (error) throw error
    const albums = (data ?? []) as unknown as Album[]
    for (const album of albums) album.album_books?.sort((a, b) => a.position - b.position)
    return albums
  })
}

export async function fetchAlbum(slug: string): Promise<Album> {
  return withOfflineCache(`album:${slug}`, async () => {
    const { data, error } = await supabase
      .from('albums')
      .select(`*, album_books(position, books(${BOOK_SELECT}))`)
      .eq('slug', slug)
      .single()
    if (error) throw error
    const album = data as unknown as Album
    album.album_books?.sort((a, b) => a.position - b.position)
    return album
  })
}

export async function fetchGenres(): Promise<{ name: string; slug: string }[]> {
  return withOfflineCache('genres', async () => {
    const { data, error } = await supabase.from('genres').select('name, slug').order('name')
    if (error) throw error
    return (data ?? []) as { name: string; slug: string }[]
  })
}

export async function fetchFeaturedBook(): Promise<Book | null> {
  return withOfflineCache('featured', async () => {
    const { data, error } = await supabase
      .from('featured')
      .select(`book_id, books(${BOOK_SELECT})`)
      .not('book_id', 'is', null)
      .order('position')
      .limit(1)
      .maybeSingle()
    if (error) throw error
    return ((data as unknown as { books: Book | null } | null)?.books ?? null)
  })
}
