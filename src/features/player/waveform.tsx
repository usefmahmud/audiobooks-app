import { useRef } from 'react'
import { cn } from '@/utils/cn'
import { formatDuration } from '@/utils/format'

type WaveformProps = {
  progress: number
  duration: number
  onSeek: (seconds: number) => void
  bars?: number
  className?: string
}

export function Waveform({ progress, duration, onSeek, bars = 56, className }: WaveformProps) {
  const draggingRef = useRef(false)
  const safeDuration = Math.max(duration, 1)
  const ratio = Math.max(0, Math.min(1, progress / safeDuration))
  const heights = Array.from({ length: bars }, (_, i) => {
    const n = Math.sin(i * 1.7) * 0.32 + Math.sin(i * 0.7) * 0.25 + 0.55
    return Math.round(Math.max(0.18, Math.min(1, n)) * 100)
  })

  function seekToClientX(clientX: number, element: HTMLElement) {
    const rect = element.getBoundingClientRect()
    const ratioX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    onSeek(ratioX * safeDuration)
  }

  return (
    <div
      className={cn(
        'group/wave flex h-14 w-full sm:h-24 lg:h-28 cursor-pointer touch-none select-none items-center gap-[2px] rounded-[var(--radius-md)] outline-none sm:h-28 sm:gap-[3px]',
        'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background',
        className,
      )}
      dir="ltr"
      role="slider"
      aria-label="شريط التقدم"
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={Math.round(safeDuration)}
      aria-valuenow={Math.round(progress)}
      aria-valuetext={`${formatDuration(progress)} من ${formatDuration(safeDuration)}`}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') {
          event.preventDefault()
          onSeek(Math.max(0, progress - 15))
        } else if (event.key === 'ArrowRight') {
          event.preventDefault()
          onSeek(Math.min(safeDuration, progress + 15))
        } else if (event.key === 'Home') {
          event.preventDefault()
          onSeek(0)
        } else if (event.key === 'End') {
          event.preventDefault()
          onSeek(safeDuration)
        }
      }}
      onPointerDown={(event) => {
        draggingRef.current = true
        event.currentTarget.setPointerCapture(event.pointerId)
        seekToClientX(event.clientX, event.currentTarget)
      }}
      onPointerMove={(event) => {
        if (draggingRef.current) seekToClientX(event.clientX, event.currentTarget)
      }}
      onPointerUp={(event) => {
        draggingRef.current = false
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId)
        }
      }}
      onPointerCancel={() => {
        draggingRef.current = false
      }}
      onLostPointerCapture={() => {
        draggingRef.current = false
      }}
    >
      {heights.map((height, index) => {
        const played = (index + 0.5) / bars <= ratio
        return (
          <span
            key={index}
            aria-hidden="true"
            className={cn(
              'min-w-0 flex-1 rounded-full transition-[background-color,opacity] duration-200',
              played
                ? 'bg-accent shadow-[0_0_12px_-2px_rgba(244,113,79,0.55)] group-hover/wave:bg-accent-text'
                : 'bg-muted-foreground/30 group-hover/wave:bg-muted-foreground/50',
            )}
            style={{ height: `${height}%` }}
          />
        )
      })}
    </div>
  )
}
