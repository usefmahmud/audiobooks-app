import { useId, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, LoaderCircle, Pencil, Plus, Trash2, X } from 'lucide-react'
import {
  AdminError,
  createAuthor,
  createGenre,
  createNarrator,
  deleteAuthor,
  deleteGenre,
  deleteNarrator,
  fetchTaxonomy,
  updateAuthor,
  updateGenre,
  updateNarrator,
} from '@/features/admin/admin-api'
import { errorMessage } from '@/features/admin/admin-utils'
import { slugify } from '@/utils/format'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type TabKey = 'authors' | 'narrators' | 'genres'
type TaxonomyItem = { id: string; name: string; slug?: string }
type TaxonomyValues = { name: string; slug: string }

const TABS: { key: TabKey; label: string }[] = [
  { key: 'authors', label: 'المؤلفون' },
  { key: 'narrators', label: 'الرواة' },
  { key: 'genres', label: 'التصنيفات' },
]

const ALERT_ERROR =
  'flex items-center justify-between gap-2.5 rounded-[var(--radius-sm)] bg-red-500/15 px-2.5 py-2 text-xs leading-normal text-red-200 [[data-theme=light]_&]:text-[#9f1c14]'
const LINK_BTN =
  'cursor-pointer whitespace-nowrap border-0 bg-transparent p-0 text-[11.5px] font-semibold text-current underline underline-offset-[3px]'
const EMPTY =
  'rounded-[var(--radius-md)] border border-dashed border-border bg-card/55 px-3.5 py-[22px] text-center text-[12.5px] text-muted-foreground'
const FIELD = 'flex min-w-0 flex-col gap-1'
const GROW = 'flex min-w-0 flex-[1_1_180px] flex-col gap-1'
const LABEL = 'text-[11.5px] leading-normal'
const INPUT = 'h-9 rounded-[var(--radius-sm)] bg-background px-2.5 text-[12.5px]'
const TABLE_TAB =
  'inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border-0 px-3 text-[12.5px] font-semibold transition-colors'

function taxonomyError(error: unknown): string {
  if (error instanceof AdminError && error.code === '23505') {
    return 'الاسم أو المعرّف ده مستخدم بالفعل.'
  }
  return errorMessage(error, 'حصل خطأ، جرّب تاني.')
}

type PanelProps = {
  tabKey: TabKey
  singular: string
  items: TaxonomyItem[]
  withSlug: boolean
  loading: boolean
  error: unknown
  onRetry: () => void
  createPlaceholder: string
  emptyText: string
  deleteMessage: (item: TaxonomyItem) => string
  onCreate: (values: TaxonomyValues) => Promise<unknown>
  onUpdate: (id: string, values: TaxonomyValues) => Promise<unknown>
  onDelete: (item: TaxonomyItem) => Promise<unknown>
  onChanged: () => void
}

