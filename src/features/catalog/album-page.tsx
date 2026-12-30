import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Play } from 'lucide-react'
import { fetchAlbum, fetchChapters } from '@/services/api'
import { useAuth } from '@/features/auth'
import { usePlayer } from '@/features/player'
import { chaptersToQueue } from '@/features/player'
import { bookAuthors, countLabel } from '@/utils/format'
import { CoverArt, ErrorState, LoadingState } from '@/components'
import { Button } from '@/components/ui/button'
import { track } from '@/features/analytics'

export function AlbumPage() {
  const { slug } = useParams({ strict: false }) as { slug: string }
  const { user } = useAuth()
  const { playQueue } = usePlayer()
  const [error, setError] = useState('')
  const albumQuery = useQuery({ queryKey: ['album', slug], queryFn: () => fetchAlbum(slug) })
  const album = albumQuery.data
  const books = (album?.album_books ?? []).map((row) => row.books).filter(Boolean)
  const trackedAlbumId = useRef<string | null>(null)
  useEffect(() => {
    if (!album || trackedAlbumId.current === album.id) return
    trackedAlbumId.current = album.id
    track('album_opened', { album_id: album.id, slug: album.slug, title: album.title, books: books.length })
  }, [album, books.length])

  function requireUser() {
    if (user) return true
    window.location.assign(`/signin?next=${encodeURIComponent(location.pathname)}`)
    return false
  }

  async function playAlbum() {
    if (!album || !requireUser()) return
    setError('')
    try {
      const parts = await Promise.all(books.map(async (book) => {
        const chapters = await fetchChapters(book!.id)
        return chaptersToQueue(book!, chapters)
      }))
      const queue = parts.flat()
      if (queue.length) {
        track('album_play_clicked', { album_id: album.id, chapters: queue.length })
        playQueue(queue, 0)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تشغيل الألبوم')
    }
  }

  async function playBook(book: NonNullable<typeof books>[number]) {
    if (!book || !requireUser()) return
    setError('')
    try {
      const chapters = await fetchChapters(book.id)
      track('album_book_play_clicked', { album_id: album?.id ?? '', book_id: book.id })
      playQueue(chaptersToQueue(book, chapters), 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تشغيل الكتاب')
    }
  }

  if (albumQuery.isLoading) return <LoadingState />
  if (albumQuery.isError || !album) return <ErrorState message="تعذر تحميل الألبوم" onRetry={() => void albumQuery.refetch()} />

  return (
    <div className="flex flex-col gap-5">
      <Link to="/" className="mb-0 inline-flex min-h-11 w-fit items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground">
        <ArrowRight size={17} /> الرئيسية
      </Link>

      <section className="grid grid-cols-[100px_minmax(0,1fr)] items-start gap-3.5 rounded-[var(--radius-lg)] border border-border bg-card p-4 md:flex md:gap-6 md:p-6">
        <CoverArt title={album.title} coverPath={album.cover_path} priority className="w-full rounded-[14px] shadow-[var(--shadow-soft)] md:w-[clamp(150px,22vw,230px)] md:flex-none" />
        <div className="min-w-0 flex-1">
          <p className="mb-1.5 text-[11px] font-semibold text-accent-text">ألبوم · {books.length} كتب</p>
          <h1 className="mb-1 mt-0 line-clamp-2 max-md:h-[56px] font-display text-[22px] leading-tight md:text-[clamp(27px,4vw,42px)]">{album.title}</h1>
          <p className="m-0 line-clamp-2 max-w-[56ch] text-xs leading-relaxed text-muted-foreground max-md:h-[40px] md:text-sm">{album.description}</p>
          <div className="mt-3 flex flex-wrap gap-2 md:mt-4">
            <Button type="button" className="h-11 flex-1 px-4 text-xs md:flex-none md:px-5 md:text-sm" onClick={() => void playAlbum()} disabled={!books.length}>
              <Play size={17} fill="currentColor" /> شغّل الألبوم
            </Button>
          </div>
          {error && <p role="alert" className="mt-3 rounded-[var(--radius-sm)] bg-red-500/15 px-3 py-2.5 text-xs text-foreground">{error}</p>}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="m-0 font-display text-[19px] font-bold leading-[1.3]">كتب الألبوم</h2>
          <span className="text-xs text-muted-foreground">{countLabel(books.length, { one: 'كتاب واحد', two: 'كتابان', few: '{n} كتب', many: '{n} كتابًا' })}</span>
        </div>
        {books.length ? (
          <div className="flex flex-col gap-2">
            {books.map((book, index) => book && (
              <article key={book.id} className="group relative flex items-center gap-2.5 rounded-[14px] border border-border bg-card p-2.5 transition-colors active:bg-surface-raised md:gap-3.5 md:p-3">
                <span className="grid size-8 flex-none place-items-center rounded-full bg-surface-raised text-[11px] font-semibold text-muted-foreground" aria-hidden="true">{index + 1}</span>
                <div className="aspect-[3/4.2] w-12 flex-none overflow-hidden rounded-md">
                  <CoverArt title={book.title} coverPath={book.cover_path} showTitle={false} className="h-full w-full" />
                </div>
                <div className="pointer-events-none min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">{book.title}</span>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{bookAuthors(book)}</p>
                </div>
                <button
                  type="button"
                  className="z-[2] grid size-11 flex-none place-items-center rounded-full bg-surface-raised text-foreground transition-colors hover:bg-primary hover:text-primary-foreground active:scale-95"
                  onClick={() => void playBook(book)}
                  aria-label={`تشغيل ${book.title}`}
                >
                  <Play size={16} fill="currentColor" />
                </button>
                <Link
                  to="/books/$slug"
                  params={{ slug: book.slug }}
                  aria-label={`افتح ${book.title}`}
                  className="absolute inset-0 z-[1] rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                />
              </article>
            ))}
          </div>
        ) : <p className="m-0 text-xs text-muted-foreground">الألبوم فاضي لسه.</p>}
      </section>
    </div>
  )
}
