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
import { slugify } from '@/utils/format'
import { setAdminFlash, takeAdminFlash } from '@/features/admin/admin-flash'
import { CoverArt } from '@/components'
import { CoverField } from '@/features/admin/admin-cover-field'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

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

const ALERT_ERROR =
  'm-0 flex items-center justify-between gap-2.5 rounded-[var(--radius-sm)] bg-red-500/15 px-2.5 py-2 text-xs leading-normal text-red-200 [[data-theme=light]_&]:text-[#9f1c14]'
const ALERT_SUCCESS =
  'm-0 flex items-center justify-between gap-2.5 rounded-[var(--radius-sm)] bg-accent/15 px-2.5 py-2 text-xs leading-normal text-foreground'
const LINK_BTN =
  'cursor-pointer whitespace-nowrap border-0 bg-transparent p-0 text-[11.5px] font-semibold text-current underline underline-offset-[3px]'
const EMPTY =
  'rounded-[var(--radius-md)] border border-dashed border-border bg-card/55 px-3.5 py-[22px] text-center text-[12.5px] text-muted-foreground'
const CARD =
  'rounded-[var(--radius-md)] p-3.5 shadow-none max-[760px]:p-3'
const FIELD = 'flex min-w-0 flex-col gap-1'
const LABEL = 'text-[11.5px] leading-normal'
const INPUT = 'h-9 rounded-[var(--radius-sm)] bg-background px-2.5 text-[12.5px]'
const TEXTAREA =
  'min-h-[92px] resize-y rounded-[var(--radius-sm)] bg-background px-2.5 py-1.5 text-[12.5px]'
const SELECT =
  'h-9 w-full min-w-0 rounded-[var(--radius-sm)] border border-border bg-background px-2.5 text-[12.5px] text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50'
const HELP = 'text-[11px] leading-[1.45] text-muted-foreground'
const ICON_BTN =
  'size-[30px] rounded-[var(--radius-sm)] text-muted-foreground hover:bg-surface-raised hover:text-foreground [&_svg]:size-[15px]'
const ICON_BTN_DANGER =
  'size-[30px] rounded-[var(--radius-sm)] text-muted-foreground hover:bg-red-500/15 hover:text-[#ff8f8f] [[data-theme=light]_&]:hover:text-[#b42318] [&_svg]:size-[15px]'
