import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, PenLine, Play } from 'lucide-react'
import { fetchAuthor, fetchBooksByAuthor } from '@/services/api'
import { usePlayActions } from '@/features/player'
import { BookGrid, EmptyState, ErrorState, LoadingState } from '@/components'
import { SectionHead } from '@/features/catalog/catalog-ui'
import { countLabel } from '@/utils/format'
import { track } from '@/features/analytics'
import type { Book } from '@/types'

export function AuthorPage() {
  const { authorId } = useParams({ strict: false }) as { authorId: string }
  const { playBook } = usePlayActions()
  const [playing, setPlaying] = useState<string | null>(null)
  const [playError, setPlayError] = useState('')
  const authorQuery = useQuery({
    queryKey: ['author', authorId],
    queryFn: () => fetchAuthor(authorId),
  })
  const booksQuery = useQuery({
    queryKey: ['author-books', authorId],
    queryFn: () => fetchBooksByAuthor(authorId),
  })
  const trackedAuthorId = useRef<string | null>(null)
  useEffect(() => {
    if (!authorQuery.data || trackedAuthorId.current === authorQuery.data.id) return
    trackedAuthorId.current = authorQuery.data.id
    track('author_opened', { author_id: authorQuery.data.id, name: authorQuery.data.name })
  }, [authorQuery.data])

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

  if (authorQuery.isLoading || booksQuery.isLoading) return <LoadingState />
  if (authorQuery.isError || !authorQuery.data) {
    return <ErrorState message="تعذر تحميل صفحة المؤلف" onRetry={() => void authorQuery.refetch()} />
  }
  const author = authorQuery.data
  const books = booksQuery.data ?? []

  return (
    <div className="flex flex-col gap-5">
      <Link to="/explore" className="mb-0 inline-flex min-h-11 w-fit items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground">
        <ArrowRight size={17} /> الاستكشاف
      </Link>

      <section className="flex items-center gap-4 rounded-[var(--radius-lg)] border border-border bg-card p-5">
        <span className="grid size-14 flex-none place-items-center rounded-full bg-surface-raised text-accent-text" aria-hidden="true">
          <PenLine size={25} />
        </span>
        <div className="min-w-0">
          <p className="mb-1.5 text-[11px] font-semibold text-accent-text">مؤلف</p>
          <h1 className="m-0 line-clamp-2 font-display text-[clamp(24px,4vw,38px)] leading-tight">{author.name}</h1>
          <p className="mb-0 mt-1.5 text-xs text-muted-foreground">
            {countLabel(books.length, { one: 'كتاب واحد', two: 'كتابان', few: '{n} كتب', many: '{n} كتابًا' })} في أصداء
          </p>
        </div>
      </section>

      {playError && <p role="alert" className="m-0 rounded-[var(--radius-sm)] bg-red-500/15 px-3 py-2.5 text-xs text-foreground">{playError}</p>}

      <section className="flex flex-col gap-3">
        <SectionHead title="كتب المؤلف" meta={countLabel(books.length, { one: 'كتاب واحد', two: 'كتابان', few: '{n} كتب', many: '{n} كتابًا' })} />
        {books.length ? (
          <BookGrid books={books} onPlay={(book) => (playing === book.id ? undefined : void startBook(book))} />
        ) : (
          <EmptyState title="مفيش كتب لسه" note="لسه مفيش كتب منشورة للمؤلف ده." />
        )}
      </section>
    </div>
  )
}
