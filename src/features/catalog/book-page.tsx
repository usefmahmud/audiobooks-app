import { useMemo, useState } from 'react'
import { Link, useParams } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Bookmark, Heart, Play, Trash2 } from 'lucide-react'
import {
  addBookmark,
  deleteBookmark,
  fetchBook,
  fetchBookmarks,
  fetchChapters,
  fetchFavorites,
  fetchUserProgressForBook,
  toggleFavorite,
} from '@/shared/lib/api'
import { useAuth } from '@/features/auth/auth-provider'
import { bookAuthors, bookGenres, formatDuration, formatLongDuration } from '@/shared/lib/format'
import { usePlayActions } from '@/features/player/player-actions'
import { CoverArt } from '@/features/catalog/cover-art'
import { ErrorState, LoadingState } from '@/features/catalog/states'
import { usePlayer } from '@/features/player/player-provider'

export function BookPage() {
  const { slug } = useParams({ strict: false }) as { slug: string }
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const { playBook } = usePlayActions()
  const { current, currentTime } = usePlayer()
  const [error, setError] = useState('')
  const [favoriteBusy, setFavoriteBusy] = useState(false)
  const [bookmarkNote, setBookmarkNote] = useState('')
  const [bookmarkState, setBookmarkState] = useState('')
  const [deletingBookmarkId, setDeletingBookmarkId] = useState<string | null>(null)

  const bookQuery = useQuery({ queryKey: ['book', slug], queryFn: () => fetchBook(slug) })
  const book = bookQuery.data
  const chaptersQuery = useQuery({
    queryKey: ['chapters', book?.id],
    queryFn: () => fetchChapters(book!.id),
    enabled: Boolean(book),
  })
  const progressQuery = useQuery({
    queryKey: ['book-progress', user?.id, book?.id],
    queryFn: () => fetchUserProgressForBook(user!.id, book!.id),
    enabled: Boolean(user && book),
  })
  const favoritesQuery = useQuery({
    queryKey: ['favorites', user?.id],
    queryFn: () => fetchFavorites(user!.id),
    enabled: Boolean(user),
  })
  const bookmarksQuery = useQuery({
    queryKey: ['bookmarks', user?.id],
    queryFn: () => fetchBookmarks(user!.id),
    enabled: Boolean(user),
  })

  const chapters = chaptersQuery.data ?? []
  const latestProgress = useMemo(() => progressQuery.data?.[0] ?? null, [progressQuery.data])
  const isFavorite = Boolean(favoritesQuery.data?.some((row) => row.book_id === book?.id))
  const bookBookmarks = useMemo(
    () => (bookmarksQuery.data ?? []).filter((row) => row.chapters?.book_id === book?.id),
    [bookmarksQuery.data, book?.id],
  )
  const totalDuration = useMemo(() => chapters.reduce((sum, chapter) => sum + (chapter.duration_sec ?? 0), 0), [chapters])
  const currentChapterId = current && current.bookId === book?.id ? current.chapterId : undefined
  const activeChapter = latestProgress?.chapter_id
  const bookmarkChapterId = currentChapterId ?? activeChapter ?? chapters[0]?.id
  const bookmarkPosition =
    bookmarkChapterId && bookmarkChapterId === currentChapterId
      ? currentTime
      : bookmarkChapterId && bookmarkChapterId === activeChapter
        ? latestProgress?.position_sec ?? 0
        : 0

  async function startFrom(chapterId?: string, startAt = 0) {
    if (!book) return
    setError('')
    try {
      await playBook(book, chapterId, startAt)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تشغيل الكتاب')
    }
  }

  async function onFavorite() {
    if (!book) return
    if (!user) {
      window.location.assign(`/signin?next=${encodeURIComponent(location.pathname)}`)
      return
    }
    setFavoriteBusy(true)
    try {
      await toggleFavorite(user.id, book.id, isFavorite)
      await queryClient.invalidateQueries({ queryKey: ['favorites', user.id] })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث المفضلة')
    } finally {
      setFavoriteBusy(false)
    }
  }

  async function onBookmark() {
    if (!user || !book) {
      window.location.assign(`/signin?next=${encodeURIComponent(location.pathname)}`)
      return
    }
    if (!bookmarkChapterId) return
    try {
      await addBookmark({ userId: user.id, chapterId: bookmarkChapterId, positionSec: bookmarkPosition, note: bookmarkNote.trim() })
      setBookmarkState('اتحفظت العلامة.')
      setBookmarkNote('')
      await queryClient.invalidateQueries({ queryKey: ['bookmarks', user.id] })
    } catch (err) {
      setBookmarkState(err instanceof Error ? err.message : 'تعذر حفظ العلامة')
    }
  }

  async function onDeleteBookmark(bookmarkId: string) {
    if (!user) return
    setDeletingBookmarkId(bookmarkId)
    try {
      await deleteBookmark(user.id, bookmarkId)
      await queryClient.invalidateQueries({ queryKey: ['bookmarks', user.id] })
    } catch (err) {
      setBookmarkState(err instanceof Error ? err.message : 'تعذر حذف العلامة')
    } finally {
      setDeletingBookmarkId(null)
    }
  }

  if (bookQuery.isLoading) return <LoadingState />
  if (bookQuery.isError || !book) {
    return <ErrorState message={bookQuery.error instanceof Error ? bookQuery.error.message : 'تعذر تحميل الكتاب'} onRetry={() => void bookQuery.refetch()} />
  }

  return (
    <div className="book-page">
      <Link to="/" className="back-link"><ArrowRight size={17} /> الرئيسية</Link>

      <section className="book-hero">
        <CoverArt title={book.title} coverPath={book.cover_path} className="book-hero-cover" />
        <div className="book-hero-copy">
          <p className="eyebrow">{bookGenres(book).join(' · ') || 'كتب صوتية'}</p>
          <h1>{book.title}</h1>
          <p className="book-byline">
            {bookAuthors(book)}
            {book.narrators?.name ? ` · بصوت ${book.narrators.name}` : ''}
          </p>
          <p className="book-facts">{chapters.length} فصول{totalDuration ? ` · ${formatLongDuration(totalDuration)}` : ''}</p>
          <p className="book-description">{book.description}</p>
          <div className="book-actions">
            <button type="button" className="primary-btn" onClick={() => void startFrom(activeChapter, latestProgress?.position_sec ?? 0)} disabled={!chapters.length}>
              <Play size={17} fill="currentColor" />
              {latestProgress ? `أكمل ${chapters.find((c) => c.id === activeChapter)?.title || 'الاستماع'}` : 'ابدأ الاستماع'}
            </button>
            <button type="button" className={`secondary-btn ${isFavorite ? 'is-favorite' : ''}`} onClick={() => void onFavorite()} disabled={favoriteBusy}>
              <Heart size={17} fill={isFavorite ? 'currentColor' : 'none'} />
              {isFavorite ? 'في المفضلة' : 'المفضلة'}
            </button>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
        </div>
      </section>

      <section className="book-chapters">
        <div className="section-head"><h2>الفصول</h2><span className="muted-line">{chapters.length} فصول</span></div>
        {chaptersQuery.isLoading ? <LoadingState /> : (
          <ol className="chapter-list">
            {chapters.map((chapter) => (
              <li key={chapter.id} className={`chapter-row ${currentChapterId === chapter.id ? 'is-current' : ''}`}>
                <span className="chapter-index">{chapter.position}</span>
                <div className="chapter-copy">
                  <strong>{chapter.title}</strong>
                  <span>{formatDuration(chapter.duration_sec)}</span>
                </div>
                <button type="button" className="chapter-play" onClick={() => void startFrom(chapter.id)} aria-label={`تشغيل ${chapter.title}`}>
                  <Play size={16} fill="currentColor" />
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>

      {user && (
        <section className="book-bookmarks">
          <div className="section-head"><h2>علاماتك المحفوظة</h2><span className="muted-line">{bookBookmarks.length}</span></div>
          <div className="bookmark-add-row">
            <input value={bookmarkNote} onChange={(event) => setBookmarkNote(event.target.value)} placeholder="ملاحظة على لحظة…" aria-label="ملاحظة العلامة" />
            <button type="button" className="secondary-btn" onClick={() => void onBookmark()}><Bookmark size={16} /> حفظ</button>
          </div>
          {bookmarkState && <p className="muted-line">{bookmarkState}</p>}
          {bookBookmarks.length > 0 ? (
            <ul className="bookmark-list">
              {bookBookmarks.map((bookmark) => (
                <li key={bookmark.id} className="library-bookmark-row">
                  <button type="button" onClick={() => void startFrom(bookmark.chapter_id, bookmark.position_sec)}>
                    <span>{formatDuration(bookmark.position_sec)}</span>
                    <strong>{bookmark.chapters?.title}</strong>
                    {bookmark.note && <em>{bookmark.note}</em>}
                    <Play size={14} />
                  </button>
                  <button
                    type="button"
                    className="bookmark-delete"
                    onClick={() => void onDeleteBookmark(bookmark.id)}
                    disabled={deletingBookmarkId === bookmark.id}
                    aria-label={`حذف علامة ${bookmark.chapters?.title ?? ''}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="muted-line">لسه مفيش علامات في الكتاب ده.</p>}
        </section>
      )}
    </div>
  )
}
