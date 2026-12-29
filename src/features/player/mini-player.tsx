import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { LoaderCircle, Pause, Play, SkipForward } from 'lucide-react'
import { usePlayer } from '@/features/player/player-provider'
import { CoverArt } from '@/components/artwork/cover-art'

type SwipeGesture = {
  pointerId: number
  startX: number
  startY: number
  lastX: number
  startTime: number
  lastTime: number
  locked: boolean
}

const SWIPE_DISTANCE = 48
const SWIPE_VELOCITY = 0.4
const MAX_DRAG = 96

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
  } = usePlayer()
  const [dragX, setDragX] = useState(0)
  const [dragging, setDragging] = useState(false)
  const gestureRef = useRef<SwipeGesture | null>(null)
  const suppressClickRef = useRef(false)

  if (!current) return null

  const busy = loading || buffering
  const progress = Math.min(100, (currentTime / Math.max(duration || current.durationSec || 1, 1)) * 100)
  const canGoNext = shuffle || currentIndex < queue.length - 1 || repeat === 'queue'

  function resetGesture() {
    gestureRef.current = null
    setDragging(false)
    setDragX(0)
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
      startTime: event.timeStamp,
      lastTime: event.timeStamp,
      locked: false,
    }
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const gesture = gestureRef.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    const dx = event.clientX - gesture.startX
    const dy = event.clientY - gesture.startY

    if (!gesture.locked) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
      // Vertical gestures belong to the page; horizontal ones belong to the player.
      if (Math.abs(dy) >= Math.abs(dx)) {
        gestureRef.current = null
        return
      }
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
    gesture.lastTime = event.timeStamp
    setDragX(Math.max(-MAX_DRAG, Math.min(MAX_DRAG, dx)))
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const gesture = gestureRef.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    gestureRef.current = null
    if (!gesture.locked) {
      setDragging(false)
      return
    }

    const dx = gesture.lastX - gesture.startX
    const elapsed = Math.max(1, gesture.lastTime - gesture.startTime)
    const velocity = dx / elapsed
    const passed = Math.abs(dx) >= SWIPE_DISTANCE || (Math.abs(velocity) >= SWIPE_VELOCITY && Math.abs(dx) >= 24)

    // A swipe must not be mistaken for a tap on the cover/link/buttons underneath.
    suppressClickRef.current = true
    window.setTimeout(() => {
      suppressClickRef.current = false
    }, 80)

    if (passed) {
      if (dx < 0) {
        if (canGoNext) next()
      } else {
        previous()
      }
    }
    setDragX(0)
    setDragging(false)
  }

  function onPointerCancel() {
    resetGesture()
  }

  return (
    <div
      className="fixed inset-x-3 bottom-[calc(84px+env(safe-area-inset-bottom))] z-[calc(var(--z-mini)+1)] touch-pan-y select-none overflow-hidden rounded-[18px] border border-white/10 bg-[#15151a]/95 shadow-[0_18px_44px_rgba(0,0,0,0.55)] backdrop-blur-xl md:hidden"
      style={{
        transform: dragging ? `translateX(${dragX}px)` : undefined,
        transition: dragging ? 'none' : 'transform 180ms cubic-bezier(0.2,0.8,0.2,1)',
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
        <Link to="/now-playing" className="flex min-w-0 flex-1 items-center gap-2.5" aria-label="فتح المشغل">
          <CoverArt title={current.bookTitle} coverPath={current.coverPath} className="size-12 flex-none rounded-xl" />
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
            <SkipForward size={18} />
          </button>
        </div>
      </div>
    </div>
  )
}
