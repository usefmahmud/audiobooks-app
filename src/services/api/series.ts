import { supabase } from '@/services/api/client'
import { withOfflineCache } from '@/services/api/offline-cache'
import type { Book, Series } from '@/types'

const BOOK_SELECT = '*, authors(name), narrators(name), book_genres(genres(name, slug))'
const SERIES_SELECT = `*, book_series(position, books(${BOOK_SELECT}))`

function sortSeriesBooks(series: Series) {
  series.book_series?.sort((a, b) => a.position - b.position)
  return series
}

export async function fetchSeriesList(): Promise<Series[]> {
  return withOfflineCache('series-list', async () => {
    const { data, error } = await supabase
      .from('series')
      .select(SERIES_SELECT)
      .eq('status', 'published')
      .order('published_at', { ascending: false })
    if (error) throw error
    return (data ?? []).map((row) => sortSeriesBooks(row as unknown as Series))
  })
}

export async function fetchSeries(slug: string): Promise<Series> {
  return withOfflineCache(`series:${slug}`, async () => {
    const { data, error } = await supabase
      .from('series')
      .select(SERIES_SELECT)
      .eq('slug', slug)
      .single()
    if (error) throw error
    return sortSeriesBooks(data as unknown as Series)
  })
}

export async function fetchSeriesForBook(bookId: string): Promise<Series[]> {
  const { data, error } = await supabase
    .from('book_series')
    .select(`series_id, series(id, title, slug, description, status)`)
    .eq('book_id', bookId)
  if (error) throw error
  return ((data ?? []) as unknown as { series: Series | null }[])
    .map((row) => row.series)
    .filter((series): series is Series => Boolean(series))
}

export type { Book }
