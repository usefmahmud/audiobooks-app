import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { useSearch } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { fetchBooks } from '@/libs/api'
import { bookAuthors, bookGenres } from '@/libs/domain/format'
import { arabicIncludes } from '@/libs/domain/search/normalize-arabic'
import { usePlayActions } from '@/features/player'
import { BookGrid } from '@/shared-features/catalog-ui'
import { EmptyState, ErrorState, LoadingState } from '@/shared-features/catalog-ui'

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
    <div className="explore-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">المكتبة</p>
          <h1>استكشف</h1>
        </div>
      </div>

      <div className="explore-search">
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="ابحث بعنوان، مؤلف، أو راوي…"
          aria-label="بحث في الكتب"
        />
      </div>

      {genres.length > 1 && (
        <div className="genre-chips" role="tablist" aria-label="التصنيفات">
          {genres.map((item) => (
            <button key={item} type="button" role="tab" aria-selected={genre === item} className={`genre-chip ${genre === item ? 'is-active' : ''}`} onClick={() => setGenre(item)}>
              {item}
            </button>
          ))}
        </div>
      )}

      {playError && <p className="form-error" role="alert">{playError}</p>}

      <div className="section-head">
        <h2>النتائج</h2>
        <span className="muted-line">{filtered.length} كتاب</span>
      </div>
      {filtered.length ? <BookGrid books={filtered} onPlay={(book) => void startBook(book)} /> : <EmptyState title="مفيش نتائج" note="جرّب كلمة تانية أو غيّر التصنيف." />}
    </div>
  )
}
