import { supabase } from '@/services/api/client'
import { withOfflineCache } from '@/services/api/offline-cache'
import type { Author, Book } from '@/types'

const BOOK_SELECT = '*, authors(name), narrators(name), book_genres(genres(name, slug))'

export async function fetchAuthor(authorId: string): Promise<Author> {
  return withOfflineCache(`author:${authorId}`, async () => {
    const { data, error } = await supabase
      .from('authors')
      .select('id, name')
      .eq('id', authorId)
      .single()
    if (error) throw error
    return data as Author
  })
}

export async function fetchBooksByAuthor(authorId: string): Promise<Book[]> {
  return withOfflineCache(`author-books:${authorId}`, async () => {
    const { data, error } = await supabase
      .from('books')
      .select(BOOK_SELECT)
      .eq('author_id', authorId)
      .eq('status', 'published')
      .order('published_at', { ascending: false })
    if (error) throw error
    return (data ?? []) as unknown as Book[]
  })
}
