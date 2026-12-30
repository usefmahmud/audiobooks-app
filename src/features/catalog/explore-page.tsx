import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { Link, useRouterState } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { fetchBooks, searchBookIds } from '@/services/api'
import { bookAuthors, bookGenres, countLabel } from '@/utils/format'
import { arabicIncludes } from '@/utils/normalize-arabic'
import { usePlayActions } from '@/features/player'
import { BookGrid, EmptyState, ErrorState, LoadingState } from '@/components'
import { Input } from '@/components/ui/input'
import { FormError, GenreChips, SectionHead } from '@/features/catalog/catalog-ui'
import { track } from '@/features/analytics'

export function ExplorePage() {
  const { playBook } = usePlayActions()
  const q = useRouterState({ select: (state) => (state.location.search as { q?: string }).q ?? '' })
  const [query, setQuery] = useState(q)
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('asdaa-recent-searches') || '[]') as unknown
      return Array.isArray(saved) ? saved.filter((item): item is string => typeof item === 'string').slice(0, 5) : []
    } catch {
      return []
    }
  })
  const [genre, setGenre] = useState('الكل')
  const [authorFilter, setAuthorFilter] = useState('الكل')
  const [narratorFilter, setNarratorFilter] = useState('الكل')
  const [sort, setSort] = useState<'newest' | 'oldest' | 'title'>('newest')
  const [playError, setPlayError] = useState('')
  const lastSearchRef = useRef('')
  const booksQuery = useQuery({ queryKey: ['books'], queryFn: fetchBooks })
  const deferredQuery = useDeferredValue(query.trim())
  const serverSearchQuery = useQuery({
    queryKey: ['search-books', deferredQuery, genre, authorFilter, narratorFilter, sort],
    queryFn: () => searchBookIds({
      search: deferredQuery,
      genre: genre === 'الكل' ? null : genre,
      author: authorFilter === 'الكل' ? null : authorFilter,
      narrator: narratorFilter === 'الكل' ? null : narratorFilter,
      sort,
    }),
    enabled: deferredQuery.length >= 2,
  })

  useEffect(() => {
    setQuery(q)
  }, [q])

  const books = booksQuery.data ?? []
  const genres = useMemo(() => {
    const set = new Set<string>()
    for (const book of books) for (const item of bookGenres(book)) set.add(item)
    return ['الكل', ...Array.from(set)]
  }, [books])

  const authors = useMemo(() => {
    const set = new Set<string>()
    for (const book of books) if (book.authors?.name) set.add(book.authors.name)
    return ['الكل', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'))]
  }, [books])

  const narrators = useMemo(() => {
    const set = new Set<string>()
    for (const book of books) if (book.narrators?.name) set.add(book.narrators.name)
    return ['الكل', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'))]
  }, [books])

  const filtered = useMemo(() => {
    const result = books.filter((book) => {
      if (genre !== 'الكل' && !bookGenres(book).includes(genre)) return false
      if (authorFilter !== 'الكل' && book.authors?.name !== authorFilter) return false
      if (narratorFilter !== 'الكل' && book.narrators?.name !== narratorFilter) return false
      if (!query.trim()) return true
      const haystack = [book.title, bookAuthors(book), book.narrators?.name ?? '', book.description].join(' ')
      return arabicIncludes(haystack, query)
    })
    if (sort === 'oldest') return [...result].sort((a, b) => (a.published_at ?? '').localeCompare(b.published_at ?? ''))
    if (sort === 'title') return [...result].sort((a, b) => a.title.localeCompare(b.title, 'ar'))
    return [...result].sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? ''))
  }, [books, query, genre, authorFilter, narratorFilter, sort])

  const serverFiltered = useMemo(() => {
    if (deferredQuery.length < 2 || deferredQuery !== query.trim() || !serverSearchQuery.data) return filtered
    const order = new Map(serverSearchQuery.data.map((id, index) => [id, index]))
    return filtered.filter((book) => order.has(book.id)).sort((a, b) => order.get(a.id)! - order.get(b.id)!)
  }, [filtered, deferredQuery, query, serverSearchQuery.data])

  useEffect(() => {
    const term = query.trim()
    if (term.length < 2 || term === lastSearchRef.current) return
    const timer = window.setTimeout(() => {
      lastSearchRef.current = term
      setRecentSearches((previous) => {
        const next = [term, ...previous.filter((item) => item !== term)].slice(0, 5)
        try { localStorage.setItem('asdaa-recent-searches', JSON.stringify(next)) } catch { /* storage unavailable */ }
        return next
      })
      track('search_performed', {
        query: term.slice(0, 80),
        results: filtered.length,
        genre: genre === 'الكل' ? '' : genre,
        author: authorFilter === 'الكل' ? '' : authorFilter,
        narrator: narratorFilter === 'الكل' ? '' : narratorFilter,
        sort,
      })
    }, 700)
    return () => window.clearTimeout(timer)
  }, [query, filtered.length, genre, authorFilter, narratorFilter, sort])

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
        <div className="flex shrink-0 gap-1.5">
          <Link to="/authors" className="inline-flex min-h-10 items-center rounded-full border border-border bg-card px-3 text-[11px] text-muted-foreground transition-colors hover:text-foreground">المؤلفون</Link>
          <Link to="/narrators" className="inline-flex min-h-10 items-center rounded-full border border-border bg-card px-3 text-[11px] text-muted-foreground transition-colors hover:text-foreground">الرواة</Link>
          <Link to="/collections" className="inline-flex min-h-10 items-center rounded-full border border-border bg-card px-3 text-[11px] text-muted-foreground transition-colors hover:text-foreground">مجموعات</Link>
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
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          className="h-11 min-w-0 rounded-full border-0 bg-transparent px-0 py-0 focus-visible:ring-0"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} aria-label="مسح البحث" className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:text-foreground">
            <X size={16} />
          </button>
        )}
      </div>

      {!query.trim() && recentSearches.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground">آخر بحث:</span>
          {recentSearches.map((term) => (
            <button key={term} type="button" onClick={() => setQuery(term)} className="inline-flex min-h-9 items-center rounded-full border border-border bg-card px-3 text-[11px] text-foreground hover:border-accent/40">
              {term}
            </button>
          ))}
        </div>
      )}

      {genres.length > 1 && (
        <GenreChips
          items={genres}
          value={genre}
          onChange={(value) => {
            setGenre(value)
            track('filter_changed', { filter: 'genre', value })
          }}
        />
      )}

      <div className="flex flex-wrap items-center gap-2">
        {authors.length > 1 && (
          <select
            value={authorFilter}
            onChange={(event) => {
              setAuthorFilter(event.target.value)
              track('filter_changed', { filter: 'author', value: event.target.value })
            }}
            aria-label="فلترة بالمؤلف"
            className="h-11 rounded-full border border-border bg-card px-3 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {authors.map((name) => (
              <option key={name} value={name}>{name === 'الكل' ? 'كل المؤلفين' : name}</option>
            ))}
          </select>
        )}
        {narrators.length > 1 && (
          <select
            value={narratorFilter}
            onChange={(event) => {
              setNarratorFilter(event.target.value)
              track('filter_changed', { filter: 'narrator', value: event.target.value })
            }}
            aria-label="فلترة بالراوي"
            className="h-11 rounded-full border border-border bg-card px-3 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {narrators.map((name) => (
              <option key={name} value={name}>{name === 'الكل' ? 'كل الرواة' : name}</option>
            ))}
          </select>
        )}
        <select
          value={sort}
          onChange={(event) => {
            setSort(event.target.value as 'newest' | 'oldest' | 'title')
            track('filter_changed', { filter: 'sort', value: event.target.value })
          }}
          aria-label="ترتيب النتائج"
          className="h-11 rounded-full border border-border bg-card px-3 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="newest">الأحدث الأول</option>
          <option value="oldest">الأقدم الأول</option>
          <option value="title">أبجديًا</option>
        </select>
      </div>

      <FormError message={playError} />

      <SectionHead title="النتائج" meta={countLabel(serverFiltered.length, { one: 'كتاب واحد', two: 'كتابان', few: '{n} كتب', many: '{n} كتابًا' })} />
      {serverFiltered.length ? <BookGrid books={serverFiltered} onPlay={(book) => void startBook(book)} /> : <EmptyState title="مفيش نتائج" note="جرّب كلمة تانية أو غيّر التصنيف." />}
    </div>
  )
}
