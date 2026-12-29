import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowRight, ArrowUp, LoaderCircle, Plus, Save, Trash2, X } from 'lucide-react'
import {
  AdminError,
  createAlbum,
  deleteAlbum,
  fetchAdminAlbum,
  fetchAdminBooks,
  replaceAlbumBooks,
  updateAlbum,
  type AdminAlbumDetails,
  type AlbumWriteInput,
} from '@/features/admin/admin-api'
import {
  errorMessage,
  moveItemByStep,
  publishedAtFor,
  type AdminStatus,
} from '@/features/admin/admin-utils'
import { slugify } from '@/libs/domain/format'
import { setAdminFlash, takeAdminFlash } from '@/features/admin/admin-flash'
import { CoverArt } from '@/shared-features/catalog-ui'
import { CoverField } from '@/features/admin/admin-cover-field'

type AlbumFormState = {
  title: string
  slug: string
  description: string
  status: AdminStatus
}

type AlbumBookItem = {
  id: string
  title: string
  slug: string
  status: AdminStatus
  cover_path: string | null
  authors?: { name: string } | null
}

const emptyForm: AlbumFormState = {
  title: '',
  slug: '',
  description: '',
  status: 'draft',
}

function formFromAlbum(album: AdminAlbumDetails): AlbumFormState {
  return {
    title: album.title,
    slug: album.slug,
    description: album.description ?? '',
    status: album.status,
  }
}

function saveError(error: unknown): string {
  if (error instanceof AdminError && error.code === '23505') {
    return 'المعرّف (slug) ده مستخدم بالفعل. جرّب معرّف تاني.'
  }
  return errorMessage(error, 'تعذر حفظ الألبوم.')
}

