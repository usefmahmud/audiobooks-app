import { Link } from '@tanstack/react-router'
import { Play } from 'lucide-react'
import type { Book } from '@/types'
import { CoverArt } from '@/components/artwork/cover-art'
import { bookAuthors } from '@/utils/format'

export function BookCard({ book, onPlay }: { book: Book; onPlay?: (book: Book) => void }) {
  return (
    <article className="group relative min-w-0 max-md:flex-[0_0_140px] max-md:snap-start">
      <div className="relative aspect-[3/4.2] w-full overflow-hidden rounded-md">
        <CoverArt
          title={book.title}
          coverPath={book.cover_path}
          className="h-full w-full shadow-[0_10px_26px_rgba(0,0,0,0.16)] transition-transform duration-200 group-hover:-translate-y-0.5 group-active:scale-[0.97]"
        />
        {onPlay && (
          <button
            type="button"
            className="absolute bottom-2 start-2 z-[2] grid size-11 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_8px_20px_rgba(0,0,0,0.28)] transition-transform active:scale-95 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
            aria-label={`تشغيل ${book.title}`}
            onClick={() => onPlay(book)}
          >
            <Play size={16} fill="currentColor" />
          </button>
        )}
      </div>
      <div className="pointer-events-none pt-2">
        <span className="block truncate text-[13px] font-semibold leading-[1.45] max-md:text-xs">{book.title}</span>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
          {bookAuthors(book)}
          {book.narrators?.name ? ` · ${book.narrators.name}` : ''}
        </p>
      </div>
      <Link
        to="/books/$slug"
        params={{ slug: book.slug }}
        aria-label={`افتح ${book.title}`}
        className="absolute inset-0 z-[1] rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      />
    </article>
  )
}

export function BookGrid({
  books,
  onPlay,
  layout = 'grid',
}: {
  books: Book[]
  onPlay?: (book: Book) => void
  layout?: 'grid' | 'row'
}) {
  return (
    <div
      className={
        layout === 'row'
          ? 'grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-x-3.5 gap-y-[18px] max-md:flex max-md:gap-3 max-md:overflow-x-auto max-md:-mx-4 max-md:snap-x max-md:snap-proximity max-md:scroll-px-4 max-md:px-4 max-md:pb-2.5 max-md:[scrollbar-width:none] max-md:[mask-image:linear-gradient(to_right,transparent,#000_14px,#000_calc(100%-14px),transparent)]'
          : 'grid grid-cols-[repeat(auto-fill,minmax(138px,1fr))] gap-x-3.5 gap-y-[18px] max-md:grid-cols-2 max-md:gap-x-3 max-md:gap-y-[18px]'
      }
    >
      {books.map((book) => (
        <BookCard key={book.id} book={book} onPlay={onPlay} />
      ))}
    </div>
  )
}
