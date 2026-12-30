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
  queueReleaseNotification,
  updateBook,
  type AdminBookDetails,
  type BookWriteInput,
} from '@/features/admin/admin-api'
import { publishedAtFor, errorMessage, type AdminStatus } from '@/features/admin/admin-utils'
import { slugify } from '@/utils/format'
import { setAdminFlash, takeAdminFlash } from '@/features/admin/admin-flash'
import { CoverField } from '@/features/admin/admin-cover-field'
import { ChapterManager } from '@/features/admin/admin-chapter-manager'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/utils/cn'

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

const selectClass =
  'h-11 w-full rounded-[var(--radius-md)] border border-border bg-card px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30'

const alertErrorClass =
  'flex items-center justify-between gap-2.5 rounded-[var(--radius-sm)] bg-red-500/15 px-2.5 py-2 text-xs leading-normal text-[light-dark(#9f1c14,#ffb4b4)]'

const linkBtnClass = 'whitespace-nowrap text-[11.5px] font-semibold underline underline-offset-[3px]'

const cardClass = 'rounded-[var(--radius-md)] p-3.5 shadow-none'

const fieldClass = 'flex min-w-0 flex-col gap-1'

const subClass = 'mt-0.5 text-xs leading-normal text-muted-foreground'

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
      const becomingPublished = form.status === 'published' && book?.status !== 'published'
      if (id) {
        await updateBook(id, payload)
      } else {
        id = (await createBook(payload)).id
      }
      if (becomingPublished && id) {
        void queueReleaseNotification(id).catch(() => undefined)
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
    <div>
      <Link
        to="/admin/books"
        className="mb-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowRight size={15} aria-hidden="true" />
        كل الكتب
      </Link>
      <h2 className="font-display text-xl leading-tight font-bold sm:text-2xl">
        {isNew ? 'كتاب جديد' : 'تعديل الكتاب'}
      </h2>
    </div>
  )

  if (bookId && bookQuery.isPending) {
    return (
      <div className="flex min-w-0 flex-col gap-3.5 text-[13px]">
        {pageHead}
        <div className="rounded-[var(--radius-md)] border border-dashed border-border bg-card/55 px-3.5 py-5 text-center text-[12.5px] text-muted-foreground">
          جارٍ تحميل الكتاب…
        </div>
      </div>
    )
  }

  if (bookId && bookQuery.isError) {
    return (
      <div className="flex min-w-0 flex-col gap-3.5 text-[13px]">
        {pageHead}
        <div className={alertErrorClass} role="alert">
          <span>تعذر تحميل الكتاب: {errorMessage(bookQuery.error)}</span>
          <button type="button" className={linkBtnClass} onClick={() => void bookQuery.refetch()}>
            إعادة المحاولة
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-3.5 text-[13px]">
      {pageHead}

      {taxonomyQuery.isError && (
        <div className={alertErrorClass} role="alert">
          <span>تعذر تحميل المؤلفين والتصنيفات: {errorMessage(taxonomyQuery.error)}</span>
          <button
            type="button"
            className={linkBtnClass}
            onClick={() => void taxonomyQuery.refetch()}
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      <form
        className="m-0"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (!saveMutation.isPending) saveMutation.mutate()
        }}
      >
        <div className="grid grid-cols-1 items-start gap-3 min-[1081px]:grid-cols-[minmax(0,1.45fr)_minmax(250px,0.85fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            <Card className={cardClass} aria-labelledby="book-info-heading">
              <div className="mb-2.5 flex flex-wrap items-start justify-between gap-3">
                <h3 id="book-info-heading" className="text-sm leading-tight font-bold">
                  بيانات الكتاب
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 min-[761px]:grid-cols-2">
                <div className={cn(fieldClass, 'col-span-full')}>
                  <Label htmlFor="book-title">العنوان</Label>
                  <Input
                    id="book-title"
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
                <div className={cn(fieldClass, 'col-span-full')}>
                  <Label htmlFor="book-slug">المعرّف (slug)</Label>
                  <Input
                    id="book-slug"
                    dir="ltr"
                    value={form.slug}
                    onChange={(event) => {
                      setSlugTouched(true)
                      setForm((previous) => ({ ...previous, slug: event.target.value }))
                    }}
                    maxLength={120}
                    placeholder="tariq-al-milh"
                  />
                  <span className="text-[11px] leading-[1.45] text-muted-foreground">
                    بيظهر في رابط الكتاب. بيتولّد من العنوان، وتقدر تعدّله.
                  </span>
                </div>
                <div className={cn(fieldClass, 'col-span-full')}>
                  <Label htmlFor="book-description">الوصف</Label>
                  <Textarea
                    id="book-description"
                    rows={4}
                    className="min-h-[92px]"
                    value={form.description}
                    onChange={(event) =>
                      setForm((previous) => ({ ...previous, description: event.target.value }))
                    }
                    placeholder="نبذة قصيرة عن الكتاب"
                  />
                </div>
                <div className={fieldClass}>
                  <Label htmlFor="book-author">المؤلف</Label>
                  <select
                    id="book-author"
                    className={selectClass}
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
                <div className={fieldClass}>
                  <Label htmlFor="book-narrator">الراوي</Label>
                  <select
                    id="book-narrator"
                    className={selectClass}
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
                <div className={fieldClass}>
                  <Label htmlFor="book-language">اللغة</Label>
                  <select
                    id="book-language"
                    className={selectClass}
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
                <div className={fieldClass}>
                  <Label htmlFor="book-rights">ملاحظات الحقوق</Label>
                  <Input
                    id="book-rights"
                    value={form.rights_note}
                    onChange={(event) =>
                      setForm((previous) => ({ ...previous, rights_note: event.target.value }))
                    }
                    placeholder="مصدر الترخيص أو ملاحظات"
                  />
                </div>
              </div>
            </Card>

            <Card className={cardClass} aria-labelledby="book-genres-heading">
              <div className="mb-2.5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 id="book-genres-heading" className="text-sm leading-tight font-bold">
                    التصنيفات
                  </h3>
                  <p className={subClass}>اختار التصنيفات اللي الكتاب ينتمي ليها.</p>
                </div>
                <Link
                  to="/admin/taxonomy"
                  className="text-xs font-semibold text-accent-text hover:underline hover:underline-offset-[3px]"
                >
                  إدارة التصنيفات
                </Link>
              </div>
              {taxonomyQuery.isPending ? (
                <div className="rounded-[var(--radius-md)] border border-dashed border-border bg-card/55 px-3.5 py-5 text-center text-[12.5px] text-muted-foreground">
                  جارٍ تحميل التصنيفات…
                </div>
              ) : genres.length === 0 ? (
                <div className="rounded-[var(--radius-md)] border border-dashed border-border bg-card/55 px-3.5 py-5 text-center text-[12.5px] text-muted-foreground">
                  لسه مفيش تصنيفات. ضيفها من{' '}
                  <Link
                    to="/admin/taxonomy"
                    className="font-semibold text-accent-text hover:underline hover:underline-offset-[3px]"
                  >
                    صفحة التصنيفات
                  </Link>
                  .
                </div>
              ) : (
                <div
                  className="flex flex-wrap gap-1.5"
                  role="group"
                  aria-label="تصنيفات الكتاب"
                >
                  {genres.map((genre) => {
                    const checked = genreIds.includes(genre.id)
                    return (
                      <label
                        key={genre.id}
                        className={cn(
                          'inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border bg-background px-3 text-xs transition-colors',
                          checked
                            ? 'border-primary/55 bg-primary/12'
                            : 'border-border hover:border-primary/45',
                        )}
                      >
                        <input
                          type="checkbox"
                          className="m-0 size-3.5 accent-primary"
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
            </Card>
          </div>

          <aside className="flex min-w-0 flex-col gap-3">
            <Card className={cardClass} aria-labelledby="book-cover-heading">
              <div className="mb-2.5 flex flex-wrap items-start justify-between gap-3">
                <h3 id="book-cover-heading" className="text-sm leading-tight font-bold">
                  الغلاف والحالة
                </h3>
              </div>
              <CoverField
                title={form.title}
                value={coverPath}
                onChange={setCoverPath}
                disabled={saveMutation.isPending}
              />
              <div className={cn(fieldClass, 'mt-3')}>
                <Label htmlFor="book-status">الحالة</Label>
                <select
                  id="book-status"
                  className={selectClass}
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
                <span className="text-[11px] leading-[1.45] text-muted-foreground">
                  {form.status === 'published'
                    ? 'هيظهر في المكتبة للجميع بعد الحفظ.'
                    : 'مش هيظهر للمستخدمين لحد ما تنشره.'}
                </span>
              </div>

              {formError && (
                <p className={cn(alertErrorClass, 'mt-3')} role="alert">
                  {formError}
                </p>
              )}
              {notice && (
                <p
                  className="mt-3 rounded-[var(--radius-sm)] bg-primary/15 px-2.5 py-2 text-xs leading-normal text-foreground"
                  role="status"
                >
                  {notice}
                </p>
              )}

              <div className="mt-1 flex flex-wrap items-center gap-2 pt-2">
                <Button
                  type="submit"
                  className="flex-1 basis-auto"
                  disabled={saveMutation.isPending}
                >
                  {saveMutation.isPending ? (
                    <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Save size={15} aria-hidden="true" />
                  )}
                  {saveMutation.isPending
                    ? 'جارٍ الحفظ…'
                    : isNew
                      ? 'إنشاء الكتاب'
                      : 'حفظ التعديلات'}
                </Button>
                <Button asChild variant="ghost" className="text-muted-foreground hover:text-foreground">
                  <Link to="/admin/books">إلغاء</Link>
                </Button>
              </div>
            </Card>

            {bookId && (
              <Card
                className="rounded-[var(--radius-md)] border-red-500/35 p-3.5 shadow-none"
                aria-labelledby="book-danger-heading"
              >
                <h3 id="book-danger-heading" className="mb-1 text-sm leading-tight font-bold">
                  حذف الكتاب
                </h3>
                <p className={cn(subClass, 'mb-2.5')}>
                  هيتحذف الكتاب وفصوله وربطه بالتصنيفات والألبومات.
                </p>
                <Button
                  type="button"
                  variant="destructive"
                  className="h-11 px-3 text-xs"
                  onClick={handleDelete}
                  disabled={deleteMutation.isPending || saveMutation.isPending}
                >
                  {deleteMutation.isPending ? (
                    <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 size={14} aria-hidden="true" />
                  )}
                  حذف الكتاب
                </Button>
              </Card>
            )}
          </aside>
        </div>
      </form>

      {bookId ? (
        <ChapterManager bookId={bookId} />
      ) : (
        <div className="rounded-[var(--radius-md)] border border-dashed border-border bg-card/55 px-3.5 py-5 text-center text-[12.5px] text-muted-foreground">
          احفظ الكتاب الأول عشان تقدر ترفع الفصول وتدير ترتيبها.
        </div>
      )}
    </div>
  )
}
