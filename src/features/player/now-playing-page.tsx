import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { ArrowRight, BookmarkPlus, ListMusic, Moon } from 'lucide-react'
import { addBookmark } from '@/services/api'
import { useAuth } from '@/features/auth'
import { usePlayer } from '@/features/player/player-provider'
import { formatDuration } from '@/utils/format'
import { CoverArt } from '@/components'
import { QueuePanel } from '@/features/player/queue-panel'
import { QueueDrawer } from '@/features/player/queue-drawer'
import { Waveform } from '@/features/player/waveform'
import { SleepTimerControl } from '@/features/player/sleep-timer-control'
import { PlaybackOptionsControl } from '@/features/player/playback-options-control'
import { SpeedControl } from '@/features/player/speed-control'
import { TransportControls } from '@/features/player/transport-controls'
import { VolumeControl } from '@/features/player/volume-control'
import { PlayerError } from '@/features/player/player-error'
import { useIsMobile } from '@/features/player/use-is-mobile'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PlayerSheet } from '@/features/player/player-sheet'
import { useToast } from '@/components/ui/toast'
import { haptic } from '@/utils/haptics'

type DismissGesture = {
  pointerId: number
  startX: number
  startY: number
  lastY: number
  startTime: number
  lastTime: number
  locked: boolean
}

const DISMISS_DISTANCE = 120
const DISMISS_VELOCITY = 0.55

