import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Play, Sparkles } from 'lucide-react'
import { fetchAlbums, fetchBooks, fetchFeaturedBook, fetchProgress } from '@/shared/lib/api'
import { useAuth } from '@/features/auth/auth-provider'
import { usePlayActions } from '@/features/player/player-actions'
import { bookGenres, formatDuration } from '@/shared/lib/format'
import { BookGrid } from '@/features/catalog/book-card'
import { CoverArt } from '@/features/catalog/cover-art'
import { ErrorState, LoadingState } from '@/features/catalog/states'
import type { Book } from '@/shared/lib/types'
export function HomePage() {
  const { user, profile } = useAuth()
  const { playBook, playBookBySlug } = usePlayActions()
  const [activeGenre, setActiveGenre] = useState('الكل')
  const [playing, setPlaying] = useState<string | null>(null)
  const [playError, setPlayError] = useState('')

  const booksQuery = useQuery({ queryKey: ['books'], queryFn: fetchBooks })
  const albumsQuery = useQuery({ queryKey: ['albums'], queryFn: fetchAlbums })
  const featuredQuery = useQuery({ queryKey: ['featured-book'], queryFn: fetchFeaturedBook })
  const progressQuery = useQuery({
    queryKey: ['progress', user?.id],
    queryFn: () => fetchProgress(user!.id),
    enabled: Boolean(user),
  })

  const books = booksQuery.data ?? []
  const albums = albumsQuery.data ?? []
  const featured = featuredQuery.data ?? books[0] ?? null
  const genres = useMemo(() => {
    const set = new Set<string>()
    for (const book of books) for (const genre of bookGenres(book)) set.add(genre)
    return ['الكل', ...Array.from(set)]
  }, [books])

  const visibleBooks = useMemo(() => {
    if (activeGenre === 'الكل') return books
    return books.filter((book) => bookGenres(book).includes(activeGenre))
  }, [books, activeGenre])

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
    <div className="home-page">
      <div className="home-heading">
        <div>
          <p className="eyebrow">صباح الخير{profile?.name ? `، ${profile.name}` : ''}</p>
          <h1>حكايات ترافقك في طريق العودة</h1>
        </div>
        <span className="home-mark" aria-hidden="true"><Sparkles size={18} /></span>
      </div>

      {featured && (
        <section className="hero-banner" aria-labelledby="featured-title">
          <div className="hero-copy">
            <span className="hero-label">مختار لك</span>
            <h2 id="featured-title">{featured.title}</h2>
            <p>{featured.description}</p>
            <div className="hero-actions">
              <button type="button" className="hero-btn" onClick={() => void startBook(featured)} disabled={playing === featured.id}>
                <Play size={17} fill="currentColor" />
                {playing === featured.id ? 'جارٍ التجهيز…' : 'ابدأ الاستماع'}
              </button>
              <Link to="/books/$slug" params={{ slug: featured.slug }} className="hero-link">تفاصيل الكتاب</Link>
            </div>
          </div>
          <Link to="/books/$slug" params={{ slug: featured.slug }} className="hero-cover-link" aria-label={`افتح ${featured.title}`}>
            <CoverArt title={featured.title} coverPath={featured.cover_path} className="hero-cover" />
          </Link>
        </section>
      )}

      {playError && <p className="form-error" role="alert">{playError}</p>}

      <div className="genre-chips" role="tablist" aria-label="التصنيفات">
        {genres.map((genre) => (
          <button
            key={genre}
            type="button"
            role="tab"
            aria-selected={activeGenre === genre}
            className={`genre-chip ${activeGenre === genre ? 'is-active' : ''}`}
            onClick={() => setActiveGenre(genre)}
          >
            {genre}
          </button>
        ))}
      </div>

      {continueRows.length > 0 && (
        <section className="home-section">
          <div className="section-head"><h2>أكمل الاستماع</h2></div>
          <div className="continue-grid">
            {continueRows.map((row) => {
              const chapter = row.chapters!
              const book = chapter.books!
              const total = chapter.duration_sec ?? row.position_sec
              const percent = Math.min(100, (row.position_sec / Math.max(total, 1)) * 100)
              return (
                <article key={row.chapter_id} className="continue-card">
                  <Link to="/books/$slug" params={{ slug: book.slug }} className="continue-cover-link">
                    <CoverArt title={book.title} coverPath={book.cover_path} className="continue-cover" />
                  </Link>
                  <div className="continue-body">
                    <Link to="/books/$slug" params={{ slug: book.slug }} className="continue-title">{book.title}</Link>
                    <p>
                      {chapter.title} · <span dir="ltr">{formatDuration(row.position_sec)} / {formatDuration(chapter.duration_sec)}</span>
                    </p>
                    <div className="progress-track" aria-label={`تقدم ${book.title}`}><span style={{ width: `${percent}%` }} /></div>
                  </div>
                  <button type="button" className="continue-play" onClick={() => void resumeRow(row)} aria-label={`أكمل ${book.title}`}>
                    <Play size={17} fill="currentColor" />
                  </button>
                </article>
              )
            })}
          </div>
        </section>
      )}

      <section className="home-section">
        <div className="section-head">
          <h2>كتب جديدة</h2>
          <Link to="/explore" className="section-link">عرض الكل</Link>
        </div>
        {visibleBooks.length ? <BookGrid books={visibleBooks} onPlay={(book) => void startBook(book)} /> : <p className="muted-line">مفيش كتب في التصنيف ده لسه.</p>}
      </section>

      {albums.length > 0 && (
        <section className="home-section">
          <div className="section-head">
            <h2>ألبومات مختارة</h2>
            <Link to="/explore" className="section-link">عرض الكل</Link>
          </div>
          <div className="album-grid">
            {albums.map((album) => {
              const count = album.album_books?.length ?? 0
              return (
                <Link key={album.id} to="/albums/$slug" params={{ slug: album.slug }} className="album-card">
                  <CoverArt title={album.title} coverPath={album.cover_path} className="album-cover" />
                  <div>
                    <strong>{album.title}</strong>
                    <p>{count} {count === 1 ? 'كتاب' : 'كتب'}</p>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {!user && (
        <section className="home-cta">
          <div>
            <p className="eyebrow">مكتبتك الصوتية</p>
            <h2>سجّل دخولك عشان تحفظ مكانك وترجع تكمل من أي جهاز.</h2>
          </div>
          <Link to="/signin" className="primary-btn">ابدأ الآن</Link>
        </section>
      )}
    </div>
  )
}
