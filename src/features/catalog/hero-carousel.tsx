import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Play } from 'lucide-react'
import type { Book } from '@/shared/lib/types'
import { CoverArt } from '@/features/catalog/cover-art'

type HeroCarouselProps = {
  books: Book[]
  playingId: string | null
  onPlay: (book: Book) => void
}

export function HeroCarousel({ books, playingId, onPlay }: HeroCarouselProps) {
  const slides = useMemo(() => books.slice(0, 4), [books])
  const trackRef = useRef<HTMLDivElement>(null)
  const lastInteractionRef = useRef(0)
  const [active, setActive] = useState(0)
  const activeRef = useRef(active)
  activeRef.current = active

  function goTo(index: number) {
    const slide = trackRef.current?.children[index] as HTMLElement | undefined
    slide?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
    setActive(index)
  }

  useEffect(() => {
    if (slides.length < 2) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      const track = trackRef.current
      if (!track || document.hidden || Date.now() - lastInteractionRef.current < 8000) return
      const rect = track.getBoundingClientRect()
      if (rect.bottom < 0 || rect.top > window.innerHeight) return
      const next = (activeRef.current + 1) % slides.length
      const slide = track.children[next] as HTMLElement | undefined
      slide?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
      setActive(next)
    }, 7000)
    return () => window.clearInterval(timer)
  }, [slides.length])

  function syncActive() {
    const track = trackRef.current
    if (!track) return
    const trackRect = track.getBoundingClientRect()
    const center = trackRect.left + trackRect.width / 2
    let closest = 0
    let smallest = Infinity
    Array.from(track.children).forEach((child, index) => {
      const rect = child.getBoundingClientRect()
      const distance = Math.abs(rect.left + rect.width / 2 - center)
      if (distance < smallest) {
        smallest = distance
        closest = index
      }
    })
    setActive(closest)
  }

  if (!slides.length) return null

  return (
    <section
      className="hero-carousel"
      aria-roledescription="carousel"
      aria-label="كتب مختارة لك"
      onPointerDown={() => { lastInteractionRef.current = Date.now() }}
      onTouchStart={() => { lastInteractionRef.current = Date.now() }}
    >
      <div ref={trackRef} className="hero-track" onScroll={syncActive}>
        {slides.map((book, index) => (
          <article
            key={book.id}
            className="hero-slide"
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} من ${slides.length}: ${book.title}`}
          >
            <div className="hero-banner">
              <div className="hero-copy">
                <span className="hero-label">مختار لك</span>
                <h2>{book.title}</h2>
                <p>{book.description}</p>
                <div className="hero-actions">
                  <button
                    type="button"
                    className="hero-btn"
                    onClick={() => onPlay(book)}
                    disabled={playingId === book.id}
                  >
                    <Play size={17} fill="currentColor" />
                    {playingId === book.id ? 'جارٍ التجهيز…' : 'ابدأ الاستماع'}
                  </button>
                  <Link to="/books/$slug" params={{ slug: book.slug }} className="hero-link">تفاصيل الكتاب</Link>
                </div>
              </div>
              <Link
                to="/books/$slug"
                params={{ slug: book.slug }}
                className="hero-cover-link"
                aria-label={`افتح ${book.title}`}
              >
                <CoverArt title={book.title} coverPath={book.cover_path} className="hero-cover" />
              </Link>
            </div>
          </article>
        ))}
      </div>

      {slides.length > 1 && (
        <div className="hero-dots" role="group" aria-label="اختر كتابًا من المختار لك">
          {slides.map((book, index) => (
            <button
              key={book.id}
              type="button"
              aria-label={`عرض ${book.title}`}
              aria-current={active === index ? 'true' : undefined}
              className={`hero-dot ${active === index ? 'is-active' : ''}`}
              onClick={() => {
                lastInteractionRef.current = Date.now()
                goTo(index)
              }}
            />
          ))}
        </div>
      )}
    </section>
  )
}
