import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, LoaderCircle, Save, Trash2 } from 'lucide-react'
import {
  AdminError,
  createBook,
  deleteBook,
  fetchAdminBook,
  fetchTaxonomy,
  setBookGenres,
  updateBook,
  type AdminBookDetails,
  type BookWriteInput,
} from '@/features/admin/admin-api'
import { publishedAtFor, errorMessage, type AdminStatus } from '@/features/admin/admin-utils'
import { slugify } from '@/libs/domain/format'
import { setAdminFlash, takeAdminFlash } from '@/features/admin/admin-flash'
import { CoverField } from '@/features/admin/admin-cover-field'
import { ChapterManager } from '@/features/admin/admin-chapter-manager'

type BookFormState = {
  title: string
  slug: string
  description: string
  author_id: string
  narrator_id: string
  language: string
  status: AdminStatus
  rights_note: string
}

const emptyForm: BookFormState = {
  title: '',
  slug: '',
  description: '',
  author_id: '',
  narrator_id: '',
  language: 'ar',
  status: 'draft',
  rights_note: '',
}

function formFromBook(book: AdminBookDetails): BookFormState {
  return {
    title: book.title,
    slug: book.slug,
    description: book.description ?? '',
    author_id: book.author_id ?? '',
    narrator_id: book.narrator_id ?? '',
    language: book.language || 'ar',
    status: book.status,
    rights_note: book.rights_note ?? '',
  }
}

function saveError(error: unknown): string {
  if (error instanceof AdminError && error.code === '23505') {
    return 'المعرّف (slug) ده مستخدم بالفعل. جرّب معرّف تاني.'
  }
  return errorMessage(error, 'تعذر حفظ الكتاب.')
}

