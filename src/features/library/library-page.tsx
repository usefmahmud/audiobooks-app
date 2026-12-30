import { useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bookmark, Check, Download, Heart, Headphones, Pencil, Play, Search, Trash2, X } from 'lucide-react'
import { addBookmark, deleteBookmark, fetchBookmarks, fetchFavorites, fetchProgress, updateBookmarkNote } from '@/services/api'
import { useAuth } from '@/features/auth'
import { usePlayActions } from '@/features/player'
import { countLabel, formatDuration } from '@/utils/format'
import { arabicIncludes } from '@/utils/normalize-arabic'
import { bookmarksFileName, buildBookmarksMarkdown } from '@/utils/bookmark-export'
import type { Book, Bookmark as BookmarkRecord } from '@/types'
import { BookGrid } from '@/components'
import { CoverArt } from '@/components'
import { EmptyState, ErrorState, LoadingState } from '@/components'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/utils/cn'
import { formatBytes, getDownloadedBooks, removeAllDownloadedBooks, removeDownloadedBook, totalDownloadedBytes, type DownloadedBook } from '@/features/downloads'
import { track } from '@/features/analytics'
import { useToast } from '@/components/ui/toast'
import { PushToggle } from '@/features/notifications'

type Tab = 'continue' | 'favorites' | 'bookmarks' | 'downloads'

const errorClass = 'rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,#ff5a5a_18%,transparent)] px-3 py-2.5 text-xs text-foreground'

