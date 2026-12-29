import { Link } from '@tanstack/react-router'
import { Play } from 'lucide-react'
import type { Book } from '@/shared/lib/types'
import { CoverArt } from '@/features/catalog/cover-art'
import { bookAuthors } from '@/shared/lib/format'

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
        <p>{bookAuthors(book)}</p>
      </div>
    </article>
  )
}

export function BookGrid({ books, onPlay }: { books: Book[]; onPlay?: (book: Book) => void }) {
  return (
    <div className="book-grid">
      {books.map((book) => <BookCard key={book.id} book={book} onPlay={onPlay} />)}
    </div>
  )
}
