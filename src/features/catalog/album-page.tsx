import { useState } from 'react'
import { Link, useParams } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Play } from 'lucide-react'
import { fetchAlbum, fetchChapters } from '@/shared/lib/api'
import { useAuth } from '@/features/auth/auth-provider'
import { usePlayer } from '@/features/player/player-provider'
import { chaptersToQueue } from '@/features/player/player-actions'
import { bookAuthors } from '@/shared/lib/format'
import { CoverArt } from '@/features/catalog/cover-art'
import { ErrorState, LoadingState } from '@/features/catalog/states'

export function AlbumPage() {
  const { slug } = useParams({ strict: false }) as { slug: string }
  const { user } = useAuth()
  const { playQueue } = usePlayer()
  const [error, setError] = useState('')
  const albumQuery = useQuery({ queryKey: ['album', slug], queryFn: () => fetchAlbum(slug) })
  const album = albumQuery.data
  const books = (album?.album_books ?? []).map((row) => row.books).filter(Boolean)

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
      if (queue.length) playQueue(queue, 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تشغيل الألبوم')
    }
  }

  async function playBook(book: NonNullable<typeof books>[number]) {
    if (!book || !requireUser()) return
    setError('')
    try {
      const chapters = await fetchChapters(book.id)
      playQueue(chaptersToQueue(book, chapters), 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تشغيل الكتاب')
    }
  }

  if (albumQuery.isLoading) return <LoadingState />
  if (albumQuery.isError || !album) return <ErrorState message="تعذر تحميل الألبوم" onRetry={() => void albumQuery.refetch()} />

  const totalChapters = books.length

  return (
    <div className="album-page">
      <Link to="/" className="back-link"><ArrowRight size={17} /> الرئيسية</Link>
      <section className="album-hero">
        <CoverArt title={album.title} coverPath={album.cover_path} className="album-hero-cover" />
        <div className="album-hero-copy">
          <p className="eyebrow">ألبوم · {books.length} كتب</p>
          <h1>{album.title}</h1>
          <p>{album.description}</p>
          <div className="book-actions">
            <button type="button" className="primary-btn" onClick={() => void playAlbum()} disabled={!books.length}>
              <Play size={17} fill="currentColor" /> شغّل الألبوم
            </button>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
        </div>
      </section>

      <section className="album-books">
        <div className="section-head"><h2>كتب الألبوم</h2><span className="muted-line">{totalChapters} كتب</span></div>
        {books.length ? (
          <div className="album-book-list">
            {books.map((book, index) => book && (
              <article key={book.id} className="album-book-row">
                <span className="chapter-index">{index + 1}</span>
                <Link to="/books/$slug" params={{ slug: book.slug }} className="album-book-cover">
                  <CoverArt title={book.title} coverPath={book.cover_path} />
                </Link>
                <div className="album-book-copy">
                  <Link to="/books/$slug" params={{ slug: book.slug }} className="book-card-title">{book.title}</Link>
                  <p>{bookAuthors(book)}</p>
                </div>
                <button type="button" className="chapter-play" onClick={() => void playBook(book)} aria-label={`تشغيل ${book.title}`}>
                  <Play size={16} fill="currentColor" />
                </button>
              </article>
            ))}
          </div>
        ) : <p className="muted-line">الألبوم فاضي لسه.</p>}
      </section>
    </div>
  )
}