export function NowPlayingPage() {
  const { user } = useAuth()
  const {
    current,
    currentTime,
    duration,
    isPlaying,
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
  const [bookmarkOpen, setBookmarkOpen] = useState(false)
  const [dragY, setDragY] = useState(0)
  const [draggingDown, setDraggingDown] = useState(false)
  const [closing, setClosing] = useState(false)
  const dismissGestureRef = useRef<DismissGesture | null>(null)
  const closeTimerRef = useRef<number | null>(null)
  const isMobile = useIsMobile()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const router = useRouter()

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current)
    }
  }, [])

  if (!current) {
    return (
      <section className="relative mx-auto flex h-dvh w-full max-w-none flex-col items-center justify-center gap-3 overflow-hidden bg-card p-8 text-center lg:h-auto lg:max-w-[620px] lg:rounded-[var(--radius-lg)] lg:border lg:border-border">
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

  function closeNowPlaying() {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const viewDocument = document as Document & {
      startViewTransition?: (update: () => Promise<void> | void) => unknown
    }
    const goBack = () => {
      if (router.history.canGoBack()) router.history.back()
      else void navigate({ to: '/', replace: true })
    }
    if (typeof viewDocument.startViewTransition === 'function' && !reduceMotion) {
      viewDocument.startViewTransition(goBack)
    } else {
      goBack()
    }
  }

  function resetDismissGesture() {
    dismissGestureRef.current = null
    setDraggingDown(false)
    setDragY(0)
  }

  function onDismissPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (!isMobile || closing || event.pointerType === 'mouse' || dismissGestureRef.current) return
    const target = event.target instanceof Element ? event.target : null
    if (target?.closest('button, a, input, textarea, select, [role="slider"], [data-swipe-ignore], [role="dialog"], [data-vaul-drawer]')) return
    dismissGestureRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastY: event.clientY,
      startTime: event.timeStamp,
      lastTime: event.timeStamp,
      locked: false,
    }
  }

  function onDismissPointerMove(event: ReactPointerEvent<HTMLElement>) {
    const gesture = dismissGestureRef.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    const dx = event.clientX - gesture.startX
    const dy = event.clientY - gesture.startY

    if (!gesture.locked) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
      // Horizontal gestures are reserved for controls/sliders; vertical down closes the player.
      if (Math.abs(dx) > Math.abs(dy) || dy < 0) {
        dismissGestureRef.current = null
        return
      }
      gesture.locked = true
      setDraggingDown(true)
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        // Pointer may already be released on some browsers.
      }
    }

    if (event.cancelable) event.preventDefault()
    gesture.lastY = event.clientY
    gesture.lastTime = event.timeStamp
    setDragY(Math.max(0, dy))
  }

  function onDismissPointerUp(event: ReactPointerEvent<HTMLElement>) {
    const gesture = dismissGestureRef.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    dismissGestureRef.current = null
    if (!gesture.locked) {
      setDraggingDown(false)
      return
    }
    const dy = Math.max(0, gesture.lastY - gesture.startY)
    const elapsed = Math.max(1, gesture.lastTime - gesture.startTime)
    const velocity = dy / elapsed
    const shouldClose = dy >= DISMISS_DISTANCE || (velocity >= DISMISS_VELOCITY && dy >= 40)
    setDraggingDown(false)

    if (shouldClose) {
      haptic(12)
      setClosing(true)
      setDragY(window.innerHeight)
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null
        closeNowPlaying()
      }, 250)
    } else {
      setDragY(0)
    }
  }

  function onDismissPointerCancel() {
    resetDismissGesture()
  }

  async function onBookmark() {
    if (!user) {
      setBookmarkState('سجّل دخولك الأول عشان تحفظ العلامة.')
      return
    }
    try {
      await addBookmark({ userId: user.id, chapterId: activeChapterId, positionSec: currentTime, note: note.trim() })
      setBookmarkState('اتحفظت العلامة.')
      showToast('اتحفظت العلامة.')
      setNote('')
    } catch (err) {
      setBookmarkState(err instanceof Error ? err.message : 'تعذر حفظ العلامة')
    }
  }

  return (
    <section
      className="relative mx-auto flex h-dvh w-full max-w-none flex-1 touch-none select-none flex-col gap-3 overflow-hidden bg-card p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-[calc(0.75rem+env(safe-area-inset-top))] lg:h-auto lg:max-w-[1000px] lg:gap-7 lg:rounded-[var(--radius-lg)] lg:border lg:border-border lg:p-8 lg:pb-8"
      style={
        isMobile
          ? {
              transform: dragY ? `translateY(${dragY}px)` : undefined,
              transition: draggingDown
                ? 'none'
                : closing
                  ? 'transform 250ms cubic-bezier(0.32,0.72,0,1)'
                  : 'transform 180ms cubic-bezier(0.2,0.8,0.2,1)',
              opacity: closing ? 0.92 : undefined,
            }
          : undefined
      }
      onPointerDown={isMobile ? onDismissPointerDown : undefined}
      onPointerMove={isMobile ? onDismissPointerMove : undefined}
      onPointerUp={isMobile ? onDismissPointerUp : undefined}
      onPointerCancel={isMobile ? onDismissPointerCancel : undefined}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,color-mix(in_srgb,var(--accent)_18%,transparent),transparent_55%)]" aria-hidden="true" />
      <span
        className="pointer-events-none absolute left-1/2 top-[5px] z-[2] h-1 w-10 -translate-x-1/2 rounded-full bg-muted-foreground/40 lg:hidden"
        aria-hidden="true"
      />

      <div className="relative z-[1] flex items-center justify-between gap-2">
        <Link to="/" className="inline-flex min-h-11 items-center gap-1.5 px-1 text-[13px] text-muted-foreground transition-colors hover:text-foreground">
          <ArrowRight size={17} /> رجوع
        </Link>
        <span className="text-[10px] font-semibold tracking-wide text-accent-text">يُشغَّل الآن</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="grid size-11 place-items-center rounded-full border border-border/70 bg-surface-raised text-foreground/80 transition-colors hover:bg-accent/15 hover:text-accent-text lg:hidden"
            onClick={() => {
              setBookmarkState('')
              setBookmarkOpen(true)
            }}
            aria-label="احفظ اللحظة دي"
            title="احفظ اللحظة دي"
          >
            <BookmarkPlus size={19} />
          </button>
          <button
            type="button"
            className="grid size-11 place-items-center rounded-full border border-border/70 bg-surface-raised text-foreground/80 transition-colors hover:bg-accent/15 hover:text-accent-text"
            onClick={() => setQueueOpen(!queueOpen)}
            aria-label="القائمة"
            aria-pressed={queueOpen}
            title="القائمة"
          >
            <ListMusic size={19} />
          </button>
        </div>
      </div>

      <div className="relative z-[1] flex min-h-0 flex-1 flex-col items-center gap-3 overflow-hidden lg:grid lg:flex-none lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-center lg:gap-10 lg:overflow-visible">
        <div className="relative mx-auto aspect-square size-[160px] flex-none lg:size-auto lg:w-full lg:max-w-[360px]">
          <div className="pointer-events-none absolute inset-6 rounded-full bg-accent/25 blur-[70px]" aria-hidden="true" />
          <svg className="absolute inset-0 z-[1] size-full -rotate-90" viewBox="0 0 300 300" aria-hidden="true">
            <circle cx="150" cy="150" r={radius} className="fill-none stroke-muted-foreground/35" strokeWidth="3" />
            <circle
              cx="150"
              cy="150"
              r={radius}
              className="fill-none stroke-primary transition-[stroke-dashoffset] duration-500"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
            />
          </svg>
          <div
            className="cover-spin absolute inset-[14px] z-[2] overflow-hidden rounded-full shadow-[0_24px_60px_-22px_rgba(0,0,0,0.85)] ring-1 ring-white/10 lg:inset-[30px]"
            data-paused={!(isPlaying && !loading && !buffering)}
            style={{ viewTransitionName: 'player-cover', transform: `rotate(${progress * 360}deg)` }}
          >
            <CoverArt title={current.bookTitle} coverPath={current.coverPath} className="h-full w-full rounded-full object-cover" />
          </div>
        </div>

        <div className="flex w-full min-w-0 flex-1 flex-col justify-center gap-2.5 lg:flex-none lg:gap-4">
          <div className="min-w-0">
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="m-0 truncate text-[11px] font-semibold text-accent-text">{current.bookTitle}{current.author ? ` · ${current.author}` : ''}</p>
              <span className="flex-none text-[10px] text-muted-foreground">الفصل {currentIndex + 1} من {queue.length}</span>
            </div>
            <h1 className="m-0 line-clamp-2 max-md:h-[46px] text-[18px] leading-tight lg:line-clamp-3 lg:h-auto lg:text-[clamp(24px,3vw,36px)]">{current.title}</h1>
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

          <div className="py-0.5 lg:py-1">
            <TransportControls variant="stage" />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <SpeedControl className="h-11 rounded-full border border-border bg-surface-raised px-3.5 text-xs font-semibold text-foreground hover:border-accent/40 hover:bg-surface-raised hover:text-accent-text" />
            <SleepTimerControl className="h-11 rounded-full border border-border bg-surface-raised px-3.5 text-xs font-medium text-foreground hover:border-accent/40 hover:bg-surface-raised hover:text-accent-text" />
            <PlaybackOptionsControl className="h-11 rounded-full border border-border bg-surface-raised px-3.5 text-xs font-medium text-foreground hover:border-accent/40 hover:bg-surface-raised hover:text-accent-text" />
            <span className="hidden w-full text-center text-[11px] text-muted-foreground sm:block md:ms-auto md:w-auto md:text-start">
              التالي: {queue[currentIndex + 1]?.title || (repeat === 'queue' ? queue[0]?.title : 'نهاية القائمة')}
            </span>
          </div>

          <div className="rounded-[16px] border border-border bg-background/40 px-2 py-0.5 lg:py-1" data-swipe-ignore>
            <VolumeControl />
          </div>

          <div className="mt-1 hidden rounded-[18px] border border-border bg-background/50 p-3.5 lg:block">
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

      {queueOpen && !isMobile && (
        <div className="relative z-[1] flex max-h-[420px] min-h-0 flex-col overflow-hidden rounded-[18px] border border-border bg-background/60">
          <QueuePanel onClose={() => setQueueOpen(false)} />
        </div>
      )}

      <QueueDrawer open={isMobile && queueOpen} onOpenChange={setQueueOpen} />

      <PlayerSheet
        open={bookmarkOpen}
        onOpenChange={setBookmarkOpen}
        title="احفظ اللحظة دي"
        description="هنحفظ مكانك الحالي في الفصل ده مع ملاحظة اختيارية."
      >
        <Input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="ملاحظة اختيارية…"
          aria-label="ملاحظة العلامة"
          className="h-11 rounded-[14px]"
        />
        {bookmarkState && <p className="mb-0 mt-2 text-[11px] text-muted-foreground" role="status">{bookmarkState}</p>}
        <Button type="button" className="mt-3 h-11 w-full text-sm" onClick={() => void onBookmark()}>
          <BookmarkPlus size={17} /> حفظ العلامة
        </Button>
      </PlayerSheet>
    </section>
  )
}