function TaxonomyPanel({
  tabKey,
  singular,
  items,
  withSlug,
  loading,
  error,
  onRetry,
  createPlaceholder,
  emptyText,
  deleteMessage,
  onCreate,
  onUpdate,
  onDelete,
  onChanged,
}: PanelProps) {
  const idPrefix = useId()
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [rowBusyId, setRowBusyId] = useState<string | null>(null)
  const [formError, setFormError] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editSlug, setEditSlug] = useState('')

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault()
    const trimmed = name.trim()
    const finalSlug = withSlug ? slugify(slug.trim() || trimmed) : ''
    if (!trimmed) {
      setFormError('اكتب الاسم الأول.')
      return
    }
    if (withSlug && !finalSlug) {
      setFormError('اكتب معرّف (slug) صالح.')
      return
    }
    setBusy(true)
    setFormError('')
    try {
      await onCreate({ name: trimmed, slug: finalSlug })
      setName('')
      setSlug('')
      setSlugTouched(false)
      onChanged()
    } catch (err) {
      setFormError(taxonomyError(err))
    } finally {
      setBusy(false)
    }
  }

  function startEdit(item: TaxonomyItem) {
    setEditingId(item.id)
    setEditName(item.name)
    setEditSlug(item.slug ?? '')
    setFormError('')
  }

  async function handleEdit(event: React.FormEvent) {
    event.preventDefault()
    if (!editingId) return
    const trimmed = editName.trim()
    const finalSlug = withSlug ? slugify(editSlug.trim() || trimmed) : ''
    if (!trimmed) {
      setFormError('اكتب الاسم الأول.')
      return
    }
    if (withSlug && !finalSlug) {
      setFormError('اكتب معرّف (slug) صالح.')
      return
    }
    setRowBusyId(editingId)
    setFormError('')
    try {
      await onUpdate(editingId, { name: trimmed, slug: finalSlug })
      setEditingId(null)
      onChanged()
    } catch (err) {
      setFormError(taxonomyError(err))
    } finally {
      setRowBusyId(null)
    }
  }

  async function handleDelete(item: TaxonomyItem) {
    if (!window.confirm(deleteMessage(item))) return
    setRowBusyId(item.id)
    setFormError('')
    try {
      await onDelete(item)
      if (editingId === item.id) setEditingId(null)
      onChanged()
    } catch (err) {
      setFormError(taxonomyError(err))
    } finally {
      setRowBusyId(null)
    }
  }

  return (
    <Card
      role="tabpanel"
      className="rounded-[var(--radius-md)] p-3.5 shadow-none max-[760px]:p-3"
      id={`taxonomy-panel-${tabKey}`}
      aria-labelledby={`taxonomy-tab-${tabKey}`}
    >
      <form
        className="mb-2.5 flex flex-wrap items-end gap-2"
        onSubmit={(event) => void handleCreate(event)}
        noValidate
      >
        <div className={GROW}>
          <Label htmlFor={`${idPrefix}-name`} className={LABEL}>
            إضافة {singular} جديد
          </Label>
          <Input
            id={`${idPrefix}-name`}
            className={INPUT}
            value={name}
            onChange={(event) => {
              const value = event.target.value
              setName(value)
              if (withSlug && !slugTouched) setSlug(slugify(value))
            }}
            placeholder={createPlaceholder}
            maxLength={160}
          />
        </div>
        {withSlug && (
          <div className={GROW}>
            <Label htmlFor={`${idPrefix}-slug`} className={LABEL}>
              المعرّف (slug)
            </Label>
            <Input
              id={`${idPrefix}-slug`}
              className={INPUT}
              dir="ltr"
              value={slug}
              onChange={(event) => {
                setSlugTouched(true)
                setSlug(event.target.value)
              }}
              placeholder="riwayat"
              maxLength={80}
            />
          </div>
        )}
        <Button
          type="submit"
          size="sm"
          disabled={busy || !name.trim()}
        >
          {busy ? (
            <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
          ) : (
            <Plus size={15} aria-hidden="true" />
          )}
          إضافة
        </Button>
      </form>

      {formError && (
        <p className={`${ALERT_ERROR} m-0`} role="alert">
          {formError}
        </p>
      )}

      {loading ? (
        <div className={EMPTY}>جارٍ التحميل…</div>
      ) : error ? (
        <div className={ALERT_ERROR} role="alert">
          <span className="inline-flex items-start gap-1.5">
            تعذر تحميل العناصر: {errorMessage(error)}
          </span>
          <button type="button" className={LINK_BTN} onClick={onRetry}>
            إعادة المحاولة
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className={EMPTY}>{emptyText}</div>
      ) : (
        <ul className="m-0 mt-2 flex list-none flex-col gap-1 p-0">
          {items.map((item) => {
            const rowBusy = rowBusyId === item.id
            const isEditing = editingId === item.id
            return (
              <li
                key={item.id}
                className="flex min-h-10 flex-wrap items-center gap-2 rounded-[var(--radius-sm)] border border-border/70 bg-background px-2 py-[5px]"
              >
                {isEditing ? (
                  <form
                    className="m-0 flex flex-1 flex-wrap items-center gap-2"
                    onSubmit={(event) => void handleEdit(event)}
                    noValidate
                  >
                    <div className={GROW}>
                      <Label className="sr-only" htmlFor={`${idPrefix}-edit-name-${item.id}`}>
                        اسم {singular}
                      </Label>
                      <Input
                        id={`${idPrefix}-edit-name-${item.id}`}
                        className={INPUT}
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                        autoFocus
                        maxLength={160}
                      />
                    </div>
                    {withSlug && (
                      <div className={GROW}>
                        <Label className="sr-only" htmlFor={`${idPrefix}-edit-slug-${item.id}`}>
                          معرّف {singular}
                        </Label>
                        <Input
                          id={`${idPrefix}-edit-slug-${item.id}`}
                          className={INPUT}
                          dir="ltr"
                          value={editSlug}
                          onChange={(event) => setEditSlug(event.target.value)}
                          maxLength={80}
                        />
                      </div>
                    )}
                    <Button
                      type="submit"
                      variant="ghost"
                      size="icon"
                      className="size-[30px] rounded-[var(--radius-sm)] text-muted-foreground hover:bg-surface-raised hover:text-foreground [&_svg]:size-[15px]"
                      aria-label="حفظ التعديل"
                      title="حفظ"
                      disabled={rowBusy || !editName.trim()}
                    >
                      {rowBusy ? (
                        <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Check size={16} aria-hidden="true" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-[30px] rounded-[var(--radius-sm)] text-muted-foreground hover:bg-surface-raised hover:text-foreground [&_svg]:size-[15px]"
                      aria-label="إلغاء التعديل"
                      title="إلغاء"
                      onClick={() => setEditingId(null)}
                    >
                      <X size={16} aria-hidden="true" />
                    </Button>
                  </form>
                ) : (
                  <>
                    <div className="flex min-w-0 flex-[1_1_160px] flex-wrap items-center gap-2 text-[12.5px] font-medium">
                      <span>{item.name}</span>
                      {withSlug && item.slug && (
                        <code
                          className="rounded-md bg-surface px-1.5 py-px font-mono text-[10.5px] text-muted-foreground"
                          dir="ltr"
                        >
                          {item.slug}
                        </code>
                      )}
                    </div>
                    <div className="ms-auto flex items-center gap-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-[30px] rounded-[var(--radius-sm)] text-muted-foreground hover:bg-surface-raised hover:text-foreground [&_svg]:size-[15px]"
                        aria-label={`تعديل ${item.name}`}
                        title="تعديل"
                        disabled={rowBusy}
                        onClick={() => startEdit(item)}
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-[30px] rounded-[var(--radius-sm)] text-muted-foreground hover:bg-red-500/15 hover:text-[#ff8f8f] [[data-theme=light]_&]:hover:text-[#b42318] [&_svg]:size-[15px]"
                        aria-label={`حذف ${item.name}`}
                        title="حذف"
                        disabled={rowBusy}
                        onClick={() => void handleDelete(item)}
                      >
                        {rowBusy ? (
                          <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                        ) : (
                          <Trash2 size={15} aria-hidden="true" />
                        )}
                      </Button>
                    </div>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

export function AdminTaxonomyPage() {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<TabKey>('authors')
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const taxonomyQuery = useQuery({
    queryKey: ['admin', 'taxonomy'],
    queryFn: fetchTaxonomy,
  })
  const data = taxonomyQuery.data

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ['admin'] })
  }

  function onTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    // RTL: the next tab sits to the left.
    const direction = event.key === 'ArrowLeft' ? 1 : -1
    const nextIndex = (index + direction + TABS.length) % TABS.length
    setTab(TABS[nextIndex].key)
    tabRefs.current[nextIndex]?.focus()
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3 max-[760px]:flex-col max-[760px]:items-start max-[760px]:gap-1.5">
        <div>
          <h2 className="m-0 font-display text-[clamp(20px,2.2vw,24px)] font-bold leading-[1.3]">
            التصنيفات
          </h2>
          <p className="mt-0.5 text-xs leading-normal text-muted-foreground">
            إدارة المؤلفين والرواة والتصنيفات اللي بتظهر في المكتبة والفلاتر.
          </p>
        </div>
      </div>

      <div
        className="flex items-center gap-1 overflow-x-auto"
        role="tablist"
        aria-label="أنواع التصنيفات"
      >
        {TABS.map((entry, index) => (
          <button
            key={entry.key}
            ref={(element) => {
              tabRefs.current[index] = element
            }}
            type="button"
            role="tab"
            id={`taxonomy-tab-${entry.key}`}
            aria-selected={tab === entry.key}
            aria-controls={`taxonomy-panel-${entry.key}`}
            tabIndex={tab === entry.key ? 0 : -1}
            className={cn(
              TABLE_TAB,
              tab === entry.key
                ? 'bg-accent/15 text-accent-text'
                : 'text-muted-foreground hover:bg-surface-raised hover:text-foreground',
            )}
            onClick={() => setTab(entry.key)}
            onKeyDown={(event) => onTabKeyDown(event, index)}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {tab === 'authors' && (
        <TaxonomyPanel
          key="authors"
          tabKey="authors"
          singular="مؤلف"
          items={data?.authors ?? []}
          withSlug={false}
          loading={taxonomyQuery.isPending}
          error={taxonomyQuery.error}
          onRetry={() => void taxonomyQuery.refetch()}
          createPlaceholder="اسم المؤلف، مثال: نادية هارون"
          emptyText="لسه مفيش مؤلفين. ضيف أول مؤلف."
          deleteMessage={(item) => `حذف المؤلف «${item.name}»؟ الكتب المرتبطة بيه هتفضل من غير مؤلف.`}
          onCreate={(values) => createAuthor(values.name)}
          onUpdate={(id, values) => updateAuthor(id, values.name)}
          onDelete={(item) => deleteAuthor(item.id)}
          onChanged={refresh}
        />
      )}

      {tab === 'narrators' && (
        <TaxonomyPanel
          key="narrators"
          tabKey="narrators"
          singular="راوي"
          items={data?.narrators ?? []}
          withSlug={false}
          loading={taxonomyQuery.isPending}
          error={taxonomyQuery.error}
          onRetry={() => void taxonomyQuery.refetch()}
          createPlaceholder="اسم الراوي، مثال: كريم عادل"
          emptyText="لسه مفيش رواة. ضيف أول راوي."
          deleteMessage={(item) => `حذف الراوي «${item.name}»؟ الكتب المرتبطة بيه هتفضل من غير راوي.`}
          onCreate={(values) => createNarrator(values.name)}
          onUpdate={(id, values) => updateNarrator(id, values.name)}
          onDelete={(item) => deleteNarrator(item.id)}
          onChanged={refresh}
        />
      )}

      {tab === 'genres' && (
        <TaxonomyPanel
          key="genres"
          tabKey="genres"
          singular="تصنيف"
          items={data?.genres ?? []}
          withSlug
          loading={taxonomyQuery.isPending}
          error={taxonomyQuery.error}
          onRetry={() => void taxonomyQuery.refetch()}
          createPlaceholder="اسم التصنيف، مثال: روايات"
          emptyText="لسه مفيش تصنيفات. ضيف أول تصنيف."
          deleteMessage={(item) => `حذف التصنيف «${item.name}»؟ هيشيله من كل الكتب المرتبطة بيه.`}
          onCreate={(values) => createGenre(values)}
          onUpdate={(id, values) => updateGenre(id, values)}
          onDelete={(item) => deleteGenre(item.id)}
          onChanged={refresh}
        />
      )}
    </>
  )
}