export function AdminAlbumEditorPage() {
  const params = useParams({ strict: false }) as { albumId?: string }
  const albumId = params.albumId
  const isNew = !albumId
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [form, setForm] = useState<AlbumFormState>(emptyForm)
  const [slugTouched, setSlugTouched] = useState(false)
  const [coverPath, setCoverPath] = useState<string | null>(null)
  const [selectedBooks, setSelectedBooks] = useState<AlbumBookItem[]>([])
  const [addBookId, setAddBookId] = useState('')
  const [initializedId, setInitializedId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [formError, setFormError] = useState('')

  const albumQuery = useQuery({
    queryKey: ['admin', 'album', albumId],
    queryFn: () => fetchAdminAlbum(albumId as string),
    enabled: Boolean(albumId),
  })
  const booksQuery = useQuery({
    queryKey: ['admin', 'books'],
    queryFn: fetchAdminBooks,
  })
  const album = albumQuery.data

  useEffect(() => {
    if (!album || initializedId === album.id) return
    setInitializedId(album.id)
    setForm(formFromAlbum(album))
    setCoverPath(album.cover_path)
    const ordered = album.album_books ?? []
    setSelectedBooks(
      ordered
        .map((entry) => entry.books)
        .filter((book): book is NonNullable<typeof book> => Boolean(book))
        .map((book) => ({
          id: book.id,
          title: book.title,
          slug: book.slug,
          status: book.status,
          cover_path: book.cover_path,
          authors: book.authors ?? null,
        })),
    )
    setSlugTouched(true)
  }, [album, initializedId])

  useEffect(() => {
    if (!albumId && initializedId !== null) {
      setInitializedId(null)
      setForm(emptyForm)
      setCoverPath(null)
      setSelectedBooks([])
      setAddBookId('')
      setSlugTouched(false)
      setNotice('')
      setFormError('')
    }
  }, [albumId, initializedId])

  useEffect(() => {
    const flash = takeAdminFlash()
    if (flash) setFormError(flash)
  }, [])

  const allBooks = booksQuery.data ?? []
  const availableBooks = allBooks.filter(
    (book) => !selectedBooks.some((selected) => selected.id === book.id),
  )

  function addSelectedBook() {
    if (!addBookId) return
    const book = allBooks.find((item) => item.id === addBookId)
    if (!book) return
    setSelectedBooks((previous) => [
      ...previous,
      {
        id: book.id,
        title: book.title,
        slug: book.slug,
        status: book.status,
        cover_path: book.cover_path,
        authors: book.authors ?? null,
      },
    ])
    setAddBookId('')
  }

  function moveSelected(index: number, direction: -1 | 1) {
    setSelectedBooks((previous) => moveItemByStep(previous, index, direction))
  }

  function removeSelected(id: string) {
    setSelectedBooks((previous) => previous.filter((book) => book.id !== id))
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const title = form.title.trim()
      const slug = slugify(form.slug.trim() || form.title)
      if (!title) throw new Error('اكتب عنوان الألبوم الأول.')
      if (!slug) throw new Error('اكتب معرّف (slug) صالح للألبوم.')

      const payload: AlbumWriteInput = {
        title,
        slug,
        description: form.description.trim(),
        cover_path: coverPath,
        status: form.status,
        published_at: publishedAtFor(form.status, album?.published_at ?? null),
      }

      let id = albumId
      const created = !id
      if (id) {
        await updateAlbum(id, payload)
      } else {
        id = (await createAlbum(payload)).id
      }

      let warning = ''
      try {
        await replaceAlbumBooks(
          id,
          selectedBooks.map((book) => book.id),
        )
      } catch (err) {
        warning = errorMessage(err, 'تعذر حفظ ترتيب الكتب.')
      }
      return { id, created, warning }
    },
    onSuccess: (result) => {
      setFormError('')
      setNotice('تم حفظ الألبوم.')
      void queryClient.invalidateQueries({ queryKey: ['admin', 'albums'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'album', result.id] })

      if (result.warning) {
        const message = `اتحفظ الألبوم بس ترتيب الكتب محصلش: ${result.warning}. حاول تحفظ تاني.`
        setNotice('')
        setFormError(message)
        if (result.created) setAdminFlash(message)
      }
      if (result.created) {
        void navigate({
          to: '/admin/albums/$albumId',
          params: { albumId: result.id },
          replace: true,
        })
      }
    },
    onError: (err) => {
      setNotice('')
      setFormError(saveError(err))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => deleteAlbum(albumId as string),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'albums'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
      queryClient.removeQueries({ queryKey: ['admin', 'album', albumId] })
      void navigate({ to: '/admin/albums' })
    },
    onError: (err) => {
      setNotice('')
      setFormError(errorMessage(err, 'تعذر حذف الألبوم.'))
    },
  })

  function handleDelete() {
    if (!albumId) return
    if (
      !window.confirm(
        `حذف ألبوم «${form.title || album?.title || ''}»؟ الكتب نفسها مش هتتحذف.`,
      )
    ) {
      return
    }
    deleteMutation.mutate()
  }

  const pageHead = (
    <div className="admin-page-head">
      <div>
        <Link to="/admin/albums" className="admin-back-link">
          <ArrowRight size={15} aria-hidden="true" />
          كل الألبومات
        </Link>
        <h2>{isNew ? 'ألبوم جديد' : 'تعديل الألبوم'}</h2>
      </div>
    </div>
  )

  if (albumId && albumQuery.isPending) {
    return (
      <>
        {pageHead}
        <div className="admin-empty">جارٍ تحميل الألبوم…</div>
      </>
    )
  }

  if (albumId && albumQuery.isError) {
    return (
      <>
        {pageHead}
        <div className="admin-alert admin-alert--error" role="alert">
          <span>تعذر تحميل الألبوم: {errorMessage(albumQuery.error)}</span>
          <button
            type="button"
            className="admin-link-btn"
            onClick={() => void albumQuery.refetch()}
          >
            إعادة المحاولة
          </button>
        </div>
      </>
    )
  }

  return (
    <>
      {pageHead}

      <form
        className="admin-editor"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (!saveMutation.isPending) saveMutation.mutate()
        }}
      >
        <div className="admin-editor-grid">
          <section className="admin-card admin-card--pad" aria-labelledby="album-info-heading">
            <div className="admin-section-head">
              <h3 id="album-info-heading">بيانات الألبوم</h3>
            </div>
            <div className="admin-form-grid">
              <div className="admin-field admin-field--full">
                <label htmlFor="album-title">العنوان</label>
                <input
                  id="album-title"
                  className="admin-input"
                  value={form.title}
                  onChange={(event) => {
                    const title = event.target.value
                    setForm((previous) => ({
                      ...previous,
                      title,
                      slug: slugTouched ? previous.slug : slugify(title),
                    }))
                  }}
                  maxLength={200}
                  placeholder="مثال: رحلة في الأدب العربي"
                />
              </div>
              <div className="admin-field admin-field--full">
                <label htmlFor="album-slug">المعرّف (slug)</label>
                <input
                  id="album-slug"
                  className="admin-input"
                  dir="ltr"
                  value={form.slug}
                  onChange={(event) => {
                    setSlugTouched(true)
                    setForm((previous) => ({ ...previous, slug: event.target.value }))
                  }}
                  maxLength={120}
                  placeholder="rihla-fi-al-adab"
                />
                <span className="admin-help">
                  بيظهر في رابط الألبوم. بيتولّد من العنوان، وتقدر تعدّله.
                </span>
              </div>
              <div className="admin-field admin-field--full">
                <label htmlFor="album-description">الوصف</label>
                <textarea
                  id="album-description"
                  className="admin-textarea"
                  rows={4}
                  value={form.description}
                  onChange={(event) =>
                    setForm((previous) => ({ ...previous, description: event.target.value }))
                  }
                  placeholder="نبذة قصيرة عن الألبوم"
                />
              </div>
            </div>
          </section>

          <aside className="admin-stack">
            <section className="admin-card admin-card--pad" aria-labelledby="album-cover-heading">
              <div className="admin-section-head">
                <h3 id="album-cover-heading">الغلاف والحالة</h3>
              </div>
              <CoverField
                title={form.title}
                value={coverPath}
                onChange={setCoverPath}
                disabled={saveMutation.isPending}
              />
              <div className="admin-field">
                <label htmlFor="album-status">الحالة</label>
                <select
                  id="album-status"
                  className="admin-select"
                  value={form.status}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      status: event.target.value as AdminStatus,
                    }))
                  }
                >
                  <option value="draft">مسودة</option>
                  <option value="published">منشور</option>
                </select>
                <span className="admin-help">
                  {form.status === 'published'
                    ? 'هيظهر في المكتبة للجميع بعد الحفظ.'
                    : 'مش هيظهر للمستخدمين لحد ما تنشره.'}
                </span>
              </div>

              {formError && (
                <p className="admin-alert admin-alert--error" role="alert">
                  {formError}
                </p>
              )}
              {notice && (
                <p className="admin-alert admin-alert--success" role="status">
                  {notice}
                </p>
              )}

              <div className="admin-form-actions">
                <button
                  type="submit"
                  className="admin-btn admin-btn--primary"
                  disabled={saveMutation.isPending}
                >
                  {saveMutation.isPending ? (
                    <LoaderCircle size={15} className="admin-spin" aria-hidden="true" />
                  ) : (
                    <Save size={15} aria-hidden="true" />
                  )}
                  {saveMutation.isPending
                    ? 'جارٍ الحفظ…'
                    : isNew
                      ? 'إنشاء الألبوم'
                      : 'حفظ التعديلات'}
                </button>
                <Link to="/admin/albums" className="admin-btn admin-btn--ghost">
                  إلغاء
                </Link>
              </div>
            </section>

            {albumId && (
              <section className="admin-card admin-card--pad admin-danger-zone">
                <h3>حذف الألبوم</h3>
                <p className="admin-sub">هيتحذف الألبوم وترتيب كتبه، والكتب نفسها هتفضل موجودة.</p>
                <button
                  type="button"
                  className="admin-btn admin-btn--danger admin-btn--sm"
                  onClick={handleDelete}
                  disabled={deleteMutation.isPending || saveMutation.isPending}
                >
                  {deleteMutation.isPending ? (
                    <LoaderCircle size={14} className="admin-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 size={14} aria-hidden="true" />
                  )}
                  حذف الألبوم
                </button>
              </section>
            )}
          </aside>
        </div>
      </form>

      <section className="admin-card admin-card--pad" aria-labelledby="album-books-heading">
        <div className="admin-section-head">
          <div>
            <h3 id="album-books-heading">كتب الألبوم</h3>
            <p className="admin-sub">
              ضيف الكتب ورتّبها بالأسهم. الترتيب بيتحفظ لما تحفظ الألبوم.
            </p>
          </div>
          <span className="admin-count">{selectedBooks.length} كتاب</span>
        </div>

        <div className="admin-inline-form">
          <div className="admin-field admin-grow">
            <label htmlFor="album-add-book">إضافة كتاب</label>
            <select
              id="album-add-book"
              className="admin-select"
              value={addBookId}
              onChange={(event) => setAddBookId(event.target.value)}
              disabled={booksQuery.isPending}
            >
              <option value="">
                {booksQuery.isPending
                  ? 'جارٍ تحميل الكتب…'
                  : availableBooks.length === 0
                    ? 'كل الكتب مضافة بالفعل'
                    : 'اختار كتاب…'}
              </option>
              {availableBooks.map((book) => (
                <option key={book.id} value={book.id}>
                  {book.title}
                  {book.status === 'draft' ? ' (مسودة)' : ''}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            disabled={!addBookId}
            onClick={addSelectedBook}
          >
            <Plus size={15} aria-hidden="true" />
            إضافة
          </button>
        </div>

        {booksQuery.isError && (
          <div className="admin-alert admin-alert--error" role="alert">
            <span>تعذر تحميل قائمة الكتب: {errorMessage(booksQuery.error)}</span>
            <button
              type="button"
              className="admin-link-btn"
              onClick={() => void booksQuery.refetch()}
            >
              إعادة المحاولة
            </button>
          </div>
        )}

        {selectedBooks.length === 0 ? (
          <div className="admin-empty">لسه مفيش كتب في الألبوم. ضيف كتب من القائمة فوق.</div>
        ) : (
          <ol className="admin-order-list" aria-label="كتب الألبوم بالترتيب">
            {selectedBooks.map((book, index) => (
              <li key={book.id} className="admin-order-item">
                <span className="admin-order-num" aria-hidden="true">
                  {index + 1}
                </span>
                <CoverArt
                  title={book.title}
                  coverPath={book.cover_path}
                  className="admin-cover admin-cover--sm"
                />
                <div className="admin-order-main">
                  <Link
                    to="/admin/books/$bookId"
                    params={{ bookId: book.id }}
                    className="admin-book-title"
                  >
                    {book.title}
                  </Link>
                  <span className="admin-cell-sub">{book.authors?.name || '—'}</span>
                </div>
                <span
                  className={`admin-badge ${
                    book.status === 'published' ? 'admin-badge--published' : 'admin-badge--draft'
                  }`}
                >
                  {book.status === 'published' ? 'منشور' : 'مسودة'}
                </span>
                <div className="admin-row-actions">
                  <button
                    type="button"
                    className="admin-icon-btn"
                    aria-label={`تحريك ${book.title} لأعلى`}
                    title="تحريك لأعلى"
                    disabled={index === 0 || saveMutation.isPending}
                    onClick={() => moveSelected(index, -1)}
                  >
                    <ArrowUp size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="admin-icon-btn"
                    aria-label={`تحريك ${book.title} لأسفل`}
                    title="تحريك لأسفل"
                    disabled={index === selectedBooks.length - 1 || saveMutation.isPending}
                    onClick={() => moveSelected(index, 1)}
                  >
                    <ArrowDown size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="admin-icon-btn admin-icon-btn--danger"
                    aria-label={`إزالة ${book.title} من الألبوم`}
                    title="إزالة من الألبوم"
                    disabled={saveMutation.isPending}
                    onClick={() => removeSelected(book.id)}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  )
}
