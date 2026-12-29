import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { useSearch } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { fetchBooks } from '@/services/api'
import { bookAuthors, bookGenres } from '@/utils/format'
import { arabicIncludes } from '@/utils/normalize-arabic'
import { usePlayActions } from '@/features/player'
import { BookGrid, EmptyState, ErrorState, LoadingState } from '@/components'
import { Input } from '@/components/ui/input'
import { FormError, GenreChips, SectionHead } from '@/features/catalog/catalog-ui'

export function ExplorePage() {
  const { playBook } = usePlayActions()
  const search = useSearch({ strict: false }) as { q?: string }
  const [query, setQuery] = useState(search.q ?? '')
  const [genre, setGenre] = useState('الكل')
  const [playError, setPlayError] = useState('')
  const booksQuery = useQuery({ queryKey: ['books'], queryFn: fetchBooks })

  useEffect(() => {
    if (typeof search.q === 'string') setQuery(search.q)
  }, [search.q])

  const books = booksQuery.data ?? []
  const genres = useMemo(() => {
    const set = new Set<string>()
    for (const book of books) for (const item of bookGenres(book)) set.add(item)
    return ['الكل', ...Array.from(set)]
  }, [books])

  const filtered = useMemo(() => {
    return books.filter((book) => {
      if (genre !== 'الكل' && !bookGenres(book).includes(genre)) return false
      if (!query.trim()) return true
      const haystack = [book.title, bookAuthors(book), book.narrators?.name ?? '', book.description].join(' ')
      return arabicIncludes(haystack, query)
    })
  }, [books, query, genre])

  async function startBook(book: NonNullable<typeof books>[number]) {
    setPlayError('')
    try {
      await playBook(book)
    } catch (err) {
      setPlayError(err instanceof Error ? err.message : 'تعذر تشغيل الكتاب')
    }
  }

  if (booksQuery.isLoading) return <LoadingState />
  if (booksQuery.isError) return <ErrorState message="تعذر تحميل المكتبة" onRetry={() => void booksQuery.refetch()} />

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="mb-1.5 text-[11px] font-semibold text-accent-text">المكتبة</p>
          <h1 className="m-0 font-display text-[clamp(24px,2.6vw,34px)] leading-tight text-balance">استكشف</h1>
        </div>
      </div>

      <div className="flex min-h-12 items-center gap-2.5 rounded-full border border-border bg-card px-4 text-muted-foreground max-md:sticky max-md:top-[72px] max-md:z-[15] max-md:bg-card/95 max-md:backdrop-blur-md">
        <Search size={18} aria-hidden="true" />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="ابحث بعنوان، مؤلف، أو راوي…"
          aria-label="بحث في الكتب"
          className="h-auto rounded-full border-0 bg-transparent px-0 py-0 focus-visible:ring-0"
        />
      </div>

      {genres.length > 1 && <GenreChips items={genres} value={genre} onChange={setGenre} />}

      <FormError message={playError} />

      <SectionHead title="النتائج" meta={`${filtered.length} كتاب`} />
      {filtered.length ? <BookGrid books={filtered} onPlay={(book) => void startBook(book)} /> : <EmptyState title="مفيش نتائج" note="جرّب كلمة تانية أو غيّر التصنيف." />}
    </div>
  )
}
