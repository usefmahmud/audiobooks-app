import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, BookmarkPlus, ListMusic, Moon } from 'lucide-react'
import { addBookmark } from '@/services/api'
import { useAuth } from '@/features/auth'
import { usePlayer } from '@/features/player/player-provider'
import { formatDuration } from '@/utils/format'
import { CoverArt } from '@/components'
import { QueuePanel } from '@/features/player/queue-panel'
import { Waveform } from '@/features/player/waveform'
import { SleepTimerControl } from '@/features/player/sleep-timer-control'
import { SpeedControl } from '@/features/player/speed-control'
import { TransportControls } from '@/features/player/transport-controls'
import { VolumeControl } from '@/features/player/volume-control'
import { PlayerError } from '@/features/player/player-error'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export function NowPlayingPage() {
  const { user } = useAuth()
  const {
    current,
    currentTime,
    duration,
    loading,
    buffering,
    error,
    repeat,
    queueOpen,
    queue,
    currentIndex,
    seek,
    retry,
    setQueueOpen,
  } = usePlayer()
  const [note, setNote] = useState('')
  const [bookmarkState, setBookmarkState] = useState('')

  if (!current) {
    return (
      <section className="relative mx-auto flex w-full max-w-[620px] flex-1 flex-col items-center justify-center gap-3 overflow-hidden rounded-[var(--radius-lg)] border border-border bg-card p-8 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-surface-raised text-accent-text" aria-hidden="true">
          <Moon size={24} />
        </span>
        <p className="m-0 text-[11px] font-semibold text-accent-text">يُشغَّل الآن</p>
        <h1 className="m-0 font-display text-3xl leading-tight">مفيش حاجة شغالة</h1>
        <p className="m-0 max-w-[34ch] text-sm text-muted-foreground">اختار كتاب من المكتبة وابدأ الاستماع.</p>
        <Button asChild className="mt-2 h-11 px-6 text-sm">
          <Link to="/">المكتبة</Link>
        </Button>
      </section>
    )
  }

  const total = duration || current.durationSec || 0
  const progress = total > 0 ? Math.min(1, currentTime / total) : 0
  const radius = 136
  const circumference = 2 * Math.PI * radius
  const activeChapterId = current.chapterId

  async function onBookmark() {
    if (!user) {
      setBookmarkState('سجّل دخولك الأول عشان تحفظ العلامة.')
      return
    }
    try {
      await addBookmark({ userId: user.id, chapterId: activeChapterId, positionSec: currentTime, note: note.trim() })
      setBookmarkState('اتحفظت العلامة.')
      setNote('')
    } catch (err) {
      setBookmarkState(err instanceof Error ? err.message : 'تعذر حفظ العلامة')
    }
  }

  return (
    <section className="relative mx-auto flex w-full max-w-[1000px] flex-1 flex-col gap-5 overflow-hidden rounded-[var(--radius-lg)] border border-border bg-card p-4 pb-28 lg:gap-7 lg:p-8">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[460px] w-[620px] -translate-x-1/2 rounded-full bg-accent/15 blur-[120px]" aria-hidden="true" />

      <div className="relative z-[1] flex items-center justify-between gap-3">
        <Link to="/" className="inline-flex min-h-11 items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground">
          <ArrowRight size={17} /> رجوع
        </Link>
        <span className="text-[10px] font-semibold tracking-wide text-accent-text">يُشغَّل الآن</span>
        <button
          type="button"
          className="grid size-11 place-items-center rounded-full bg-surface-raised text-muted-foreground transition-colors hover:bg-accent/15 hover:text-accent-text"
          onClick={() => setQueueOpen(!queueOpen)}
          aria-label="القائمة"
          aria-pressed={queueOpen}
          title="القائمة"
        >
          <ListMusic size={19} />
        </button>
      </div>

      <div className="relative z-[1] grid items-center gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:gap-10">
        <div className="relative mx-auto aspect-square w-full max-w-[195px] lg:max-w-[360px]">
          <div className="pointer-events-none absolute inset-6 rounded-full bg-accent/25 blur-[70px]" aria-hidden="true" />
          <svg className="absolute inset-0 z-[1] size-full -rotate-90" viewBox="0 0 300 300" aria-hidden="true">
            <circle cx="150" cy="150" r={radius} className="fill-none stroke-muted-foreground/25" strokeWidth="3" />
            <circle
              cx="150"
              cy="150"
              r={radius}
              className="fill-none stroke-primary transition-[stroke-dashoffset] duration-500"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
            />
          </svg>
          <div className="absolute inset-[22px] z-[2] overflow-hidden rounded-[24px] lg:inset-[30px] shadow-[0_30px_70px_-20px_rgba(0,0,0,0.8)]">
            <CoverArt title={current.bookTitle} coverPath={current.coverPath} className="rounded-[24px]" />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="min-w-0">
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="m-0 truncate text-[11px] font-semibold text-accent-text">{current.bookTitle}{current.author ? ` · ${current.author}` : ''}</p>
              <span className="flex-none text-[10px] text-muted-foreground">الفصل {currentIndex + 1} من {queue.length}</span>
            </div>
            <h1 className="m-0 line-clamp-2 text-[19px] leading-tight lg:line-clamp-3 lg:text-[clamp(24px,3vw,36px)]">{current.title}</h1>
          </div>

          <Waveform progress={currentTime} duration={total} onSeek={seek} />
          <div className="flex items-center justify-between text-[11px] tabular-nums text-muted-foreground" dir="ltr">
            <span>{formatDuration(currentTime)}</span>
            <span>{formatDuration(total)}</span>
          </div>
          {(loading || buffering) && (
            <p className="-mt-2 m-0 hidden text-center text-[10px] text-muted-foreground lg:block" role="status">جارٍ تحميل الصوت…</p>
          )}

          <PlayerError message={error} onRetry={retry} />

          <div className="py-1">
            <TransportControls variant="stage" />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <SpeedControl className="h-10 rounded-full border border-border bg-surface-raised px-3.5 text-xs font-semibold text-foreground hover:border-accent/40 hover:bg-surface-raised hover:text-accent-text" />
            <SleepTimerControl className="h-10 rounded-full border border-border bg-surface-raised px-3.5 text-xs font-medium text-foreground hover:border-accent/40 hover:bg-surface-raised hover:text-accent-text" />
            <span className="hidden w-full text-center text-[11px] text-muted-foreground sm:block md:ms-auto md:w-auto md:text-start">
              التالي: {queue[currentIndex + 1]?.title || (repeat === 'queue' ? queue[0]?.title : 'نهاية القائمة')}
            </span>
          </div>

          <div className="rounded-[16px] border border-border bg-background/40 px-2 py-1">
            <VolumeControl />
          </div>

          <div className="mt-1 rounded-[18px] border border-border bg-background/50 p-3.5">
            <label htmlFor="bookmark-note" className="mb-2 block text-xs font-semibold text-foreground">احفظ اللحظة دي</label>
            <div className="flex gap-2">
              <Input
                id="bookmark-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="ملاحظة اختيارية…"
                className="h-11 flex-1 rounded-[14px]"
              />
              <Button type="button" variant="outline" className="h-11 shrink-0 px-4 text-xs" onClick={() => void onBookmark()}>
                <BookmarkPlus size={17} /> حفظ
              </Button>
            </div>
            {bookmarkState && <p className="mb-0 mt-2 text-[11px] text-muted-foreground" role="status">{bookmarkState}</p>}
          </div>
        </div>
      </div>

      {queueOpen && (
        <div className="relative z-[1] flex max-h-[420px] min-h-0 flex-col overflow-hidden rounded-[18px] border border-border bg-background/60">
          <QueuePanel onClose={() => setQueueOpen(false)} />
        </div>
      )}
    </section>
  )
}
