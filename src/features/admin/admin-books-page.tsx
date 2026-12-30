import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Eye,
  EyeOff,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react'
import { deleteBook, fetchAdminBooks, queueReleaseNotification, setBookStatus, type AdminBook } from '@/features/admin/admin-api'
import { errorMessage, filterAdminBooks, type StatusFilter } from '@/features/admin/admin-utils'
import { CoverArt } from '@/components'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/utils/cn'

const selectClass =
  'h-11 min-w-[120px] rounded-[var(--radius-md)] border border-border bg-card px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30'

const alertErrorClass =
  'flex items-center justify-between gap-2.5 rounded-[var(--radius-sm)] bg-red-500/15 px-2.5 py-2 text-xs leading-normal text-[light-dark(#9f1c14,#ffb4b4)]'

const linkBtnClass = 'whitespace-nowrap text-[11.5px] font-semibold underline underline-offset-[3px]'

export function AdminBooksPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [actionError, setActionError] = useState('')

  const booksQuery = useQuery({
    queryKey: ['admin', 'books'],
    queryFn: fetchAdminBooks,
  })
  const allBooks = useMemo(() => booksQuery.data ?? [], [booksQuery.data])
  const books = useMemo(() => filterAdminBooks(allBooks, search, status), [allBooks, search, status])

  function invalidateLists() {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'books'] })
    void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
  }

  const statusMutation = useMutation({
    mutationFn: (book: AdminBook) =>
      setBookStatus(book.id, book.status === 'published' ? 'draft' : 'published', book.published_at),
    onSuccess: (_data, book) => {
      setActionError('')
      if (book.status !== 'published') void queueReleaseNotification(book.id).catch(() => undefined)
      invalidateLists()
      void queryClient.invalidateQueries({ queryKey: ['admin', 'book', book.id] })
    },
    onError: (err) => setActionError(errorMessage(err, 'تعذر تغيير حالة الكتاب.')),
  })

  const deleteMutation = useMutation({
    mutationFn: (book: AdminBook) => deleteBook(book.id),
    onSuccess: (_data, book) => {
      setActionError('')
      invalidateLists()
      queryClient.removeQueries({ queryKey: ['admin', 'book', book.id] })
    },
    onError: (err) => setActionError(errorMessage(err, 'تعذر حذف الكتاب.')),
  })

  function onToggleStatus(book: AdminBook) {
    setActionError('')
    statusMutation.mutate(book)
  }

  function onDelete(book: AdminBook) {
    if (
      !window.confirm(
        `حذف كتاب «${book.title}»؟ هيتم حذف فصوله كمان، ومش هينفع نرجّعه.`,
      )
    ) {
      return
    }
    setActionError('')
    deleteMutation.mutate(book)
  }

  return (
    <div className="flex min-w-0 flex-col gap-3.5 text-[13px]">
      <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl leading-tight font-bold sm:text-2xl">الكتب</h2>
          <p className="mt-0.5 text-xs leading-normal text-muted-foreground">
            إضافة الكتب وتعديلها ونشرها أو حفظها كمسودات.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button asChild>
            <Link to="/admin/books/new" className="gap-1.5">
              <Plus size={15} aria-hidden="true" />
              كتاب جديد
            </Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-[220px]">
          <Search
            size={15}
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 start-3 my-auto text-muted-foreground"
          />
          <label className="sr-only" htmlFor="admin-books-search">
            ابحث في الكتب
          </label>
          <Input
            id="admin-books-search"
            type="search"
            className="ps-9"
            placeholder="ابحث بالعنوان أو المؤلف أو المعرّف…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <label className="sr-only" htmlFor="admin-books-status">
          فلترة بالحالة
        </label>
        <select
          id="admin-books-status"
          className={selectClass}
          value={status}
          onChange={(event) => setStatus(event.target.value as StatusFilter)}
        >
          <option value="all">كل الحالات</option>
          <option value="published">منشور</option>
          <option value="draft">مسودة</option>
        </select>
        <span className="ms-auto text-[11.5px] whitespace-nowrap text-muted-foreground max-[760px]:ms-0">
          {books.length} من {allBooks.length}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-11 gap-1.5 px-3 text-xs text-muted-foreground hover:text-foreground"
          onClick={() => void booksQuery.refetch()}
          disabled={booksQuery.isFetching}
        >
          <RefreshCw
            size={13}
            className={cn(booksQuery.isFetching && 'animate-spin')}
            aria-hidden="true"
          />
          تحديث
        </Button>
      </div>

      {actionError && (
        <div className={alertErrorClass} role="alert">
          <span className="inline-flex items-start gap-1.5">
            <AlertTriangle size={15} aria-hidden="true" className="mt-0.5 shrink-0" />{' '}
            {actionError}
          </span>
          <button type="button" className={linkBtnClass} onClick={() => setActionError('')}>
            إخفاء
          </button>
        </div>
      )}

      {booksQuery.isPending ? (
        <div className="rounded-[var(--radius-md)] border border-dashed border-border bg-card/55 px-3.5 py-5 text-center text-[12.5px] text-muted-foreground">
          جارٍ تحميل الكتب…
        </div>
      ) : booksQuery.isError ? (
        <div className={alertErrorClass} role="alert">
          <span>تعذر تحميل الكتب: {errorMessage(booksQuery.error)}</span>
          <button
            type="button"
            className={linkBtnClass}
            onClick={() => void booksQuery.refetch()}
          >
            إعادة المحاولة
          </button>
        </div>
      ) : books.length === 0 ? (
        <div className="rounded-[var(--radius-md)] border border-border bg-card px-3.5 py-5 text-center text-[12.5px] text-muted-foreground">
          {allBooks.length === 0
            ? 'لسه مفيش كتب في المكتبة. ابدأ بإضافة أول كتاب.'
            : 'مفيش نتايج مطابقة للبحث أو الفلتر.'}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-border bg-card">
          <table className="w-full border-collapse text-[12.5px]">
            <caption className="sr-only">كتب المكتبة</caption>
            <thead>
              <tr>
                <th
                  scope="col"
                  className="border-b border-border bg-foreground/4 px-3 py-2 text-start text-[11px] font-semibold whitespace-nowrap text-muted-foreground"
                >
                  الكتاب
                </th>
                <th
                  scope="col"
                  className="border-b border-border bg-foreground/4 px-3 py-2 text-start text-[11px] font-semibold whitespace-nowrap text-muted-foreground"
                >
                  المؤلف
                </th>
                <th
                  scope="col"
                  className="border-b border-border bg-foreground/4 px-3 py-2 text-start text-[11px] font-semibold whitespace-nowrap text-muted-foreground"
                >
                  الحالة
                </th>
                <th
                  scope="col"
                  className="border-b border-border bg-foreground/4 px-3 py-2 text-start text-[11px] font-semibold whitespace-nowrap text-muted-foreground"
                >
                  إجراءات
                </th>
              </tr>
            </thead>
            <tbody>
              {books.map((book) => {
                const isPublished = book.status === 'published'
                const toggling =
                  statusMutation.isPending && statusMutation.variables?.id === book.id
                const deleting =
                  deleteMutation.isPending && deleteMutation.variables?.id === book.id
                return (
                  <tr key={book.id} className="hover:bg-foreground/3 [&:last-child_td]:border-b-0">
                    <td className="border-b border-border/70 px-3 py-2 align-middle">
                      <div className="flex min-w-[190px] items-center gap-2.5">
                        <CoverArt
                          title={book.title}
                          coverPath={book.cover_path}
                          className="w-[34px] shrink-0 gap-0 overflow-hidden rounded-[6px] p-0 text-[0px] [&_svg]:size-3.5"
                        />
                        <div className="flex min-w-0 flex-col gap-px">
                          <Link
                            to="/admin/books/$bookId"
                            params={{ bookId: book.id }}
                            className="text-[12.5px] leading-[1.45] font-semibold text-foreground hover:text-accent-text"
                          >
                            {book.title}
                          </Link>
                          <span className="text-[10.5px] text-muted-foreground" dir="auto">
                            {book.slug}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="border-b border-border/70 px-3 py-2 align-middle">
                      <span>{book.authors?.name || '—'}</span>
                      {book.narrators?.name && (
                        <span className="block text-[11px] text-muted-foreground">
                          الراوي: {book.narrators.name}
                        </span>
                      )}
                    </td>
                    <td className="border-b border-border/70 px-3 py-2 align-middle">
                      <Badge variant={isPublished ? 'accent' : 'secondary'}>
                        {isPublished ? 'منشور' : 'مسودة'}
                      </Badge>
                    </td>
                    <td className="border-b border-border/70 px-3 py-2 align-middle">
                      <div className="flex items-center justify-end gap-0.5">
                        <Button
                          asChild
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Link
                            to="/admin/books/$bookId"
                            params={{ bookId: book.id }}
                            aria-label={`تعديل ${book.title}`}
                            title="تعديل"
                          >
                            <Pencil size={15} aria-hidden="true" />
                          </Link>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-foreground"
                          aria-label={
                            isPublished ? `إرجاع ${book.title} لمسودة` : `نشر ${book.title}`
                          }
                          title={isPublished ? 'إرجاع لمسودة' : 'نشر'}
                          disabled={toggling || deleting}
                          onClick={() => onToggleStatus(book)}
                        >
                          {toggling ? (
                            <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                          ) : isPublished ? (
                            <EyeOff size={15} aria-hidden="true" />
                          ) : (
                            <Eye size={15} aria-hidden="true" />
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:bg-red-500/15 hover:text-red-400"
                          aria-label={`حذف ${book.title}`}
                          title="حذف"
                          disabled={toggling || deleting}
                          onClick={() => onDelete(book)}
                        >
                          {deleting ? (
                            <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                          ) : (
                            <Trash2 size={15} aria-hidden="true" />
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
