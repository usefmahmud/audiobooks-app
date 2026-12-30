import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { LoaderCircle, Pause, Play, SkipForward } from 'lucide-react'
import { usePlayer } from '@/features/player/player-provider'
import { CoverArt } from '@/components/artwork/cover-art'
import { haptic } from '@/utils/haptics'

type SwipeGesture = {
  pointerId: number
  startX: number
  startY: number
  lastX: number
  lastY: number
  startTime: number
  lastTime: number
  locked: boolean
  axis: 'x' | 'y' | null
}

const SWIPE_DISTANCE = 48
const SWIPE_VELOCITY = 0.4
const OPEN_DISTANCE = 56
const OPEN_VELOCITY = 0.45
const MAX_DRAG = 96
const MAX_UP_DRAG = 72
const CLOSE_DISTANCE = 52
const CLOSE_VELOCITY = 0.4
const MAX_DOWN_DRAG = 120
const HINT_KEY = 'audiobooks-mini-swipe-hint'

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => Promise<void> | void) => unknown
}

export function MiniPlayer() {
  const {
    current,
    isPlaying,
    loading,
    buffering,
    currentTime,
    duration,
    queue,
    currentIndex,
    repeat,
    shuffle,
    togglePlay,
    next,
    previous,
    closePlayer,
  } = usePlayer()
  const navigate = useNavigate()
  const [dragX, setDragX] = useState(0)
  const [dragY, setDragY] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [showHint, setShowHint] = useState(() => {
    try {
      return !localStorage.getItem(HINT_KEY)
    } catch {
      return false
    }
  })
  const gestureRef = useRef<SwipeGesture | null>(null)
  const suppressClickRef = useRef(false)

  useEffect(() => {
    if (!showHint) return
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(HINT_KEY, '1')
      } catch {
        // Storage can be unavailable; the hint still dismisses for this session.
      }
      setShowHint(false)
    }, 5500)
    return () => window.clearTimeout(timer)
  }, [showHint])

  if (!current) return null

  const busy = loading || buffering
  const progress = Math.min(100, (currentTime / Math.max(duration || current.durationSec || 1, 1)) * 100)
  const canGoNext = shuffle || currentIndex < queue.length - 1 || repeat === 'queue'

  function dismissHint() {
    if (!showHint) return
    try {
      localStorage.setItem(HINT_KEY, '1')
    } catch {
      // Ignore storage failures.
    }
    setShowHint(false)
  }

  function openNowPlaying() {
    dismissHint()
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const viewDocument = document as ViewTransitionDocument
    if (typeof viewDocument.startViewTransition === 'function' && !reduceMotion) {
      viewDocument.startViewTransition(async () => {
        await navigate({ to: '/now-playing' })
      })
    } else {
      void navigate({ to: '/now-playing' })
    }
  }

  function resetGesture() {
    gestureRef.current = null
    setDragging(false)
    setDragX(0)
    setDragY(0)
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (gestureRef.current) return
    suppressClickRef.current = false
    gestureRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      startTime: event.timeStamp,
      lastTime: event.timeStamp,
      locked: false,
      axis: null,
    }
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const gesture = gestureRef.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    const dx = event.clientX - gesture.startX
    const dy = event.clientY - gesture.startY

    if (!gesture.locked) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
      gesture.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'
      gesture.locked = true
      setDragging(true)
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        // Pointer may already be released on some browsers.
      }
    }

    if (event.cancelable) event.preventDefault()
    gesture.lastX = event.clientX
    gesture.lastY = event.clientY
    gesture.lastTime = event.timeStamp
    if (gesture.axis === 'x') setDragX(Math.max(-MAX_DRAG, Math.min(MAX_DRAG, dx)))
    else setDragY(Math.max(-MAX_UP_DRAG, Math.min(MAX_DOWN_DRAG, dy)))
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const gesture = gestureRef.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    gestureRef.current = null
    if (!gesture.locked) {
      setDragging(false)
      return
    }

    const elapsed = Math.max(1, gesture.lastTime - gesture.startTime)
    let opened = false

    if (gesture.axis === 'x') {
      const dx = gesture.lastX - gesture.startX
      const velocity = dx / elapsed
      const passed = Math.abs(dx) >= SWIPE_DISTANCE || (Math.abs(velocity) >= SWIPE_VELOCITY && Math.abs(dx) >= 24)
      if (passed) {
        haptic(8)
        dismissHint()
        // RTL: the next chapter sits on the left, so dragging right brings it in;
        // dragging left goes back to the previous chapter.
        if (dx > 0) {
          if (canGoNext) next()
        } else {
          previous()
        }
      }
    } else if (gesture.axis === 'y') {
      const dy = gesture.lastY - gesture.startY
      const velocity = dy / elapsed
      if (dy <= -OPEN_DISTANCE || (velocity <= -OPEN_VELOCITY && dy <= -28)) {
        opened = true
        haptic(10)
        openNowPlaying()
      } else if (dy >= CLOSE_DISTANCE || (velocity >= CLOSE_VELOCITY && dy >= 28)) {
        opened = true
        haptic(8)
        dismissHint()
        closePlayer()
      }
    }

    if (!opened) {
      // A swipe must not be mistaken for a tap on the cover/link/buttons underneath.
      suppressClickRef.current = true
      window.setTimeout(() => {
        suppressClickRef.current = false
      }, 80)
    }
    setDragX(0)
    setDragY(0)
    setDragging(false)
  }

  function onPointerCancel() {
    resetGesture()
  }

  return (
    <>
      {showHint && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(164px+env(safe-area-inset-bottom))] z-[calc(var(--z-mini)+1)] flex justify-center px-4 md:hidden">
          <span className="rounded-full border border-border bg-popover/95 px-3 py-1.5 text-[10px] font-medium text-foreground shadow-xl backdrop-blur-xl">
            اسحب يمينًا/يسارًا للتنقل، ولأسفل للإغلاق
          </span>
        </div>
      )}
      <div
        className="fixed inset-x-3 bottom-[calc(84px+env(safe-area-inset-bottom))] z-[calc(var(--z-mini)+1)] touch-none select-none overflow-hidden rounded-[18px] border border-white/10 bg-[#15151a]/95 shadow-[0_18px_44px_rgba(0,0,0,0.55)] backdrop-blur-xl md:hidden"
        style={{
          transform: dragging ? `translate3d(${dragX}px, ${dragY}px, 0)` : undefined,
          transition: dragging ? 'none' : 'transform 200ms cubic-bezier(0.2,0.8,0.2,1)',
        }}
        role="region"
        aria-label="المشغل المصغر"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onClickCapture={(event) => {
          if (suppressClickRef.current) {
            event.preventDefault()
            event.stopPropagation()
            suppressClickRef.current = false
          }
        }}
      >
        <div className="absolute inset-x-0 top-0 h-[3px] bg-border" aria-hidden="true">
          <span className="block h-full rounded-e-full bg-primary transition-[width] duration-500" style={{ width: `${progress}%` }} />
        </div>
        <div className="flex items-center gap-2.5 p-2.5">
          <Link
            to="/now-playing"
            className="flex min-w-0 flex-1 items-center gap-2.5"
            aria-label="فتح المشغل"
            onClick={(event) => {
              event.preventDefault()
              openNowPlaying()
            }}
          >
            <span className="block size-12 flex-none overflow-hidden rounded-xl" style={{ viewTransitionName: 'player-cover' }}>
              <CoverArt title={current.bookTitle} coverPath={current.coverPath} className="size-full rounded-xl" />
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <strong className="truncate text-xs font-semibold leading-tight">{current.title}</strong>
              <span className="truncate text-[11px] text-muted-foreground">{current.bookTitle}</span>
            </span>
          </Link>
          <div className="flex flex-none items-center gap-1">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'إيقاف' : 'تشغيل'}
              aria-busy={busy}
              className="grid size-11 place-items-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-95"
            >
              {busy ? <LoaderCircle size={19} className="animate-spin" /> : isPlaying ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="التالي"
              className="grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface-raised hover:text-foreground"
            >
              <SkipForward size={18} aria-hidden="true" className="icon-directional" />
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
