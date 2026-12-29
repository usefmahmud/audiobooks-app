import { useRef } from 'react'

type WaveformProps = {
  progress: number
  duration: number
  onSeek: (seconds: number) => void
  bars?: number
}

export function Waveform({ progress, duration, onSeek, bars = 56 }: WaveformProps) {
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
      className="waveform"
      role="slider"
      aria-label="شريط التقدم"
      aria-valuemin={0}
      aria-valuemax={Math.round(safeDuration)}
      aria-valuenow={Math.round(progress)}
      aria-valuetext={`${Math.round(progress)} ثانية`}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') onSeek(Math.max(0, progress - 15))
        if (event.key === 'ArrowRight') onSeek(Math.min(safeDuration, progress + 15))
        if (event.key === 'Home') onSeek(0)
        if (event.key === 'End') onSeek(safeDuration)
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
    >
      {heights.map((height, index) => (
        <span
          key={index}
          className={`waveform-bar ${index / bars <= ratio ? 'is-played' : ''}`}
          style={{ height: `${height}%` }}
        />
      ))}
    </div>
  )
}