export function LibraryPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const { playBookBySlug } = usePlayActions()
  const [tab, setTab] = useState<Tab>('continue')
  const [error, setError] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [editingBookmarkId, setEditingBookmarkId] = useState<string | null>(null)
  const [editingBookmarkNote, setEditingBookmarkNote] = useState('')
  const [savingBookmarkId, setSavingBookmarkId] = useState<string | null>(null)
  const [bookmarkQuery, setBookmarkQuery] = useState('')
  const [downloads, setDownloads] = useState<DownloadedBook[]>(() => getDownloadedBooks())
  const { showToast } = useToast()

  useEffect(() => {
    if (tab === 'downloads') setDownloads(getDownloadedBooks())
  }, [tab])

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
  const stats = useMemo(() => {
    const rows = progressQuery.data ?? []
    const books = new Set<string>()
    let completedChapters = 0
    let seconds = 0
    for (const row of rows) {
      const slug = row.chapters?.books?.slug
      if (slug) books.add(slug)
      if (row.completed) completedChapters += 1
      seconds += row.completed ? Number(row.chapters?.duration_sec ?? 0) : Math.min(Number(row.position_sec ?? 0), Number(row.chapters?.duration_sec ?? 0))
    }
    return { books: books.size, completedChapters, minutes: Math.round(seconds / 60) }
  }, [progressQuery.data])
  const favorites = favoritesQuery.data ?? []
  const favoriteBooks = favorites.map((row) => row.books).filter((book): book is Book => Boolean(book))
  const bookmarks = bookmarksQuery.data ?? []
  const groupedBookmarks = useMemo(() => {
    const term = bookmarkQuery.trim()
    const visible = term
      ? bookmarks.filter((bookmark) =>
          arabicIncludes(`${bookmark.note} ${bookmark.chapters?.title ?? ''} ${bookmark.chapters?.books?.title ?? ''}`, term),
        )
      : bookmarks
    const groups = new Map<string, { slug: string; title: string; latest: number; items: BookmarkRecord[] }>()
    for (const bookmark of visible) {
      const book = bookmark.chapters?.books
      if (!book) continue
      const key = book.slug
      const group = groups.get(key) ?? { slug: book.slug, title: book.title, latest: 0, items: [] }
      group.items.push(bookmark)
      group.latest = Math.max(group.latest, Date.parse(bookmark.created_at) || 0)
      groups.set(key, group)
    }
    return Array.from(groups.values())
      .map((group) => ({
        ...group,
        items: [...group.items].sort((a, b) => {
          const chapterA = a.chapters?.position ?? 0
          const chapterB = b.chapters?.position ?? 0
          if (chapterA !== chapterB) return chapterA - chapterB
          return a.position_sec - b.position_sec
        }),
      }))
      .sort((a, b) => b.latest - a.latest)
  }, [bookmarks, bookmarkQuery])
  useEffect(() => {
    if (!bookmarkQuery.trim()) return
    const timer = window.setTimeout(() => {
      track('bookmark_filtered', { query: bookmarkQuery.trim().slice(0, 80), results: groupedBookmarks.length })
    }, 600)
    return () => window.clearTimeout(timer)
  }, [bookmarkQuery, groupedBookmarks.length])

  if (!user) {
    return (
      <section className="mx-auto my-10 flex max-w-[440px] flex-col items-start gap-2 rounded-[var(--radius-lg)] border border-border bg-card p-7">
        <span className="grid size-[52px] place-items-center rounded-full bg-surface text-accent-text" aria-hidden="true">
          <Headphones size={24} />
        </span>
        <p className="mb-2 text-xs font-semibold text-muted-foreground">مكتبتي</p>
        <h1 className="font-display text-[28px] font-bold leading-[1.35]">مكتبتك مستنياك</h1>
        <p className="mb-2 text-muted-foreground">سجّل دخولك عشان تشوف اللي كنت بتسمعه، مفضلتك، وعلاماتك.</p>
        <Button asChild className="h-[46px]">
          <Link to="/signin">تسجيل الدخول</Link>
        </Button>
      </section>
    )
  }

  function exportBookmarks() {
    const blob = new Blob([buildBookmarksMarkdown(bookmarks)], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = bookmarksFileName()
    anchor.click()
    URL.revokeObjectURL(url)
    track('bookmarks_exported', { count: bookmarks.length })
    showToast('اتنزلت العلامات كملف Markdown.')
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

  function startEditBookmark(bookmark: BookmarkRecord) {
    setEditingBookmarkId(bookmark.id)
    setEditingBookmarkNote(bookmark.note ?? '')
    setError('')
  }

  async function saveBookmarkEdit(bookmarkId: string) {
    if (!user) return
    setSavingBookmarkId(bookmarkId)
    setError('')
    try {
      await updateBookmarkNote({ userId: user.id, bookmarkId, note: editingBookmarkNote })
      await queryClient.invalidateQueries({ queryKey: ['bookmarks', user.id] })
      track('bookmark_updated', { bookmark_id: bookmarkId, source: 'library' })
      showToast('اتحدثت الملاحظة.')
      setEditingBookmarkId(null)
      setEditingBookmarkNote('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث الملاحظة')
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
      track('bookmark_undo', { bookmark_id: deleted.id, source: 'library' })
      showToast('رجعنا العلامة.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر الرجوع عن الحذف')
    }
  }

  async function removeBookmark(bookmark: BookmarkRecord) {
    if (!user) return
    setDeletingId(bookmark.id)
    setError('')
    try {
      const deleted = await deleteBookmark(user.id, bookmark.id)
      await queryClient.invalidateQueries({ queryKey: ['bookmarks', user.id] })
      track('bookmark_deleted', { bookmark_id: bookmark.id, source: 'library' })
      if (editingBookmarkId === bookmark.id) {
        setEditingBookmarkId(null)
        setEditingBookmarkNote('')
      }
      showToast('اتمسحت العلامة.', { label: 'تراجع', onClick: () => void undoDeleteBookmark(deleted) })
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
    { id: 'downloads', label: 'التحميلات', icon: Download, count: downloads.length },
  ]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="mb-1.5 text-xs font-semibold text-accent-text">حسابي</p>
          <h1 className="font-display text-[clamp(24px,2.6vw,34px)] leading-[1.25] text-balance">مكتبتي</h1>
        </div>
      </div>

      <div className="relative max-md:-mx-4">
        <div className="flex items-center gap-1.5 overflow-x-auto px-0 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-md:scroll-px-4 max-md:px-4" role="tablist" aria-label="مكتبتي">
        {tabs.map(({ id, label, icon: Icon, count }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={cn(
              'inline-flex min-h-11 shrink-0 snap-start items-center gap-[7px] whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition-colors',
              tab === id ? 'bg-primary text-primary-foreground' : 'bg-card text-foreground/70 hover:text-foreground',
            )}
            onClick={() => {
              setTab(id)
              track('library_tab_changed', { tab: id })
            }}
          >
            <Icon size={16} className="shrink-0" />
            {label}
            <span
              className={cn(
                'inline-grid h-5 min-w-5 place-items-center rounded-full px-[5px] text-[10px] font-semibold',
                tab === id
                  ? 'bg-[color-mix(in_srgb,var(--accent-ink)_18%,transparent)] text-primary-foreground'
                  : 'bg-surface-raised text-muted-foreground',
              )}
            >
              {count}
            </span>
          </button>
        ))}
        </div>
        <span className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-l from-transparent to-background md:hidden" aria-hidden="true" />
      </div>

      {error && <p className={errorClass} role="alert">{error}</p>}
      <PushToggle />
      {progressQuery.data?.length ? (
        <div className="grid grid-cols-3 gap-2" aria-label="إحصائيات الاستماع">
          {[
            { label: 'كتب بدأتها', value: stats.books },
            { label: 'فصول خلصتها', value: stats.completedChapters },
            { label: 'دقائق مسموعة', value: stats.minutes },
          ].map((item) => (
            <div key={item.label} className="rounded-[var(--radius-md)] border border-border bg-card px-2 py-3 text-center">
              <strong className="block font-display text-xl tabular-nums">{item.value}</strong>
              <span className="text-[10px] text-muted-foreground">{item.label}</span>
            </div>
          ))}
        </div>
      ) : null}

      {tab === 'continue' && (
        <>
          {progressQuery.isLoading ? <LoadingState /> : progressQuery.isError ? <ErrorState message="تعذر تحميل التقدم" /> : progress.length ? (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {progress.map((row) => {
                const chapter = row.chapters
                const book = chapter?.books
                if (!chapter || !book) return null
                const percent = Math.min(100, (row.position_sec / Math.max(chapter.duration_sec ?? 1, 1)) * 100)
                return (
                  <li key={row.chapter_id} className="flex items-center gap-3 rounded-[var(--radius-md)] border border-border bg-card p-2.5">
                    <CoverArt title={book.title} coverPath={book.cover_path} showTitle={false} className="w-12 shrink-0 rounded-[7px]" />
                    <div className="min-w-0 flex-1">
                      <Link to="/books/$slug" params={{ slug: book.slug }} className="flex min-h-11 items-center">
                        <span className="truncate text-[13px] font-semibold leading-[1.45]">{book.title}</span>
                      </Link>
                      <p className="mx-0 mb-[7px] mt-[3px] flex min-w-0 items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="min-w-0 truncate">{chapter.title}</span>
                        <span className="shrink-0 tabular-nums" dir="ltr">{formatDuration(row.position_sec)} / {formatDuration(chapter.duration_sec)}</span>
                      </p>
                      <div className="h-1.5 overflow-hidden rounded-full bg-foreground/15"><span className="block h-full rounded-[inherit] bg-primary" style={{ width: `${percent}%`, minWidth: percent > 0 ? 4 : 0 }} /></div>
                    </div>
                    <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-95" onClick={() => void resume(chapter.id, row.position_sec, book.slug)} aria-label={`أكمل ${book.title}`}>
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

      {tab === 'downloads' && (
        downloads.length ? (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border bg-card px-3 py-2.5">
              <span className="text-[11px] text-muted-foreground">المساحة المستخدمة: {formatBytes(totalDownloadedBytes())}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 text-xs"
                onClick={async () => {
                  if (!window.confirm('حذف كل التحميلات المحفوظة؟')) return
                  await removeAllDownloadedBooks()
                  setDownloads(getDownloadedBooks())
                  track('download_removed', { slug: 'all', source: 'library' })
                  showToast('اتحذفت كل التحميلات.')
                }}
              >
                حذف الكل
              </Button>
            </div>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {downloads.map((book) => (
              <li key={book.slug} className="flex items-center gap-2.5 rounded-[var(--radius-md)] border border-border bg-card p-2.5">
                <CoverArt title={book.title} coverPath={book.coverPath} showTitle={false} className="w-12 shrink-0 rounded-[7px]" />
                <div className="min-w-0 flex-1">
                  <Link to="/books/$slug" params={{ slug: book.slug }} className="block truncate text-[13px] font-semibold leading-[1.45]">{book.title}</Link>
                  <p className="m-0 mt-0.5 truncate text-[11px] text-muted-foreground">
                    {countLabel(book.chapters.length, { one: 'فصل واحد', two: 'فصلان', few: '{n} فصول', many: '{n} فصلًا' })}{book.author ? ` · ${book.author}` : ''} · {formatBytes(book.bytes)}
                  </p>
                </div>
                <button
                  type="button"
                  className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-95"
                  onClick={() => void resume(undefined, 0, book.slug)}
                  aria-label={`تشغيل ${book.title} بدون نت`}
                >
                  <Play size={17} fill="currentColor" />
                </button>
                <button
                  type="button"
                  className="grid size-11 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:border-red-400/40 hover:text-[#ffb4a8]"
                  onClick={async () => {
                    await removeDownloadedBook(book.slug)
                    setDownloads(getDownloadedBooks())
                    track('download_removed', { slug: book.slug, source: 'library' })
                  }}
                  aria-label={`حذف تنزيل ${book.title}`}
                >
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
            </ul>
          </div>
        ) : <EmptyState title="مفيش تحميلات" note="نزّل أي كتاب من صفحته عشان تسمعه بدون نت." />
        )}

      {tab === 'bookmarks' && (
        bookmarks.length ? (
          <div className="flex flex-col gap-3">
            <div className="flex min-h-12 items-center gap-2.5 rounded-full border border-border bg-card px-4 text-muted-foreground">
              <Search size={18} aria-hidden="true" />
              <Input
                type="search"
                value={bookmarkQuery}
                onChange={(event) => setBookmarkQuery(event.target.value)}
                placeholder="ابحث في العلامات والكتب…"
                aria-label="بحث في العلامات"
                enterKeyHint="search"
                autoComplete="off"
                spellCheck={false}
                className="h-11 min-w-0 rounded-full border-0 bg-transparent px-0 py-0 focus-visible:ring-0"
              />
            </div>
            <Button type="button" variant="outline" className="h-11 w-fit gap-1.5 text-xs" onClick={exportBookmarks}>
              <Download size={15} /> تصدير العلامات Markdown
            </Button>
            {groupedBookmarks.length ? groupedBookmarks.map((group) => (
              <section key={group.slug} className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3 px-1">
                  <Link to="/books/$slug" params={{ slug: group.slug }} className="min-w-0 truncate text-[13px] font-semibold text-foreground">
                    {group.title}
                  </Link>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {countLabel(group.items.length, { one: 'علامة واحدة', two: 'علامتان', few: '{n} علامات', many: '{n} علامة' })}
                  </span>
                </div>
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {group.items.map((bookmark) => {
                    const chapter = bookmark.chapters
                    if (!chapter) return null
                    return (
                      <li key={bookmark.id} className="flex items-stretch gap-1.5">
                        {editingBookmarkId === bookmark.id ? (
                          <>
                            <Input
                              value={editingBookmarkNote}
                              onChange={(event) => setEditingBookmarkNote(event.target.value)}
                              placeholder="ملاحظة على العلامة…"
                              aria-label="تعديل ملاحظة العلامة"
                              className="h-11 min-w-0 flex-1 rounded-[var(--radius-md)] text-xs"
                              autoFocus
                            />
                            <button
                              type="button"
                              className="grid min-h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-md)] bg-primary p-0 text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
                              onClick={() => void saveBookmarkEdit(bookmark.id)}
                              disabled={savingBookmarkId === bookmark.id}
                              aria-label="حفظ ملاحظة العلامة"
                            >
                              <Check size={15} />
                            </button>
                            <button
                              type="button"
                              className="grid min-h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-md)] border border-border bg-card p-0 text-muted-foreground transition-colors hover:text-foreground"
                              onClick={() => {
                                setEditingBookmarkId(null)
                                setEditingBookmarkNote('')
                              }}
                              aria-label="إلغاء تعديل الملاحظة"
                            >
                              <X size={15} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="flex min-h-11 w-full min-w-0 flex-1 items-center gap-2.5 rounded-[var(--radius-md)] border border-border bg-card px-3 py-2.5 text-start text-xs text-foreground transition-colors hover:border-[color-mix(in_srgb,var(--accent)_40%,var(--border))]"
                              onClick={() => {
                                track('bookmark_jumped', { bookmark_id: bookmark.id, source: 'library' })
                                void resume(bookmark.chapter_id, bookmark.position_sec, group.slug)
                              }}
                            >
                              <span className="shrink-0 text-xs font-semibold text-accent-text">{formatDuration(bookmark.position_sec)}</span>
                              <strong className="min-w-0 truncate font-semibold">{chapter.title}</strong>
                              {bookmark.note && <em className="ms-auto truncate text-[11px] not-italic text-muted-foreground">{bookmark.note}</em>}
                              <Play size={14} className="shrink-0 text-muted-foreground" />
                            </button>
                            <button
                              type="button"
                              className="grid min-h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-md)] border border-border bg-card p-0 text-muted-foreground transition-colors hover:border-[color-mix(in_srgb,var(--accent)_40%,var(--border))] hover:text-foreground"
                              onClick={() => startEditBookmark(bookmark)}
                              aria-label={`تعديل ملاحظة ${chapter.title}`}
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="grid min-h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-md)] border border-border bg-card p-0 text-muted-foreground transition-colors hover:border-[color-mix(in_srgb,#ff5a5a_40%,var(--border))] hover:text-[#ffb4a8] disabled:opacity-50"
                              onClick={() => void removeBookmark(bookmark)}
                              disabled={deletingId === bookmark.id}
                              aria-label={`حذف علامة ${chapter.title}`}
                            >
                              <Trash2 size={15} />
                            </button>
                          </>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            )) : <EmptyState title="مفيش نتائج" note="جرّب كلمة تانية من عنوان الكتاب أو الملاحظة." />}
          </div>
        ) : <EmptyState title="مفيش علامات" note="احفظ أي لحظة من المشغل وهتلاقيها هنا." />
      )}
    </div>
  )
}
