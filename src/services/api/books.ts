import { supabase } from '@/services/api/client'
import type { Book, Chapter } from '@/types'
import { withOfflineCache } from '@/services/api/offline-cache'

const BOOK_SELECT = '*, authors(name), narrators(name), book_genres(genres(name, slug))'
const CHAPTER_SELECT = 'id, book_id, title, position, audio_path, duration_sec, peaks'

export async function fetchBooks(): Promise<Book[]> {
  return withOfflineCache('books', async () => {
    const { data, error } = await supabase
      .from('books')
      .select(BOOK_SELECT)
      .eq('status', 'published')
      .order('published_at', { ascending: false })
    if (error) throw error
    return (data ?? []) as unknown as Book[]
  })
}

export async function fetchBook(slug: string): Promise<Book> {
  return withOfflineCache(`book:${slug}`, async () => {
    const { data, error } = await supabase
      .from('books')
      .select(BOOK_SELECT)
      .eq('slug', slug)
      .single()
    if (error) throw error
    return data as unknown as Book
  })
}

export async function fetchChapters(bookId: string): Promise<Chapter[]> {
  return withOfflineCache(`chapters:${bookId}`, async () => {
    const { data, error } = await supabase
      .from('chapters')
      .select(CHAPTER_SELECT)
      .eq('book_id', bookId)
      .order('position', { ascending: true })
    if (error) throw error
    return (data ?? []) as Chapter[]
  })
}
