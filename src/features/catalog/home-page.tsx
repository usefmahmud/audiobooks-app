import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Play } from 'lucide-react'
import { fetchAlbums, fetchBooks, fetchFeaturedBook, fetchProgress, fetchSeriesList } from '@/services/api'
import { useAuth } from '@/features/auth'
import { usePlayActions } from '@/features/player'
import { bookGenres, countLabel, formatDuration } from '@/utils/format'
import { BookGrid, CoverArt, EmptyState, ErrorState, LoadingState } from '@/components'
import { HeroCarousel } from '@/features/catalog/hero-carousel'
import { FormError, GenreChips, SectionHead } from '@/features/catalog/catalog-ui'
import type { Book } from '@/types'
import { track } from '@/features/analytics'

export function HomePage() {
  const { user, profile } = useAuth()
  const { playBook, playBookBySlug } = usePlayActions()
  const [activeGenre, setActiveGenre] = useState('الكل')
  const [playing, setPlaying] = useState<string | null>(null)
  const [playError, setPlayError] = useState('')
  const hour = new Date().getHours()
  const greeting = hour >= 5 && hour < 12 ? 'صباح الخير' : hour >= 12 && hour < 18 ? 'مساء الخير' : 'سهرة هادئة'

  const booksQuery = useQuery({ queryKey: ['books'], queryFn: fetchBooks })
  const albumsQuery = useQuery({ queryKey: ['albums'], queryFn: fetchAlbums })
  const seriesQuery = useQuery({ queryKey: ['series-list'], queryFn: fetchSeriesList })
  const featuredQuery = useQuery({ queryKey: ['featured-book'], queryFn: fetchFeaturedBook })
  const progressQuery = useQuery({
    queryKey: ['progress', user?.id],
    queryFn: () => fetchProgress(user!.id),
    enabled: Boolean(user),
  })

  const books = booksQuery.data ?? []
  const albums = albumsQuery.data ?? []
  const seriesList = seriesQuery.data ?? []
  const featured = featuredQuery.data ?? books[0] ?? null
  const heroBooks = useMemo(
    () => (featured ? [featured, ...books.filter((book) => book.id !== featured.id)] : books),
    [featured, books],
  )
  const genres = useMemo(() => {
    const set = new Set<string>()
    for (const book of books) for (const genre of bookGenres(book)) set.add(genre)
    return ['الكل', ...Array.from(set)]
  }, [books])

  const visibleBooks = useMemo(() => {
    return books.filter((book) => {
      if (featured && book.id === featured.id) return false
      if (activeGenre === 'الكل') return true
      return bookGenres(book).includes(activeGenre)
    })
  }, [books, activeGenre, featured])

  const recommendations = useMemo(() => {
    if (!user || !progressQuery.data?.length) return []
    const booksProgress = new Map<string, { total: number; completed: number }>()
    for (const row of progressQuery.data) {
      const slug = row.chapters?.books?.slug
      if (!slug) continue
      const entry = booksProgress.get(slug) ?? { total: 0, completed: 0 }
      entry.total += 1
      if (row.completed) entry.completed += 1
      booksProgress.set(slug, entry)
    }
    const finished = new Set(
      Array.from(booksProgress.entries()).filter(([, entry]) => entry.total > 0 && entry.completed === entry.total).map(([slug]) => slug),
    )
    const inProgress = new Set(
      Array.from(booksProgress.entries()).filter(([slug, entry]) => !finished.has(slug) && entry.completed < entry.total).map(([slug]) => slug),
    )
    const recentSlugs = progressQuery.data
      .slice(0, 5)
      .map((row) => row.chapters?.books?.slug)
      .filter((slug): slug is string => Boolean(slug))
    const seedBooks = recentSlugs
      .map((slug) => books.find((book) => book.slug === slug))
      .filter((book): book is Book => Boolean(book))
    if (!seedBooks.length) return []
    const authors = new Set(seedBooks.map((book) => book.authors?.name).filter((name): name is string => Boolean(name)))
    const narrators = new Set(seedBooks.map((book) => book.narrators?.name).filter((name): name is string => Boolean(name)))
    const genres = new Set(seedBooks.flatMap((book) => bookGenres(book)))
    const candidates = books.filter((book) => !finished.has(book.slug) && book.id !== featured?.id)
    const scored = candidates
      .map((book) => {
        let score = 0
        if (inProgress.has(book.slug)) score -= 1
        if (book.authors?.name && authors.has(book.authors.name)) score += 2
        if (book.narrators?.name && narrators.has(book.narrators.name)) score += 2
        score += bookGenres(book).filter((genre) => genres.has(genre)).length
        return { book, score }
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.book)
    // Metadata can be sparse in a small catalogue; fill the shelf with unseen
    // published books so the shelf still gives the listener something useful.
    if (scored.length < 6) {
      const picked = new Set(scored.map((book) => book.id))
      for (const book of candidates) {
        if (scored.length >= 6) break
        if (!picked.has(book.id)) {
          scored.push(book)
          picked.add(book.id)
        }
      }
    }
    return scored
  }, [books, featured, progressQuery.data, user])

  const recommendationImpression = useRef('')
  useEffect(() => {
    if (!recommendations.length) return
    const key = recommendations.map((book) => book.id).join(',')
    if (recommendationImpression.current === key) return
    recommendationImpression.current = key
    track('recommendation_impression', { top_book_id: recommendations[0].id, count: recommendations.length })
  }, [recommendations])

  const continueRows = useMemo(() => {
    const seen = new Set<string>()
    const rows = []
    for (const row of progressQuery.data ?? []) {
      const book = row.chapters?.books
      if (!book || seen.has(book.slug) || row.completed) continue
      seen.add(book.slug)
      rows.push(row)
      if (rows.length === 2) break
    }
    return rows
  }, [progressQuery.data])

  async function startBook(book: Book) {
    setPlayError('')
    setPlaying(book.id)
    try {
      await playBook(book)
    } catch (err) {
      setPlayError(err instanceof Error ? err.message : 'تعذر تشغيل الكتاب')
    } finally {
      setPlaying(null)
    }
  }

  async function resumeRow(row: NonNullable<typeof continueRows>[number]) {
    const book = row.chapters?.books
    if (!book) return
    try {
      await playBookBySlug(book.slug, row.chapter_id, row.position_sec)
    } catch (err) {
      setPlayError(err instanceof Error ? err.message : 'تعذر استكمال الاستماع')
    }
  }

  if (booksQuery.isLoading) return <LoadingState />
  if (booksQuery.isError) {
    return <ErrorState message={booksQuery.error instanceof Error ? booksQuery.error.message : 'تعذر تحميل المكتبة'} onRetry={() => void booksQuery.refetch()} />
  }

  return (
    <div className="flex flex-col gap-6 max-md:gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="mb-1.5 text-[11px] font-semibold text-accent-text">{greeting}{profile?.name ? `، ${profile.name}` : ''}</p>
          <h1 className="m-0 font-display text-[clamp(24px,2.6vw,34px)] leading-tight text-balance">حكايات ترافقك في طريق العودة</h1>
        </div>
      </div>

      {heroBooks.length > 0 && (
        <HeroCarousel books={heroBooks} playingId={playing} onPlay={(book) => void startBook(book)} />
      )}

      <FormError message={playError} />

      {genres.length > 1 && <GenreChips items={genres} value={activeGenre} onChange={setActiveGenre} />}

      {continueRows.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHead title="أكمل الاستماع" />
          <div className="grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-3 max-md:flex max-md:gap-3 max-md:overflow-x-auto max-md:-mx-4 max-md:snap-x max-md:snap-proximity max-md:scroll-px-4 max-md:px-4 max-md:pb-2.5 max-md:[scrollbar-width:none]">
            {continueRows.map((row) => {
              const chapter = row.chapters!
              const book = chapter.books!
              const total = chapter.duration_sec ?? row.position_sec
              const percent = Math.min(100, (row.position_sec / Math.max(total, 1)) * 100)
              return (
                <article key={row.chapter_id} className="flex items-center gap-3 rounded-[14px] bg-card p-3 max-md:flex-[0_0_86%] max-md:snap-start">
                  <Link to="/books/$slug" params={{ slug: book.slug }} className="flex-none">
                    <CoverArt title={book.title} coverPath={book.cover_path} showTitle={false} className="w-14 rounded-lg" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link to="/books/$slug" params={{ slug: book.slug }} className="flex min-h-11 items-center">
                      <span className="truncate text-[13px] font-semibold">{book.title}</span>
                    </Link>
                    <p className="mb-2 mt-0.5 flex min-w-0 items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="min-w-0 truncate">{chapter.title}</span>
                      <span className="shrink-0 tabular-nums" dir="ltr">{formatDuration(row.position_sec)} / {formatDuration(chapter.duration_sec)}</span>
                    </p>
                    <div className="h-1.5 overflow-hidden rounded-full bg-foreground/15" aria-label={`تقدم ${book.title}`}>
                      <span className="block h-full rounded-full bg-primary" style={{ width: `${percent}%`, minWidth: percent > 0 ? 4 : 0 }} />
                    </div>
                  </div>
                  <button type="button" className="grid size-11 flex-none place-items-center rounded-full bg-primary text-primary-foreground active:scale-95" onClick={() => void resumeRow(row)} aria-label={`أكمل ${book.title}`}>
                    <Play size={17} fill="currentColor" />
                  </button>
                </article>
              )
            })}
          </div>
        </section>
      )}

      {recommendations.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHead title="لأنك استمعت" />
          <BookGrid books={recommendations} layout="row" onPlay={(book) => void startBook(book)} />
        </section>
      )}

      <section className="flex flex-col gap-3">
        <SectionHead
          title="كتب جديدة"
          action={<Link to="/explore" className="-my-2 inline-flex min-h-11 items-center text-xs font-semibold text-accent-text">عرض الكل</Link>}
        />
        {visibleBooks.length ? <BookGrid books={visibleBooks} layout="row" onPlay={(book) => void startBook(book)} /> : <EmptyState title="مفيش كتب في التصنيف ده لسه." />}
      </section>

      {seriesList.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHead title="سلاسل مختارة" />
          <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3 max-md:flex max-md:gap-3 max-md:overflow-x-auto max-md:-mx-4 max-md:snap-x max-md:snap-proximity max-md:scroll-px-4 max-md:px-4 max-md:pb-2.5 max-md:[scrollbar-width:none]">
            {seriesList.map((series) => {
              const count = series.book_series?.length ?? 0
              return (
                <Link key={series.id} to="/series/$slug" params={{ slug: series.slug }} className="flex items-center gap-3 rounded-[14px] bg-card p-3 transition-transform active:scale-[0.98] max-md:flex-[0_0_78%] max-md:snap-start">
                  <CoverArt title={series.title} coverPath={series.cover_path} showTitle={false} className="w-[66px] flex-none rounded-xl" />
                  <div className="min-w-0">
                    <strong className="block truncate font-display text-sm">{series.title}</strong>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{countLabel(count, { one: 'كتاب واحد', two: 'كتابان', few: '{n} كتب', many: '{n} كتابًا' })}</p>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {albums.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHead
            title="ألبومات مختارة"
            action={<Link to="/explore" className="-my-2 inline-flex min-h-11 items-center text-xs font-semibold text-accent-text">عرض الكل</Link>}
          />
          <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3 max-md:flex max-md:gap-3 max-md:overflow-x-auto max-md:-mx-4 max-md:snap-x max-md:snap-proximity max-md:scroll-px-4 max-md:px-4 max-md:pb-2.5 max-md:[scrollbar-width:none]">
            {albums.map((album) => {
              const count = album.album_books?.length ?? 0
              return (
                <Link key={album.id} to="/albums/$slug" params={{ slug: album.slug }} className="flex items-center gap-3 rounded-[14px] bg-card p-3 transition-transform active:scale-[0.98] max-md:flex-[0_0_78%] max-md:snap-start">
                  <CoverArt title={album.title} coverPath={album.cover_path} showTitle={false} className="w-[66px] flex-none rounded-xl" />
                  <div className="min-w-0">
                    <strong className="block truncate font-display text-sm">{album.title}</strong>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{countLabel(count, { one: 'كتاب واحد', two: 'كتابان', few: '{n} كتب', many: '{n} كتابًا' })}</p>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {!user && (
        <section className="flex items-center justify-between gap-4 rounded-[var(--radius-lg)] border border-border bg-card p-5 max-md:flex-col max-md:items-start">
          <div>
            <p className="mb-1.5 text-[11px] font-semibold text-accent-text">مكتبتك الصوتية</p>
            <h2 className="m-0 max-w-[46ch] font-display text-xl leading-snug">سجّل دخولك عشان تحفظ مكانك وترجع تكمل من أي جهاز.</h2>
          </div>
          <Link to="/signin" className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground max-md:w-full">ابدأ الآن</Link>
        </section>
      )}
    </div>
  )
}
