import { supabase } from '@/services/api/client'
import { withOfflineCache } from '@/services/api/offline-cache'
import type { Book, Narrator } from '@/types'

const BOOK_SELECT = '*, authors(name), narrators(name), book_genres(genres(name, slug))'

export async function fetchNarrator(narratorId: string): Promise<Narrator> {
  return withOfflineCache(`narrator:${narratorId}`, async () => {
    const { data, error } = await supabase
      .from('narrators')
      .select('id, name')
      .eq('id', narratorId)
      .single()
    if (error) throw error
    return data as Narrator
  })
}

export async function fetchBooksByNarrator(narratorId: string): Promise<Book[]> {
  return withOfflineCache(`narrator-books:${narratorId}`, async () => {
    const { data, error } = await supabase
      .from('books')
      .select(BOOK_SELECT)
      .eq('narrator_id', narratorId)
      .eq('status', 'published')
      .order('published_at', { ascending: false })
    if (error) throw error
    return (data ?? []) as unknown as Book[]
  })
}