export function AdminBookEditorPage() {
  const params = useParams({ strict: false }) as { bookId?: string }
  const bookId = params.bookId
  const isNew = !bookId
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [form, setForm] = useState<BookFormState>(emptyForm)
  const [slugTouched, setSlugTouched] = useState(false)
  const [coverPath, setCoverPath] = useState<string | null>(null)
  const [genreIds, setGenreIds] = useState<string[]>([])
  const [initializedId, setInitializedId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [formError, setFormError] = useState('')

  const bookQuery = useQuery({
    queryKey: ['admin', 'book', bookId],
    queryFn: () => fetchAdminBook(bookId as string),
    enabled: Boolean(bookId),
  })
  const taxonomyQuery = useQuery({
    queryKey: ['admin', 'taxonomy'],
    queryFn: fetchTaxonomy,
  })
  const book = bookQuery.data

  useEffect(() => {
    if (!book || initializedId === book.id) return
    setInitializedId(book.id)
    setForm(formFromBook(book))
    setCoverPath(book.cover_path)
    setGenreIds((book.book_genres ?? []).map((entry) => entry.genre_id))
    setSlugTouched(true)
  }, [book, initializedId])

  // Reset when the same mounted editor switches from an existing book to "new".
  useEffect(() => {
    if (!bookId && initializedId !== null) {
      setInitializedId(null)
      setForm(emptyForm)
      setCoverPath(null)
      setGenreIds([])
      setSlugTouched(false)
      setNotice('')
      setFormError('')
    }
  }, [bookId, initializedId])

  useEffect(() => {
    const flash = takeAdminFlash()
    if (flash) setFormError(flash)
  }, [])

  const saveMutation = useMutation({
    mutationFn: async () => {
      const title = form.title.trim()
      const slug = slugify(form.slug.trim() || form.title)
      if (!title) throw new Error('اكتب عنوان الكتاب الأول.')
      if (!slug) throw new Error('اكتب معرّف (slug) صالح للكتاب.')

      const payload: BookWriteInput = {
        title,
        slug,
        description: form.description.trim(),
        cover_path: coverPath,
        author_id: form.author_id || null,
        narrator_id: form.narrator_id || null,
        language: form.language || 'ar',
        status: form.status,
        rights_note: form.rights_note.trim() || null,
        published_at: publishedAtFor(form.status, book?.published_at ?? null),
      }

      let id = bookId
      const created = !id
      if (id) {
        await updateBook(id, payload)
      } else {
        id = (await createBook(payload)).id
      }

      let warning = ''
      try {
        await setBookGenres(id, genreIds)
      } catch (err) {
        warning = errorMessage(err, 'تعذر حفظ التصنيفات.')
      }
      return { id, created, warning }
    },
    onSuccess: (result) => {
      setFormError('')
      setNotice('تم حفظ الكتاب.')
      void queryClient.invalidateQueries({ queryKey: ['admin', 'books'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'book', result.id] })

      if (result.warning) {
        const message = `اتحفظ الكتاب بس التصنيفات محصلتش: ${result.warning}. افتح الكتاب واحفظ تاني.`
        setNotice('')
        setFormError(message)
        if (result.created) setAdminFlash(message)
      }
      if (result.created) {
        void navigate({
          to: '/admin/books/$bookId',
          params: { bookId: result.id },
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
    mutationFn: () => deleteBook(bookId as string),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'books'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
      queryClient.removeQueries({ queryKey: ['admin', 'book', bookId] })
      void navigate({ to: '/admin/books' })
    },
    onError: (err) => {
      setNotice('')
      setFormError(errorMessage(err, 'تعذر حذف الكتاب.'))
    },
  })

  function handleDelete() {
    if (!bookId) return
    if (
      !window.confirm(
        `حذف كتاب «${form.title || book?.title || ''}»؟ هيتم حذف فصوله كمان، ومش هينفع نرجّعه.`,
      )
    ) {
      return
    }
    deleteMutation.mutate()
  }

  const taxonomy = taxonomyQuery.data
  const authors = taxonomy?.authors ?? []
  const narrators = taxonomy?.narrators ?? []
  const genres = taxonomy?.genres ?? []

  const pageHead = (
    <div className="admin-page-head">
      <div>
        <Link to="/admin/books" className="admin-back-link">
          <ArrowRight size={15} aria-hidden="true" />
          كل الكتب
        </Link>
        <h2>{isNew ? 'كتاب جديد' : 'تعديل الكتاب'}</h2>
      </div>
    </div>
  )

  if (bookId && bookQuery.isPending) {
    return (
      <>
        {pageHead}
        <div className="admin-empty">جارٍ تحميل الكتاب…</div>
      </>
    )
  }

  if (bookId && bookQuery.isError) {
    return (
      <>
        {pageHead}
        <div className="admin-alert admin-alert--error" role="alert">
          <span>تعذر تحميل الكتاب: {errorMessage(bookQuery.error)}</span>
          <button type="button" className="admin-link-btn" onClick={() => void bookQuery.refetch()}>
            إعادة المحاولة
          </button>
        </div>
      </>
    )
  }

  return (
    <>
      {pageHead}

      {taxonomyQuery.isError && (
        <div className="admin-alert admin-alert--error" role="alert">
          <span>تعذر تحميل المؤلفين والتصنيفات: {errorMessage(taxonomyQuery.error)}</span>
          <button
            type="button"
            className="admin-link-btn"
            onClick={() => void taxonomyQuery.refetch()}
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      <form
        className="admin-editor"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (!saveMutation.isPending) saveMutation.mutate()
        }}
      >
        <div className="admin-editor-grid">
          <div className="admin-stack">
            <section className="admin-card admin-card--pad" aria-labelledby="book-info-heading">
              <div className="admin-section-head">
                <h3 id="book-info-heading">بيانات الكتاب</h3>
              </div>
              <div className="admin-form-grid">
                <div className="admin-field admin-field--full">
                  <label htmlFor="book-title">العنوان</label>
                  <input
                    id="book-title"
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
                    placeholder="مثال: طريق الملح"
                  />
                </div>
                <div className="admin-field admin-field--full">
                  <label htmlFor="book-slug">المعرّف (slug)</label>
                  <input
                    id="book-slug"
                    className="admin-input"
                    dir="ltr"
                    value={form.slug}
                    onChange={(event) => {
                      setSlugTouched(true)
                      setForm((previous) => ({ ...previous, slug: event.target.value }))
                    }}
                    maxLength={120}
                    placeholder="tariq-al-milh"
                  />
                  <span className="admin-help">
                    بيظهر في رابط الكتاب. بيتولّد من العنوان، وتقدر تعدّله.
                  </span>
                </div>
                <div className="admin-field admin-field--full">
                  <label htmlFor="book-description">الوصف</label>
                  <textarea
                    id="book-description"
                    className="admin-textarea"
                    rows={4}
                    value={form.description}
                    onChange={(event) =>
                      setForm((previous) => ({ ...previous, description: event.target.value }))
                    }
                    placeholder="نبذة قصيرة عن الكتاب"
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="book-author">المؤلف</label>
                  <select
                    id="book-author"
                    className="admin-select"
                    value={form.author_id}
                    onChange={(event) =>
                      setForm((previous) => ({ ...previous, author_id: event.target.value }))
                    }
                  >
                    <option value="">بدون مؤلف</option>
                    {authors.map((author) => (
                      <option key={author.id} value={author.id}>
                        {author.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="book-narrator">الراوي</label>
                  <select
                    id="book-narrator"
                    className="admin-select"
                    value={form.narrator_id}
                    onChange={(event) =>
                      setForm((previous) => ({ ...previous, narrator_id: event.target.value }))
                    }
                  >
                    <option value="">بدون راوي</option>
                    {narrators.map((narrator) => (
                      <option key={narrator.id} value={narrator.id}>
                        {narrator.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="book-language">اللغة</label>
                  <select
                    id="book-language"
                    className="admin-select"
                    value={form.language}
                    onChange={(event) =>
                      setForm((previous) => ({ ...previous, language: event.target.value }))
                    }
                  >
                    <option value="ar">العربية</option>
                    <option value="en">الإنجليزية</option>
                    <option value="fr">الفرنسية</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="book-rights">ملاحظات الحقوق</label>
                  <input
                    id="book-rights"
                    className="admin-input"
                    value={form.rights_note}
                    onChange={(event) =>
                      setForm((previous) => ({ ...previous, rights_note: event.target.value }))
                    }
                    placeholder="مصدر الترخيص أو ملاحظات"
                  />
                </div>
              </div>
            </section>

            <section className="admin-card admin-card--pad" aria-labelledby="book-genres-heading">
              <div className="admin-section-head">
                <div>
                  <h3 id="book-genres-heading">التصنيفات</h3>
                  <p className="admin-sub">اختار التصنيفات اللي الكتاب ينتمي ليها.</p>
                </div>
                <Link to="/admin/taxonomy" className="admin-link">
                  إدارة التصنيفات
                </Link>
              </div>
              {taxonomyQuery.isPending ? (
                <div className="admin-empty">جارٍ تحميل التصنيفات…</div>
              ) : genres.length === 0 ? (
                <div className="admin-empty">
                  لسه مفيش تصنيفات. ضيفها من{' '}
                  <Link to="/admin/taxonomy" className="admin-link">
                    صفحة التصنيفات
                  </Link>
                  .
                </div>
              ) : (
                <div className="admin-check-grid" role="group" aria-label="تصنيفات الكتاب">
                  {genres.map((genre) => {
                    const checked = genreIds.includes(genre.id)
                    return (
                      <label
                        key={genre.id}
                        className={`admin-check${checked ? ' is-checked' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setGenreIds((previous) =>
                              checked
                                ? previous.filter((id) => id !== genre.id)
                                : [...previous, genre.id],
                            )
                          }
                        />
                        <span>{genre.name}</span>
                      </label>
                    )
                  })}
                </div>
              )}
            </section>
          </div>

          <aside className="admin-stack">
            <section className="admin-card admin-card--pad" aria-labelledby="book-cover-heading">
              <div className="admin-section-head">
                <h3 id="book-cover-heading">الغلاف والحالة</h3>
              </div>
              <CoverField
                title={form.title}
                value={coverPath}
                onChange={setCoverPath}
                disabled={saveMutation.isPending}
              />
              <div className="admin-field">
                <label htmlFor="book-status">الحالة</label>
                <select
                  id="book-status"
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
                      ? 'إنشاء الكتاب'
                      : 'حفظ التعديلات'}
                </button>
                <Link to="/admin/books" className="admin-btn admin-btn--ghost">
                  إلغاء
                </Link>
              </div>
            </section>

            {bookId && (
              <section className="admin-card admin-card--pad admin-danger-zone">
                <h3>حذف الكتاب</h3>
                <p className="admin-sub">
                  هيتحذف الكتاب وفصوله وربطه بالتصنيفات والألبومات.
                </p>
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
                  حذف الكتاب
                </button>
              </section>
            )}
          </aside>
        </div>
      </form>

      {bookId ? (
        <ChapterManager bookId={bookId} />
      ) : (
        <div className="admin-card admin-card--pad admin-empty">
          احفظ الكتاب الأول عشان تقدر ترفع الفصول وتدير ترتيبها.
        </div>
      )}
    </>
  )
}
