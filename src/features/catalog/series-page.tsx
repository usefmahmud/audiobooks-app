import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ListMusic, Play } from 'lucide-react'
import { fetchSeries } from '@/services/api'
import { useAuth } from '@/features/auth'
import { usePlayer } from '@/features/player'
import { chaptersToQueue } from '@/features/player'
import { fetchChapters } from '@/services/api'
import { bookAuthors, countLabel } from '@/utils/format'
import { CoverArt, ErrorState, LoadingState } from '@/components'
import { track } from '@/features/analytics'

export function SeriesPage() {
  const { slug } = useParams({ strict: false }) as { slug: string }
  const { user } = useAuth()
  const { playQueue } = usePlayer()
  const [error, setError] = useState('')
  const seriesQuery = useQuery({ queryKey: ['series', slug], queryFn: () => fetchSeries(slug) })
  const series = seriesQuery.data
  const books = (series?.book_series ?? []).map((row) => row.books).filter((book): book is NonNullable<typeof book> => Boolean(book))
  const trackedId = useRef<string | null>(null)
  useEffect(() => {
    if (!series || trackedId.current === series.id) return
    trackedId.current = series.id
    track('series_opened', { series_id: series.id, slug: series.slug, books: books.length })
  }, [series, books.length])

  function requireUser() {
    if (user) return true
    window.location.assign(`/signin?next=${encodeURIComponent(location.pathname)}`)
    return false
  }

  async function playBook(book: NonNullable<typeof books>[number]) {
    if (!book || !requireUser()) return
    setError('')
    try {
      const chapters = await fetchChapters(book.id)
      track('series_book_play_clicked', { series_id: series?.id ?? '', book_id: book.id })
      playQueue(chaptersToQueue(book, chapters), 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تشغيل الكتاب')
    }
  }

  if (seriesQuery.isLoading) return <LoadingState />
  if (seriesQuery.isError || !series) return <ErrorState message="تعذر تحميل السلسلة" onRetry={() => void seriesQuery.refetch()} />

  return (
    <div className="flex flex-col gap-5">
      <Link to="/" className="mb-0 inline-flex min-h-11 w-fit items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground">
        <ArrowRight size={17} /> الرئيسية
      </Link>

      <section className="grid grid-cols-[100px_minmax(0,1fr)] items-start gap-3.5 rounded-[var(--radius-lg)] border border-border bg-card p-4 md:flex md:gap-6 md:p-6">
        <CoverArt title={series.title} coverPath={series.cover_path} priority className="w-full rounded-[14px] shadow-[var(--shadow-soft)] md:w-[clamp(150px,22vw,230px)] md:flex-none" />
        <div className="min-w-0 flex-1">
          <p className="mb-1.5 text-[11px] font-semibold text-accent-text">سلسلة · {books.length} كتب</p>
          <h1 className="mb-1 mt-0 line-clamp-2 max-md:h-[56px] font-display text-[22px] leading-tight md:text-[clamp(27px,4vw,42px)]">{series.title}</h1>
          <p className="m-0 line-clamp-2 max-w-[56ch] text-xs leading-relaxed text-muted-foreground max-md:h-[40px] md:text-sm">{series.description}</p>
        </div>
      </section>

      {error && <p role="alert" className="m-0 rounded-[var(--radius-sm)] bg-red-500/15 px-3 py-2.5 text-xs text-foreground">{error}</p>}

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="m-0 font-display text-[19px] font-bold leading-[1.3]">كتب السلسلة</h2>
          <span className="text-xs text-muted-foreground">{countLabel(books.length, { one: 'كتاب واحد', two: 'كتابان', few: '{n} كتب', many: '{n} كتابًا' })}</span>
        </div>
        {books.length ? (
          <div className="flex flex-col gap-2">
            {books.map((book, index) => (
              <article key={book.id} className="group relative flex items-center gap-2.5 rounded-[14px] border border-border bg-card p-2.5 transition-colors active:bg-surface-raised md:gap-3.5 md:p-3">
                <span className="grid size-8 flex-none place-items-center rounded-full bg-surface-raised text-[11px] font-semibold text-muted-foreground" aria-hidden="true">{index + 1}</span>
                <div className="aspect-[3/4.2] w-12 flex-none overflow-hidden rounded-md">
                  <CoverArt title={book.title} coverPath={book.cover_path} showTitle={false} className="h-full w-full" />
                </div>
                <div className="pointer-events-none min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">{book.title}</span>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{bookAuthors(book)}</p>
                </div>
                <Link
                  to="/books/$slug"
                  params={{ slug: book.slug }}
                  className="grid size-10 flex-none place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:border-accent/40 hover:text-foreground"
                  aria-label={`فتح ${book.title}`}
                >
                  <ListMusic size={15} />
                </Link>
                <button
                  type="button"
                  className="z-[2] grid size-11 flex-none place-items-center rounded-full bg-surface-raised text-foreground transition-colors hover:bg-primary hover:text-primary-foreground active:scale-95"
                  onClick={() => void playBook(book)}
                  aria-label={`تشغيل ${book.title}`}
                >
                  <Play size={16} fill="currentColor" />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <p className="m-0 text-sm text-muted-foreground">لسه مفيش كتب في السلسلة دي.</p>
        )}
      </section>
    </div>
  )
}
