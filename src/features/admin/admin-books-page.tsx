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
import { deleteBook, fetchAdminBooks, setBookStatus, type AdminBook } from '@/features/admin/admin-api'
import { errorMessage, filterAdminBooks, type StatusFilter } from '@/features/admin/admin-utils'
import { CoverArt } from '@/features/catalog/cover-art'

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
    <>
      <div className="admin-page-head">
        <div>
          <h2>الكتب</h2>
          <p className="admin-sub">إضافة الكتب وتعديلها ونشرها أو حفظها كمسودات.</p>
        </div>
        <div className="admin-actions">
          <Link to="/admin/books/new" className="admin-btn admin-btn--primary">
            <Plus size={15} aria-hidden="true" />
            كتاب جديد
          </Link>
        </div>
      </div>

      <div className="admin-toolbar">
        <div className="admin-search">
          <Search size={15} aria-hidden="true" />
          <label className="sr-only" htmlFor="admin-books-search">
            ابحث في الكتب
          </label>
          <input
            id="admin-books-search"
            type="search"
            className="admin-input"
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
          className="admin-select"
          value={status}
          onChange={(event) => setStatus(event.target.value as StatusFilter)}
        >
          <option value="all">كل الحالات</option>
          <option value="published">منشور</option>
          <option value="draft">مسودة</option>
        </select>
        <span className="admin-count">
          {books.length} من {allBooks.length}
        </span>
        <button
          type="button"
          className="admin-btn admin-btn--ghost admin-btn--sm"
          onClick={() => void booksQuery.refetch()}
          disabled={booksQuery.isFetching}
        >
          <RefreshCw
            size={13}
            className={booksQuery.isFetching ? 'admin-spin' : undefined}
            aria-hidden="true"
          />
          تحديث
        </button>
      </div>

      {actionError && (
        <div className="admin-alert admin-alert--error" role="alert">
          <span>
            <AlertTriangle size={15} aria-hidden="true" /> {actionError}
          </span>
          <button type="button" className="admin-link-btn" onClick={() => setActionError('')}>
            إخفاء
          </button>
        </div>
      )}

      {booksQuery.isPending ? (
        <div className="admin-empty">جارٍ تحميل الكتب…</div>
      ) : booksQuery.isError ? (
        <div className="admin-alert admin-alert--error" role="alert">
          <span>تعذر تحميل الكتب: {errorMessage(booksQuery.error)}</span>
          <button
            type="button"
            className="admin-link-btn"
            onClick={() => void booksQuery.refetch()}
          >
            إعادة المحاولة
          </button>
        </div>
      ) : books.length === 0 ? (
        <div className="admin-card admin-card--pad admin-empty">
          {allBooks.length === 0
            ? 'لسه مفيش كتب في المكتبة. ابدأ بإضافة أول كتاب.'
            : 'مفيش نتايج مطابقة للبحث أو الفلتر.'}
        </div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <caption className="sr-only">كتب المكتبة</caption>
            <thead>
              <tr>
                <th scope="col">الكتاب</th>
                <th scope="col">المؤلف</th>
                <th scope="col">الحالة</th>
                <th scope="col">إجراءات</th>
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
                  <tr key={book.id}>
                    <td>
                      <div className="admin-book-cell">
                        <CoverArt
                          title={book.title}
                          coverPath={book.cover_path}
                          className="admin-cover"
                        />
                        <div className="admin-book-cell__text">
                          <Link
                            to="/admin/books/$bookId"
                            params={{ bookId: book.id }}
                            className="admin-book-title"
                          >
                            {book.title}
                          </Link>
                          <span className="admin-book-slug" dir="auto">
                            {book.slug}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span>{book.authors?.name || '—'}</span>
                      {book.narrators?.name && (
                        <span className="admin-cell-sub">الراوي: {book.narrators.name}</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`admin-badge ${
                          isPublished ? 'admin-badge--published' : 'admin-badge--draft'
                        }`}
                      >
                        {isPublished ? 'منشور' : 'مسودة'}
                      </span>
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <Link
                          to="/admin/books/$bookId"
                          params={{ bookId: book.id }}
                          className="admin-icon-btn"
                          aria-label={`تعديل ${book.title}`}
                          title="تعديل"
                        >
                          <Pencil size={15} aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          className="admin-icon-btn"
                          aria-label={
                            isPublished ? `إرجاع ${book.title} لمسودة` : `نشر ${book.title}`
                          }
                          title={isPublished ? 'إرجاع لمسودة' : 'نشر'}
                          disabled={toggling || deleting}
                          onClick={() => onToggleStatus(book)}
                        >
                          {toggling ? (
                            <LoaderCircle size={15} className="admin-spin" aria-hidden="true" />
                          ) : isPublished ? (
                            <EyeOff size={15} aria-hidden="true" />
                          ) : (
                            <Eye size={15} aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          className="admin-icon-btn admin-icon-btn--danger"
                          aria-label={`حذف ${book.title}`}
                          title="حذف"
                          disabled={toggling || deleting}
                          onClick={() => onDelete(book)}
                        >
                          {deleting ? (
                            <LoaderCircle size={15} className="admin-spin" aria-hidden="true" />
                          ) : (
                            <Trash2 size={15} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