const TITLE_LINK =
  'text-[12.5px] font-semibold leading-[1.45] text-foreground hover:text-accent-text'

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
    <div className="flex flex-wrap items-end justify-between gap-3 max-[760px]:flex-col max-[760px]:items-start max-[760px]:gap-1.5">
      <div>
        <Link
          to="/admin/albums"
          className="mb-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowRight size={15} aria-hidden="true" />
          كل الألبومات
        </Link>
        <h2 className="m-0 font-display text-[clamp(20px,2.2vw,24px)] font-bold leading-[1.3]">
          {isNew ? 'ألبوم جديد' : 'تعديل الألبوم'}
        </h2>
      </div>
    </div>
  )

  if (albumId && albumQuery.isPending) {
    return (
      <>
        {pageHead}
        <div className={EMPTY}>جارٍ تحميل الألبوم…</div>
      </>
    )
  }

  if (albumId && albumQuery.isError) {
    return (
      <>
        {pageHead}
        <div className={ALERT_ERROR} role="alert">
          <span className="inline-flex items-start gap-1.5">
            تعذر تحميل الألبوم: {errorMessage(albumQuery.error)}
          </span>
          <button
            type="button"
            className={LINK_BTN}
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
        className="m-0"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (!saveMutation.isPending) saveMutation.mutate()
        }}
      >
        <div className="grid grid-cols-[minmax(0,1.45fr)_minmax(250px,0.85fr)] items-start gap-3 max-[1080px]:grid-cols-1">
          <Card
            role="region"
            className={CARD}
            aria-labelledby="album-info-heading"
          >
            <div className="mb-2.5 flex flex-wrap items-start justify-between gap-3">
              <h3
                id="album-info-heading"
                className="m-0 text-sm font-bold leading-[1.3]"
              >
                بيانات الألبوم
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 max-[760px]:grid-cols-1">
              <div className={`${FIELD} col-span-full`}>
                <Label htmlFor="album-title" className={LABEL}>
                  العنوان
                </Label>
                <Input
                  id="album-title"
                  className={INPUT}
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
              <div className={`${FIELD} col-span-full`}>
                <Label htmlFor="album-slug" className={LABEL}>
                  المعرّف (slug)
                </Label>
                <Input
                  id="album-slug"
                  className={INPUT}
                  dir="ltr"
                  value={form.slug}
                  onChange={(event) => {
                    setSlugTouched(true)
                    setForm((previous) => ({ ...previous, slug: event.target.value }))
                  }}
                  maxLength={120}
                  placeholder="rihla-fi-al-adab"
                />
                <span className={HELP}>
                  بيظهر في رابط الألبوم. بيتولّد من العنوان، وتقدر تعدّله.
                </span>
              </div>
              <div className={`${FIELD} col-span-full`}>
                <Label htmlFor="album-description" className={LABEL}>
                  الوصف
                </Label>
                <Textarea
                  id="album-description"
                  className={TEXTAREA}
                  rows={4}
                  value={form.description}
                  onChange={(event) =>
                    setForm((previous) => ({ ...previous, description: event.target.value }))
                  }
                  placeholder="نبذة قصيرة عن الألبوم"
                />
              </div>
            </div>
          </Card>

          <aside className="flex min-w-0 flex-col gap-3">
            <Card
              role="region"
              className={CARD}
              aria-labelledby="album-cover-heading"
            >
              <div className="mb-2.5 flex flex-wrap items-start justify-between gap-3">
                <h3
                  id="album-cover-heading"
                  className="m-0 text-sm font-bold leading-[1.3]"
                >
                  الغلاف والحالة
                </h3>
              </div>
              <CoverField
                title={form.title}
                value={coverPath}
                onChange={setCoverPath}
                disabled={saveMutation.isPending}
              />
              <div className={FIELD}>
                <Label htmlFor="album-status" className={LABEL}>
                  الحالة
                </Label>
                <select
                  id="album-status"
                  className={SELECT}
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
                <span className={HELP}>
                  {form.status === 'published'
                    ? 'هيظهر في المكتبة للجميع بعد الحفظ.'
                    : 'مش هيظهر للمستخدمين لحد ما تنشره.'}
                </span>
              </div>

              {formError && (
                <p className={`${ALERT_ERROR} mt-2.5`} role="alert">
                  {formError}
                </p>
              )}
              {notice && (
                <p className={`${ALERT_SUCCESS} mt-2.5`} role="status">
                  {notice}
                </p>
              )}

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <Button
                  type="submit"
                  size="sm"
                  className="flex-1 gap-1.5"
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
                      ? 'إنشاء الألبوم'
                      : 'حفظ التعديلات'}
                </Button>
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground"
                >
                  <Link to="/admin/albums">إلغاء</Link>
                </Button>
              </div>
            </Card>

            {albumId && (
              <Card
                role="region"
                className={`${CARD} border-red-500/35`}
                aria-labelledby="album-delete-heading"
              >
                <h3
                  id="album-delete-heading"
                  className="m-0 mb-1 text-sm font-bold leading-[1.3]"
                >
                  حذف الألبوم
                </h3>
                <p className="mb-2.5 mt-0.5 text-xs leading-normal text-muted-foreground">
                  هيتحذف الألبوم وترتيب كتبه، والكتب نفسها هتفضل موجودة.
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-[30px] gap-[5px] bg-red-500/15 px-2.5 text-[11.5px] text-[#ff8f8f] hover:bg-red-500/25 [[data-theme=light]_&]:text-[#b42318]"
                  onClick={handleDelete}
                  disabled={deleteMutation.isPending || saveMutation.isPending}
                >
                  {deleteMutation.isPending ? (
                    <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 size={14} aria-hidden="true" />
                  )}
                  حذف الألبوم
                </Button>
              </Card>
            )}
          </aside>
        </div>
      </form>

      <Card
        role="region"
        className={CARD}
        aria-labelledby="album-books-heading"
      >
        <div className="mb-2.5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3
              id="album-books-heading"
              className="m-0 text-sm font-bold leading-[1.3]"
            >
              كتب الألبوم
            </h3>
            <p className="mt-0.5 text-xs leading-normal text-muted-foreground">
              ضيف الكتب ورتّبها بالأسهم. الترتيب بيتحفظ لما تحفظ الألبوم.
            </p>
          </div>
          <span className="whitespace-nowrap text-[11.5px] text-muted-foreground">
            {selectedBooks.length} كتاب
          </span>
        </div>

        <div className="mb-2.5 flex flex-wrap items-end gap-2">
          <div className={`${FIELD} flex-[1_1_180px]`}>
            <Label htmlFor="album-add-book" className={LABEL}>
              إضافة كتاب
            </Label>
            <select
              id="album-add-book"
              className={SELECT}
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
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="border border-border"
            disabled={!addBookId}
            onClick={addSelectedBook}
          >
            <Plus size={15} aria-hidden="true" />
            إضافة
          </Button>
        </div>

        {booksQuery.isError && (
          <div className={ALERT_ERROR} role="alert">
            <span className="inline-flex items-start gap-1.5">
              تعذر تحميل قائمة الكتب: {errorMessage(booksQuery.error)}
            </span>
            <button
              type="button"
              className={LINK_BTN}
              onClick={() => void booksQuery.refetch()}
            >
              إعادة المحاولة
            </button>
          </div>
        )}

        {selectedBooks.length === 0 ? (
          <div className={EMPTY}>لسه مفيش كتب في الألبوم. ضيف كتب من القائمة فوق.</div>
        ) : (
          <ol className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="كتب الألبوم بالترتيب">
            {selectedBooks.map((book, index) => (
              <li
                key={book.id}
                className="flex flex-wrap items-center gap-2 rounded-[var(--radius-sm)] border border-border bg-background px-2 py-1.5"
              >
                <span
                  className="inline-grid size-[22px] flex-none place-items-center rounded-[7px] bg-surface text-[10.5px] font-semibold text-muted-foreground"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <CoverArt
                  title={book.title}
                  coverPath={book.cover_path}
                  className="w-7 shrink-0 gap-0 rounded-[5px] p-0 text-[0px] [&_svg]:size-[12px]"
                />
                <div className="flex min-w-0 flex-[1_1_140px] flex-col gap-px">
                  <Link
                    to="/admin/books/$bookId"
                    params={{ bookId: book.id }}
                    className={TITLE_LINK}
                  >
                    {book.title}
                  </Link>
                  <span className="block text-[11px] text-muted-foreground">
                    {book.authors?.name || '—'}
                  </span>
                </div>
                <Badge
                  variant={book.status === 'published' ? 'accent' : 'secondary'}
                  className={
                    book.status === 'published'
                      ? undefined
                      : 'border-transparent bg-muted-foreground/15 text-muted-foreground'
                  }
                >
                  {book.status === 'published' ? 'منشور' : 'مسودة'}
                </Badge>
                <div className="ms-auto flex items-center gap-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={ICON_BTN}
                    aria-label={`تحريك ${book.title} لأعلى`}
                    title="تحريك لأعلى"
                    disabled={index === 0 || saveMutation.isPending}
                    onClick={() => moveSelected(index, -1)}
                  >
                    <ArrowUp size={15} aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={ICON_BTN}
                    aria-label={`تحريك ${book.title} لأسفل`}
                    title="تحريك لأسفل"
                    disabled={index === selectedBooks.length - 1 || saveMutation.isPending}
                    onClick={() => moveSelected(index, 1)}
                  >
                    <ArrowDown size={15} aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={ICON_BTN_DANGER}
                    aria-label={`إزالة ${book.title} من الألبوم`}
                    title="إزالة من الألبوم"
                    disabled={saveMutation.isPending}
                    onClick={() => removeSelected(book.id)}
                  >
                    <X size={15} aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </>
  )
}
