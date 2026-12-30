import { useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Play } from 'lucide-react'
import type { Book } from '@/types'
import { CoverArt } from '@/components/artwork/cover-art'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'

type HeroCarouselProps = {
  books: Book[]
  playingId: string | null
  onPlay: (book: Book) => void
}

export function HeroCarousel({ books, playingId, onPlay }: HeroCarouselProps) {
  const slides = useMemo(() => books.slice(0, 4), [books])
  const trackRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)

  function goTo(index: number) {
    const slide = trackRef.current?.children[index] as HTMLElement | undefined
    slide?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
    setActive(index)
  }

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
    <section className="min-w-0" aria-roledescription="carousel" aria-label="كتب مختارة لك">
      <div
        ref={trackRef}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth [scrollbar-width:none] [overscroll-behavior-inline:contain] [&::-webkit-scrollbar]:hidden max-md:-mx-4 max-md:gap-2.5 max-md:px-4 max-md:scroll-px-4"
        onScroll={syncActive}
      >
        {slides.map((book, index) => (
          <article
            key={book.id}
            className="flex min-w-0 flex-[0_0_100%] snap-start"
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} من ${slides.length}: ${book.title}`}
          >
            <div className="relative flex min-h-[280px] flex-1 items-center justify-between gap-6 overflow-hidden rounded-[var(--radius-lg)] border border-border/65 bg-[radial-gradient(circle_at_12%_15%,color-mix(in_srgb,var(--accent)_28%,transparent),transparent_36%),linear-gradient(135deg,#1d1d23,#0f0f12_72%)] p-8 text-[#f7f5f4] max-md:grid max-md:min-h-0 max-md:grid-cols-[minmax(0,1fr)_86px] max-md:items-center max-md:gap-3.5 max-md:p-[18px]">
              <div className="min-w-0 flex-1 md:max-w-[560px]">
                <Badge variant="accent" className="bg-accent/20 px-2.5 py-1 text-[11px] text-[#ffb09b]">مختار لك</Badge>
                <h2 className="my-2 line-clamp-2 font-display text-[clamp(26px,4vw,42px)] leading-tight max-md:my-2 max-md:h-[58px] max-md:text-[23px]">{book.title}</h2>
                <p className="m-0 line-clamp-2 max-w-[46ch] text-[13px] text-[#c5c5cd] max-md:h-[38px] max-md:text-[11.5px] max-md:leading-relaxed">{book.description}</p>
                <div className="mt-5 flex flex-wrap items-center gap-3 max-md:mt-3 max-md:gap-2.5">
                  <Button
                    type="button"
                    className="h-11 px-4 text-xs font-semibold max-md:px-3.5"
                    onClick={() => onPlay(book)}
                    disabled={playingId === book.id}
                  >
                    <Play size={17} fill="currentColor" />
                    {playingId === book.id ? 'جارٍ التجهيز…' : 'ابدأ الاستماع'}
                  </Button>
                  <Link to="/books/$slug" params={{ slug: book.slug }} className="inline-flex min-h-11 items-center text-[13px] text-[#f7f5f4] underline underline-offset-4 max-md:text-xs">
                    تفاصيل الكتاب
                  </Link>
                </div>
              </div>
              <Link
                to="/books/$slug"
                params={{ slug: book.slug }}
                className="w-[clamp(110px,16vw,170px)] flex-none max-md:w-[86px] max-md:self-start"
                aria-label={`افتح ${book.title}`}
              >
                <CoverArt
                  title={book.title}
                  coverPath={book.cover_path}
                  priority
                  className="rotate-[-3deg] rounded-[14px] shadow-[0_20px_44px_rgba(0,0,0,0.42)] max-md:rotate-2"
                />
              </Link>
            </div>
          </article>
        ))}
      </div>

      {slides.length > 1 && (
        <div className="mt-1.5 flex items-center justify-center gap-0.5" role="group" aria-label="اختر كتابًا من المختار لك">
          {slides.map((book, index) => (
            <button
              key={book.id}
              type="button"
              aria-label={`عرض ${book.title}`}
              aria-current={active === index ? 'true' : undefined}
              className="grid h-11 w-11 place-items-center bg-transparent"
              onClick={() => goTo(index)}
            >
              <span className={cn('block h-[7px] rounded-full transition-all', active === index ? 'w-6 bg-primary' : 'w-[7px] bg-foreground/30')} />
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
