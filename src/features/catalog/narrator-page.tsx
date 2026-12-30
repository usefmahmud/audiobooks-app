import { useEffect, useState } from 'react'
import { Link, useParams } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Mic2, Play } from 'lucide-react'
import { fetchBooksByNarrator, fetchNarrator } from '@/services/api'
import { usePlayActions } from '@/features/player'
import { BookGrid, EmptyState, ErrorState, LoadingState } from '@/components'
import { SectionHead } from '@/features/catalog/catalog-ui'
import { countLabel } from '@/utils/format'
import { track } from '@/features/analytics'
import type { Book } from '@/types'

export function NarratorPage() {
  const { narratorId } = useParams({ strict: false }) as { narratorId: string }
  const { playBook } = usePlayActions()
  const [playing, setPlaying] = useState<string | null>(null)
  const [playError, setPlayError] = useState('')
  const narratorQuery = useQuery({
    queryKey: ['narrator', narratorId],
    queryFn: () => fetchNarrator(narratorId),
  })
  const booksQuery = useQuery({
    queryKey: ['narrator-books', narratorId],
    queryFn: () => fetchBooksByNarrator(narratorId),
  })

  useEffect(() => {
    if (narratorQuery.data) {
      track('narrator_opened', { narrator_id: narratorQuery.data.id, name: narratorQuery.data.name })
    }
  }, [narratorQuery.data])

  async function startBook(book: Book) {
    setPlayError('')
    setPlaying(book.id)
    try {
      await playBook(book)
    } catch (err) {
      setPlayError(err instanceof Error ? err.message : 'تعذر تشغيل الكتاب')
    } finally {
      setPlaying(null)
    }
  }

  if (narratorQuery.isLoading || booksQuery.isLoading) return <LoadingState />
  if (narratorQuery.isError || !narratorQuery.data) {
    return <ErrorState message="تعذر تحميل صفحة الراوي" onRetry={() => void narratorQuery.refetch()} />
  }
  const narrator = narratorQuery.data
  const books = booksQuery.data ?? []

  return (
    <div className="flex flex-col gap-5">
      <Link to="/explore" className="mb-0 inline-flex min-h-11 w-fit items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground">
        <ArrowRight size={17} /> الاستكشاف
      </Link>

      <section className="flex items-center gap-4 rounded-[var(--radius-lg)] border border-border bg-card p-5">
        <span className="grid size-14 flex-none place-items-center rounded-full bg-surface-raised text-accent-text" aria-hidden="true">
          <Mic2 size={25} />
        </span>
        <div className="min-w-0">
          <p className="mb-1.5 text-[11px] font-semibold text-accent-text">راوي</p>
          <h1 className="m-0 line-clamp-2 font-display text-[clamp(24px,4vw,38px)] leading-tight">{narrator.name}</h1>
          <p className="mb-0 mt-1.5 text-xs text-muted-foreground">
            {countLabel(books.length, { one: 'كتاب واحد', two: 'كتابان', few: '{n} كتب', many: '{n} كتابًا' })} بصوته
          </p>
        </div>
      </section>

      {playError && <p role="alert" className="m-0 rounded-[var(--radius-sm)] bg-red-500/15 px-3 py-2.5 text-xs text-foreground">{playError}</p>}

      <section className="flex flex-col gap-3">
        <SectionHead title="كتب الراوي" meta={countLabel(books.length, { one: 'كتاب واحد', two: 'كتابان', few: '{n} كتب', many: '{n} كتابًا' })} />
        {books.length ? (
          <BookGrid books={books} onPlay={(book) => (playing === book.id ? undefined : void startBook(book))} />
        ) : (
          <EmptyState title="مفيش كتب لسه" note="لسه مفيش كتب صوتية مسجلة باسم الراوي ده." />
        )}
      </section>
    </div>
  )
}
