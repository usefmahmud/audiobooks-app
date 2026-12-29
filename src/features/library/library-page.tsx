import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bookmark, Heart, Headphones, Play, Trash2 } from 'lucide-react'
import { deleteBookmark, fetchBookmarks, fetchFavorites, fetchProgress } from '@/shared/lib/api'
import { useAuth } from '@/features/auth/auth-provider'
import { usePlayActions } from '@/features/player/player-actions'
import { formatDuration } from '@/shared/lib/format'
import type { Book } from '@/shared/lib/types'
import { BookGrid } from '@/features/catalog/book-card'
import { CoverArt } from '@/features/catalog/cover-art'
import { EmptyState, ErrorState, LoadingState } from '@/features/catalog/states'

type Tab = 'continue' | 'favorites' | 'bookmarks'

export function LibraryPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const { playBookBySlug } = usePlayActions()
  const [tab, setTab] = useState<Tab>('continue')
  const [error, setError] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const progressQuery = useQuery({
    queryKey: ['progress', user?.id],
    queryFn: () => fetchProgress(user!.id),
    enabled: Boolean(user),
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

  const progress = useMemo(() => {
    const seen = new Set<string>()
    return (progressQuery.data ?? []).filter((row) => {
      const book = row.chapters?.books
      if (!book || row.completed || seen.has(book.slug)) return false
      seen.add(book.slug)
      return true
    })
  }, [progressQuery.data])
  const favorites = favoritesQuery.data ?? []
  const favoriteBooks = favorites.map((row) => row.books).filter((book): book is Book => Boolean(book))
  const bookmarks = bookmarksQuery.data ?? []

  if (!user) {
    return (
      <section className="library-guest">
        <span className="player-empty-icon" aria-hidden="true"><Headphones size={24} /></span>
        <p className="eyebrow">مكتبتي</p>
        <h1>مكتبتك مستنياك</h1>
        <p>سجّل دخولك عشان تشوف اللي كنت بتسمعه، مفضلتك، وعلاماتك.</p>
        <Link to="/signin" className="primary-btn">تسجيل الدخول</Link>
      </section>
    )
  }

  async function resume(chapterId?: string, position?: number, slug?: string) {
    if (!slug) return
    setError('')
    try {
      await playBookBySlug(slug, chapterId, position ?? 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تشغيل الحلقة')
    }
  }

  async function removeBookmark(bookmarkId: string) {
    if (!user) return
    setDeletingId(bookmarkId)
    setError('')
    try {
      await deleteBookmark(user.id, bookmarkId)
      await queryClient.invalidateQueries({ queryKey: ['bookmarks', user.id] })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف العلامة')
    } finally {
      setDeletingId(null)
    }
  }

  const tabs: { id: Tab; label: string; icon: typeof Headphones; count: number }[] = [
    { id: 'continue', label: 'أكمل الاستماع', icon: Headphones, count: progress.length },
    { id: 'favorites', label: 'المفضلة', icon: Heart, count: favorites.length },
    { id: 'bookmarks', label: 'العلامات', icon: Bookmark, count: bookmarks.length },
  ]

  return (
    <div className="library-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">حسابي</p>
          <h1>مكتبتي</h1>
        </div>
      </div>

      <div className="library-tabs" role="tablist" aria-label="مكتبتي">
        {tabs.map(({ id, label, icon: Icon, count }) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`library-tab ${tab === id ? 'is-active' : ''}`} onClick={() => setTab(id)}>
            <Icon size={16} />
            {label}
            <span>{count}</span>
          </button>
        ))}
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      {tab === 'continue' && (
        <>
          {progressQuery.isLoading ? <LoadingState /> : progressQuery.isError ? <ErrorState message="تعذر تحميل التقدم" /> : progress.length ? (
            <ul className="library-list">
              {progress.map((row) => {
                const chapter = row.chapters
                const book = chapter?.books
                if (!chapter || !book) return null
                const percent = Math.min(100, (row.position_sec / Math.max(chapter.duration_sec ?? 1, 1)) * 100)
                return (
                  <li key={row.chapter_id} className="library-row">
                    <CoverArt title={book.title} coverPath={book.cover_path} className="library-cover" />
                    <div className="library-row-copy">
                      <Link to="/books/$slug" params={{ slug: book.slug }} className="book-card-title">{book.title}</Link>
                      <p>{chapter.title} · {formatDuration(row.position_sec)} / {formatDuration(chapter.duration_sec)}</p>
                      <div className="progress-track"><span style={{ width: `${percent}%` }} /></div>
                    </div>
                    <button type="button" className="library-play" onClick={() => void resume(chapter.id, row.position_sec, book.slug)} aria-label={`أكمل ${book.title}`}>
                      <Play size={17} fill="currentColor" />
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : <EmptyState title="لسه مبدأتش" note="ابدأ أي كتاب وهتلاقي مكانك هنا." />}
        </>
      )}

      {tab === 'favorites' && (
        favoriteBooks.length ? <BookGrid books={favoriteBooks} /> : <EmptyState title="مفيش كتب في المفضلة" note="دوس على قلب في أي كتاب." />
      )}

      {tab === 'bookmarks' && (
        bookmarks.length ? (
          <ul className="bookmark-list library-bookmarks">
            {bookmarks.map((bookmark) => {
              const chapter = bookmark.chapters
              const book = chapter?.books
              if (!chapter || !book) return null
              return (
                <li key={bookmark.id} className="library-bookmark-row">
                  <button type="button" onClick={() => void resume(bookmark.chapter_id, bookmark.position_sec, book.slug)}>
                    <span>{formatDuration(bookmark.position_sec)}</span>
                    <strong>{chapter.title}</strong>
                    <em>{book.title}{bookmark.note ? ` · ${bookmark.note}` : ''}</em>
                    <Play size={14} />
                  </button>
                  <button
                    type="button"
                    className="bookmark-delete"
                    onClick={() => void removeBookmark(bookmark.id)}
                    disabled={deletingId === bookmark.id}
                    aria-label={`حذف علامة ${chapter.title}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              )
            })}
          </ul>
        ) : <EmptyState title="مفيش علامات" note="احفظ أي لحظة من المشغل وهتلاقيها هنا." />
      )}
    </div>
  )
}
