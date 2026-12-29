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
import { slugify } from '@/libs/domain/format'

type TabKey = 'authors' | 'narrators' | 'genres'
type TaxonomyItem = { id: string; name: string; slug?: string }
type TaxonomyValues = { name: string; slug: string }

const TABS: { key: TabKey; label: string }[] = [
  { key: 'authors', label: 'المؤلفون' },
  { key: 'narrators', label: 'الرواة' },
  { key: 'genres', label: 'التصنيفات' },
]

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
    <div
      className="admin-card admin-card--pad"
      role="tabpanel"
      id={`taxonomy-panel-${tabKey}`}
      aria-labelledby={`taxonomy-tab-${tabKey}`}
    >
      <form className="admin-inline-form" onSubmit={(event) => void handleCreate(event)} noValidate>
        <div className="admin-field admin-grow">
          <label htmlFor={`${idPrefix}-name`}>إضافة {singular} جديد</label>
          <input
            id={`${idPrefix}-name`}
            className="admin-input"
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
          <div className="admin-field admin-grow">
            <label htmlFor={`${idPrefix}-slug`}>المعرّف (slug)</label>
            <input
              id={`${idPrefix}-slug`}
              className="admin-input"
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
        <button
          type="submit"
          className="admin-btn admin-btn--primary"
          disabled={busy || !name.trim()}
        >
          {busy ? (
            <LoaderCircle size={15} className="admin-spin" aria-hidden="true" />
          ) : (
            <Plus size={15} aria-hidden="true" />
          )}
          إضافة
        </button>
      </form>

      {formError && (
        <p className="admin-alert admin-alert--error" role="alert">
          {formError}
        </p>
      )}

      {loading ? (
        <div className="admin-empty">جارٍ التحميل…</div>
      ) : error ? (
        <div className="admin-alert admin-alert--error" role="alert">
          <span>تعذر تحميل العناصر: {errorMessage(error)}</span>
          <button type="button" className="admin-link-btn" onClick={onRetry}>
            إعادة المحاولة
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="admin-empty">{emptyText}</div>
      ) : (
        <ul className="admin-simple-list">
          {items.map((item) => {
            const rowBusy = rowBusyId === item.id
            const isEditing = editingId === item.id
            return (
              <li key={item.id} className="admin-simple-row">
                {isEditing ? (
                  <form
                    className="admin-inline-form admin-grow"
                    onSubmit={(event) => void handleEdit(event)}
                    noValidate
                  >
                    <div className="admin-field admin-grow">
                      <label className="sr-only" htmlFor={`${idPrefix}-edit-name-${item.id}`}>
                        اسم {singular}
                      </label>
                      <input
                        id={`${idPrefix}-edit-name-${item.id}`}
                        className="admin-input"
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                        autoFocus
                        maxLength={160}
                      />
                    </div>
                    {withSlug && (
                      <div className="admin-field admin-grow">
                        <label className="sr-only" htmlFor={`${idPrefix}-edit-slug-${item.id}`}>
                          معرّف {singular}
                        </label>
                        <input
                          id={`${idPrefix}-edit-slug-${item.id}`}
                          className="admin-input"
                          dir="ltr"
                          value={editSlug}
                          onChange={(event) => setEditSlug(event.target.value)}
                          maxLength={80}
                        />
                      </div>
                    )}
                    <button
                      type="submit"
                      className="admin-icon-btn"
                      aria-label="حفظ التعديل"
                      title="حفظ"
                      disabled={rowBusy || !editName.trim()}
                    >
                      {rowBusy ? (
                        <LoaderCircle size={15} className="admin-spin" aria-hidden="true" />
                      ) : (
                        <Check size={16} aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      className="admin-icon-btn"
                      aria-label="إلغاء التعديل"
                      title="إلغاء"
                      onClick={() => setEditingId(null)}
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="admin-simple-row__main">
                      <span>{item.name}</span>
                      {withSlug && item.slug && (
                        <code className="admin-code" dir="ltr">
                          {item.slug}
                        </code>
                      )}
                    </div>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="admin-icon-btn"
                        aria-label={`تعديل ${item.name}`}
                        title="تعديل"
                        disabled={rowBusy}
                        onClick={() => startEdit(item)}
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="admin-icon-btn admin-icon-btn--danger"
                        aria-label={`حذف ${item.name}`}
                        title="حذف"
                        disabled={rowBusy}
                        onClick={() => void handleDelete(item)}
                      >
                        {rowBusy ? (
                          <LoaderCircle size={15} className="admin-spin" aria-hidden="true" />
                        ) : (
                          <Trash2 size={15} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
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
      <div className="admin-page-head">
        <div>
          <h2>التصنيفات</h2>
          <p className="admin-sub">إدارة المؤلفين والرواة والتصنيفات اللي بتظهر في المكتبة والفلاتر.</p>
        </div>
      </div>

      <div className="admin-tabs admin-tabs--subtle" role="tablist" aria-label="أنواع التصنيفات">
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
            className="admin-tab"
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
