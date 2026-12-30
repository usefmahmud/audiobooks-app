import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Bookmark, Check, Download, Heart, Pencil, Play, Trash2, X } from 'lucide-react'
import {
  addBookmark,
  deleteBookmark,
  fetchBook,
  fetchBookmarks,
  fetchChapters,
  fetchFavorites,
  fetchSeriesForBook,
  fetchUserProgressForBook,
  toggleFavorite,
  updateBookmarkNote,
} from '@/services/api'
import { useAuth } from '@/features/auth'
import { bookAuthors, bookGenres, countLabel, formatDuration, formatLongDuration } from '@/utils/format'
import { usePlayActions } from '@/features/player'
import { usePlayer } from '@/features/player'
import { CoverArt, ErrorState, LoadingState } from '@/components'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SectionHead } from '@/features/catalog/catalog-ui'
import { cn } from '@/utils/cn'
import { downloadBookAudio, isBookDownloaded, removeDownloadedBook } from '@/features/downloads'
import { track } from '@/features/analytics'
import { useToast } from '@/components/ui/toast'
import type { Bookmark as BookmarkRecord } from '@/types'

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
  const [editingBookmarkId, setEditingBookmarkId] = useState<string | null>(null)
  const [editingBookmarkNote, setEditingBookmarkNote] = useState('')
  const [savingBookmarkId, setSavingBookmarkId] = useState<string | null>(null)
  const [downloaded, setDownloaded] = useState(() => isBookDownloaded(slug))
  const { showToast } = useToast()
  const [downloadProgress, setDownloadProgress] = useState<{ done: number; total: number } | null>(null)
  const [downloadError, setDownloadError] = useState('')
  const trackedBookId = useRef<string | null>(null)
  const downloadAbort = useRef<AbortController | null>(null)

  useEffect(() => {
    setDownloaded(isBookDownloaded(slug))
    setDownloadProgress(null)
    setDownloadError('')
  }, [slug])

  const bookQuery = useQuery({ queryKey: ['book', slug], queryFn: () => fetchBook(slug) })
  const book = bookQuery.data
  useEffect(() => {
    if (!book || trackedBookId.current === book.id) return
    trackedBookId.current = book.id
    track('book_opened', {
      book_id: book.id,
      slug: book.slug,
      title: book.title,
      author: book.authors?.name ?? '',
      narrator: book.narrators?.name ?? '',
      genres: bookGenres(book).join(','),
    })
  }, [book])
  const chaptersQuery = useQuery({
    queryKey: ['chapters', book?.id],
    queryFn: () => fetchChapters(book!.id),
    enabled: Boolean(book),
  })
  const bookSeriesQuery = useQuery({
    queryKey: ['book-series', book?.id],
    queryFn: () => fetchSeriesForBook(book!.id),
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

  async function onDownload() {
    if (!book || !chapters.length) return
    if (!user) {
      window.location.assign(`/signin?next=${encodeURIComponent(location.pathname)}`)
      return
    }
    setDownloadError('')
    setDownloadProgress({ done: 0, total: chapters.length })
    const controller = new AbortController()
    downloadAbort.current = controller
    track('download_started', { book_id: book.id, slug: book.slug, chapters: chapters.length })
    try {
      await downloadBookAudio(book, chapters, (done, total) => setDownloadProgress({ done, total }), { signal: controller.signal })
      setDownloaded(true)
      track('download_completed', { book_id: book.id, slug: book.slug, chapters: chapters.length })
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        showToast('وقفنا التنزيل. اضغط تنزيل تاني لما تحب تكمل.')
        return
      }
      track('download_failed', { book_id: book.id, slug: book.slug })
      setDownloadError(err instanceof Error ? err.message : 'تعذر تنزيل الكتاب')
    } finally {
      if (downloadAbort.current === controller) downloadAbort.current = null
      setDownloadProgress(null)
    }
  }

  async function onRemoveDownload() {
    setDownloadError('')
    try {
      await removeDownloadedBook(book?.slug ?? slug)
      setDownloaded(false)
      track('download_removed', { slug: book?.slug ?? slug })
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'تعذر حذف التنزيل')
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
      track('favorite_toggled', { book_id: book.id, slug: book.slug, favorited: !isFavorite })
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
      track('bookmark_created', { book_id: book.id, chapter_id: bookmarkChapterId, has_note: Boolean(bookmarkNote.trim()) })
      setBookmarkState('اتحفظت العلامة.')
      setBookmarkNote('')
      await queryClient.invalidateQueries({ queryKey: ['bookmarks', user.id] })
    } catch (err) {
      setBookmarkState(err instanceof Error ? err.message : 'تعذر حفظ العلامة')
    }
  }

  function startEditBookmark(bookmark: BookmarkRecord) {
    setEditingBookmarkId(bookmark.id)
    setEditingBookmarkNote(bookmark.note ?? '')
    setBookmarkState('')
  }

  async function saveBookmarkEdit(bookmarkId: string) {
    if (!user) return
    setSavingBookmarkId(bookmarkId)
    setBookmarkState('')
    try {
      await updateBookmarkNote({ userId: user.id, bookmarkId, note: editingBookmarkNote })
      await queryClient.invalidateQueries({ queryKey: ['bookmarks', user.id] })
      track('bookmark_updated', { book_id: book?.id ?? '', bookmark_id: bookmarkId })
      showToast('اتحدثت الملاحظة.')
      setEditingBookmarkId(null)
      setEditingBookmarkNote('')
    } catch (err) {
      setBookmarkState(err instanceof Error ? err.message : 'تعذر تحديث الملاحظة')
    } finally {
      setSavingBookmarkId(null)
    }
  }

  async function undoDeleteBookmark(deleted: BookmarkRecord) {
    if (!user) return
    try {
      await addBookmark({
        userId: user.id,
        chapterId: deleted.chapter_id,
        positionSec: deleted.position_sec,
        note: deleted.note,
      })
      await queryClient.invalidateQueries({ queryKey: ['bookmarks', user.id] })
      track('bookmark_undo', { book_id: book?.id ?? '', chapter_id: deleted.chapter_id })
      showToast('رجعنا العلامة.')
    } catch (err) {
      setBookmarkState(err instanceof Error ? err.message : 'تعذر الرجوع عن الحذف')
    }
  }

  async function onDeleteBookmark(bookmark: BookmarkRecord) {
    if (!user) return
    setDeletingBookmarkId(bookmark.id)
    setBookmarkState('')
    try {
      const deleted = await deleteBookmark(user.id, bookmark.id)
      await queryClient.invalidateQueries({ queryKey: ['bookmarks', user.id] })
      track('bookmark_deleted', { book_id: book?.id ?? '', bookmark_id: bookmark.id })
      if (editingBookmarkId === bookmark.id) {
        setEditingBookmarkId(null)
        setEditingBookmarkNote('')
      }
      showToast('اتمسحت العلامة.', { label: 'تراجع', onClick: () => void undoDeleteBookmark(deleted) })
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
    <div className="flex flex-col gap-5">
      <Link to="/" className="mb-0 inline-flex min-h-11 w-fit items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground">
        <ArrowRight size={17} /> الرئيسية
      </Link>

      <section className="grid grid-cols-[100px_minmax(0,1fr)] items-start gap-3.5 rounded-[var(--radius-lg)] border border-border bg-card p-4 md:flex md:gap-6 md:p-6">
        <CoverArt title={book.title} coverPath={book.cover_path} priority className="w-full rounded-[14px] shadow-[var(--shadow-soft)] md:w-[clamp(150px,22vw,230px)] md:flex-none" />
        <div className="min-w-0 flex-1">
          <p className="mb-1.5 text-[11px] font-semibold text-accent-text">{bookGenres(book).join(' · ') || 'كتب صوتية'}</p>
          <h1 className="mb-1 mt-0 line-clamp-2 max-md:h-[56px] font-display text-[22px] leading-tight md:text-[clamp(27px,4vw,42px)]">{book.title}</h1>
          <p className="m-0 truncate text-xs font-semibold md:text-sm">
            {book.authors?.name && book.author_id ? (
              <Link
                to="/authors/$authorId"
                params={{ authorId: book.author_id }}
                className="text-accent-text hover:underline"
              >
                {book.authors.name}
              </Link>
            ) : (
              bookAuthors(book)
            )}
            {book.narrators?.name && book.narrator_id ? (
              <>
                {' · بصوت '}
                <Link
                  to="/narrators/$narratorId"
                  params={{ narratorId: book.narrator_id }}
                  className="text-accent-text hover:underline"
                >
                  {book.narrators.name}
                </Link>
              </>
            ) : book.narrators?.name ? (
              ` · بصوت ${book.narrators.name}`
            ) : null}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground md:text-xs">
            {countLabel(chapters.length, { one: 'فصل واحد', two: 'فصلان', few: '{n} فصول', many: '{n} فصلًا' })}{totalDuration ? ` · ${formatLongDuration(totalDuration)}` : ''}
          </p>
          <p className="mb-0 mt-2.5 line-clamp-3 max-w-[58ch] text-xs leading-relaxed text-muted-foreground max-md:h-[60px] md:mt-3.5 md:line-clamp-none md:text-sm">
            {book.description}
          </p>
          {(bookSeriesQuery.data?.length ?? 0) > 0 && (
            <p className="mb-0 mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
              <span>ضمن سلسلة:</span>
              {bookSeriesQuery.data!.map((series) => (
                <Link key={series.id} to="/series/$slug" params={{ slug: series.slug }} className="font-semibold text-accent-text hover:underline">
                  {series.title}
                </Link>
              ))}
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2 md:mt-4 md:flex md:flex-wrap">
            <Button
              type="button"
              className="col-span-2 h-11 min-w-0 justify-start overflow-hidden px-3 text-xs md:flex-none md:justify-center md:px-5 md:text-sm"
              onClick={() => void startFrom(activeChapter, latestProgress?.position_sec ?? 0)}
              disabled={!chapters.length}
            >
              <Play size={17} fill="currentColor" />
              <span className="min-w-0 truncate">{latestProgress ? 'أكمل الاستماع' : 'ابدأ الاستماع'}</span>
            </Button>
            <Button
              type="button"
              variant={isFavorite ? 'secondary' : 'outline'}
              className={cn('h-11 min-w-0 gap-1.5 px-2 text-xs md:flex-none md:gap-2 md:px-5 md:text-sm', isFavorite && 'border border-accent/30 text-accent-text')}
              onClick={() => void onFavorite()}
              disabled={favoriteBusy}
              aria-label={isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
            >
              <Heart size={17} fill={isFavorite ? 'currentColor' : 'none'} />
              <span className="truncate">{isFavorite ? 'في المفضلة' : 'المفضلة'}</span>
            </Button>
            {downloaded ? (
              <Button
                type="button"
                variant="outline"
                className="h-11 min-w-0 gap-1.5 px-2 text-xs md:flex-none md:gap-2 md:px-5 md:text-sm"
                onClick={() => void onRemoveDownload()}
                aria-label="متاح بدون نت · حذف التنزيل"
              >
                <Trash2 size={17} />
                <span className="truncate max-md:hidden">متاح بدون نت · حذف</span>
                <span className="truncate md:hidden">حذف التنزيل</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="h-11 min-w-0 gap-1.5 px-2 text-xs md:flex-none md:gap-2 md:px-5 md:text-sm"
                onClick={() => (downloadProgress ? downloadAbort.current?.abort() : void onDownload())}
                disabled={!chapters.length}
                aria-label={downloadProgress ? 'إيقاف التنزيل مؤقتًا' : 'تنزيل بدون نت للكتاب'}
              >
                {downloadProgress ? <X size={17} /> : <Download size={17} />}
                <span className="truncate md:hidden">{downloadProgress ? `إيقاف ${downloadProgress.done}/${downloadProgress.total}` : 'تنزيل'}</span>
                <span className="truncate max-md:hidden">
                  {downloadProgress ? `إيقاف مؤقت ${downloadProgress.done}/${downloadProgress.total}` : 'تنزيل بدون نت'}
                </span>
              </Button>
            )}
          </div>
          {error && <p role="alert" className="mt-3 rounded-[var(--radius-sm)] bg-red-500/15 px-3 py-2.5 text-xs text-foreground">{error}</p>}
          {downloadError && (
            <p role="alert" className="mt-3 rounded-[var(--radius-sm)] bg-red-500/15 px-3 py-2.5 text-xs text-foreground">{downloadError}</p>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <SectionHead title="الفصول" meta={countLabel(chapters.length, { one: 'فصل واحد', two: 'فصلان', few: '{n} فصول', many: '{n} فصلًا' })} />
        {chaptersQuery.isLoading ? <LoadingState /> : (
          <ol className="m-0 list-none overflow-hidden rounded-[14px] border border-border bg-card p-0">
            {chapters.map((chapter) => (
              <li
                key={chapter.id}
                className={cn(
                  'flex min-h-16 items-center gap-2.5 border-b border-border px-3 py-2.5 last:border-b-0 md:gap-3.5 md:px-3.5',
                  currentChapterId === chapter.id && 'bg-accent/10',
                )}
              >
                <span className="grid size-8 flex-none place-items-center rounded-full bg-surface-raised text-[11px] font-semibold text-muted-foreground">{chapter.position}</span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <strong className="truncate text-[12.5px] font-semibold md:text-[13px]">{chapter.title}</strong>
                  <span className="text-[11px] text-muted-foreground">{formatDuration(chapter.duration_sec)}</span>
                </div>
                <button
                  type="button"
                  className="grid size-11 flex-none place-items-center rounded-full bg-surface-raised text-foreground transition-colors hover:bg-primary hover:text-primary-foreground active:scale-95"
                  onClick={() => void startFrom(chapter.id)}
                  aria-label={`تشغيل ${chapter.title}`}
                >
                  <Play size={16} fill="currentColor" />
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>

      {user && (
        <section className="flex flex-col gap-3 border-t border-border pt-4">
          <SectionHead title="علاماتك المحفوظة" meta={bookBookmarks.length} />
          <div className="flex gap-2">
            <Input
              value={bookmarkNote}
              onChange={(event) => setBookmarkNote(event.target.value)}
              placeholder="ملاحظة على لحظة…"
              aria-label="ملاحظة العلامة"
              className="h-11 flex-1 rounded-[14px]"
            />
            <Button type="button" variant="outline" className="h-11 shrink-0 px-4 text-xs" onClick={() => void onBookmark()}>
              <Bookmark size={16} /> حفظ
            </Button>
          </div>
          {bookmarkState && <p className="m-0 text-xs text-muted-foreground">{bookmarkState}</p>}
          {bookBookmarks.length > 0 ? (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {bookBookmarks.map((bookmark) => (
                <li key={bookmark.id} className="flex items-stretch gap-1.5">
                  {editingBookmarkId === bookmark.id ? (
                    <>
                      <Input
                        value={editingBookmarkNote}
                        onChange={(event) => setEditingBookmarkNote(event.target.value)}
                        placeholder="ملاحظة على العلامة…"
                        aria-label="تعديل ملاحظة العلامة"
                        className="h-11 min-w-0 flex-1 rounded-[14px] text-xs"
                        autoFocus
                      />
                      <button
                        type="button"
                        className="grid size-11 flex-none place-items-center rounded-[14px] bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
                        onClick={() => void saveBookmarkEdit(bookmark.id)}
                        disabled={savingBookmarkId === bookmark.id}
                        aria-label="حفظ ملاحظة العلامة"
                      >
                        <Check size={16} />
                      </button>
                      <button
                        type="button"
                        className="grid size-11 flex-none place-items-center rounded-[14px] border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
                        onClick={() => {
                          setEditingBookmarkId(null)
                          setEditingBookmarkNote('')
                        }}
                        aria-label="إلغاء تعديل الملاحظة"
                      >
                        <X size={16} />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          track('bookmark_jumped', { bookmark_id: bookmark.id, source: 'book' })
                          void startFrom(bookmark.chapter_id, bookmark.position_sec)
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[14px] border border-border bg-card px-3 py-2.5 text-start text-xs text-foreground transition-colors hover:border-accent/40"
                      >
                        <span className="flex-none text-xs font-semibold text-accent-text">{formatDuration(bookmark.position_sec)}</span>
                        <strong className="truncate font-semibold">{bookmark.chapters?.title}</strong>
                        {bookmark.note && <em className="ms-auto truncate not-italic text-[11px] text-muted-foreground">{bookmark.note}</em>}
                        <Play size={14} className="flex-none text-muted-foreground" />
                      </button>
                      <button
                        type="button"
                        className="grid size-11 flex-none place-items-center rounded-[14px] border border-border bg-card text-muted-foreground transition-colors hover:border-accent/40 hover:text-foreground"
                        onClick={() => startEditBookmark(bookmark)}
                        aria-label={`تعديل ملاحظة ${bookmark.chapters?.title ?? ''}`}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="grid size-11 flex-none place-items-center rounded-[14px] border border-border bg-card text-muted-foreground transition-colors hover:border-red-500/40 hover:text-[#ffb4a8] disabled:opacity-40"
                        onClick={() => void onDeleteBookmark(bookmark)}
                        disabled={deletingBookmarkId === bookmark.id}
                        aria-label={`حذف علامة ${bookmark.chapters?.title ?? ''}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          ) : <p className="m-0 text-xs text-muted-foreground">لسه مفيش علامات في الكتاب ده.</p>}
        </section>
      )}
    </div>
  )
}
