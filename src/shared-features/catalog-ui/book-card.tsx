import { Link } from '@tanstack/react-router'
import { Play } from 'lucide-react'
import type { Book } from '@/libs/domain/types'
import { CoverArt } from '@/shared-features/catalog-ui'
import { bookAuthors } from '@/libs/domain/format'

export function BookCard({ book, onPlay }: { book: Book; onPlay?: (book: Book) => void }) {
  return (
    <article className="book-card">
      <div className="book-card-cover">
        <Link to="/books/$slug" params={{ slug: book.slug }} aria-label={`افتح ${book.title}`}>
          <CoverArt title={book.title} coverPath={book.cover_path} />
        </Link>
        {onPlay && (
          <button type="button" className="book-card-play" aria-label={`تشغيل ${book.title}`} onClick={() => onPlay(book)}>
            <Play size={16} fill="currentColor" />
          </button>
        )}
      </div>
      <div className="book-card-body">
        <Link to="/books/$slug" params={{ slug: book.slug }} className="book-card-title">{book.title}</Link>
        <p>{bookAuthors(book)}{book.narrators?.name ? ` · ${book.narrators.name}` : ''}</p>
      </div>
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
    <div className={layout === 'row' ? 'book-row swipe-row' : 'book-grid'}>
      {books.map((book) => <BookCard key={book.id} book={book} onPlay={onPlay} />)}
    </div>
  )
}
