import { supabase } from '@/libs/api/client'
import type { Book, Chapter } from '@/libs/domain/types'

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
