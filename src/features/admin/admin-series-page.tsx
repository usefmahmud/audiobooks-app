import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ListOrdered, Plus, Trash2 } from 'lucide-react'
import { fetchBooks } from '@/services/api'
import { supabase } from '@/services/api/client'
import type { Series } from '@/types'
import { slugify } from '@/utils/format'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

type AdminSeries = Omit<Series, 'book_series'> & { book_series?: { position: number; book_id?: string; books: { id: string; title: string } | null }[] }

async function fetchAdminSeries(): Promise<AdminSeries[]> {
  const { data, error } = await supabase
    .from('series')
    .select('*, book_series(position, book_id, books(id, title))')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as AdminSeries[]
}

export function AdminSeriesPage() {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const seriesQuery = useQuery({ queryKey: ['admin', 'series'], queryFn: fetchAdminSeries })
  const booksQuery = useQuery({ queryKey: ['books'], queryFn: fetchBooks })
  const series = useMemo(() => seriesQuery.data ?? [], [seriesQuery.data])
  const books = booksQuery.data ?? []

  async function createSeries() {
    if (!title.trim()) return
    setError('')
    const { error: insertError } = await supabase.from('series').insert({
      title: title.trim(),
      slug: slugify(title.trim()) || `series-${Date.now()}`,
      description: description.trim(),
      status: 'draft',
    })
    if (insertError) setError(insertError.message)
    else {
      setTitle('')
      setDescription('')
      await queryClient.invalidateQueries({ queryKey: ['admin', 'series'] })
      await queryClient.invalidateQueries({ queryKey: ['series-list'] })
    }
  }

  async function toggleStatus(item: AdminSeries) {
    const next = item.status === 'published' ? 'draft' : 'published'
    const { error: updateError } = await supabase
      .from('series')
      .update({ status: next, published_at: next === 'published' ? new Date().toISOString() : null })
      .eq('id', item.id)
    if (updateError) setError(updateError.message)
    else {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'series'] })
      await queryClient.invalidateQueries({ queryKey: ['series-list'] })
    }
  }

  async function toggleBook(item: AdminSeries, bookId: string, checked: boolean) {
    setError('')
    if (checked) {
      const nextPosition = (item.book_series?.length ?? 0) + 1
      const { error: insertError } = await supabase.from('book_series').insert({ series_id: item.id, book_id: bookId, position: nextPosition })
      if (insertError) setError(insertError.message)
    } else {
      const { error: deleteError } = await supabase.from('book_series').delete().eq('series_id', item.id).eq('book_id', bookId)
      if (deleteError) setError(deleteError.message)
    }
    await queryClient.invalidateQueries({ queryKey: ['admin', 'series'] })
    await queryClient.invalidateQueries({ queryKey: ['series-list'] })
  }

  async function deleteSeries(item: AdminSeries) {
    if (!window.confirm(`حذف سلسلة «${item.title}»؟`)) return
    const { error: deleteError } = await supabase.from('series').delete().eq('id', item.id)
    if (deleteError) setError(deleteError.message)
    else {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'series'] })
      await queryClient.invalidateQueries({ queryKey: ['series-list'] })
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="m-0 flex items-center gap-2 font-display text-[clamp(20px,2.2vw,24px)] font-bold leading-[1.3]">
            <ListOrdered size={21} aria-hidden="true" /> السلاسل
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">سلاسل مرتبة تجمع الكتب بترتيب القراءة/الاستماع.</p>
        </div>
      </div>

      {error && <p role="alert" className="m-0 rounded-[var(--radius-sm)] bg-red-500/15 px-3 py-2.5 text-xs text-foreground">{error}</p>}

      <Card className="flex flex-col gap-2.5 p-4">
        <p className="m-0 text-xs font-semibold">سلسلة جديدة</p>
        <div className="grid gap-2 md:grid-cols-2">
          <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="عنوان السلسلة" aria-label="عنوان السلسلة" className="h-11" />
          <Input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="وصف مختصر" aria-label="وصف السلسلة" className="h-11" />
        </div>
        <Button type="button" className="h-11 w-fit gap-1.5" onClick={() => void createSeries()} disabled={!title.trim()}>
          <Plus size={16} /> إنشاء
        </Button>
      </Card>

      {seriesQuery.isLoading ? <p className="text-sm text-muted-foreground">جارٍ التحميل…</p> : series.length ? (
        <div className="flex flex-col gap-3">
          {series.map((item) => {
            const selected = new Set((item.book_series ?? []).map((row) => row.book_id ?? row.books?.id).filter(Boolean))
            return (
              <Card key={item.id} className="flex flex-col gap-2.5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <strong className="block truncate text-sm">{item.title}</strong>
                    <span className="text-[11px] text-muted-foreground">{item.slug} · {item.status === 'published' ? 'منشورة' : 'مسودة'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button type="button" variant="outline" size="sm" className="h-10 text-xs" onClick={() => void toggleStatus(item)}>
                      {item.status === 'published' ? 'إلغاء النشر' : 'نشر'}
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="size-10 text-muted-foreground" onClick={() => void deleteSeries(item)} aria-label={`حذف ${item.title}`}>
                      <Trash2 size={15} />
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {books.map((book) => (
                    <label key={book.id} className="flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-[11px]">
                      <input
                        type="checkbox"
                        checked={selected.has(book.id)}
                        onChange={(event) => void toggleBook(item, book.id, event.target.checked)}
                      />
                      <span className="max-w-[180px] truncate">{book.title}</span>
                    </label>
                  ))}
                </div>
              </Card>
            )
          })}
        </div>
      ) : <p className="text-sm text-muted-foreground">لسه مفيش سلاسل.</p>}
    </>
  )
}
