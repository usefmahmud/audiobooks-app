type WaveformProps = {
  progress: number
  duration: number
  onSeek: (seconds: number) => void
  bars?: number
}

export function Waveform({ progress, duration, onSeek, bars = 56 }: WaveformProps) {
  const safeDuration = Math.max(duration, 1)
  const ratio = Math.max(0, Math.min(1, progress / safeDuration))
  const heights = Array.from({ length: bars }, (_, i) => {
    const n = Math.sin(i * 1.7) * 0.32 + Math.sin(i * 0.7) * 0.25 + 0.55
    return Math.round(Math.max(0.18, Math.min(1, n)) * 100)
  })

  return (
    <div
      className="waveform"
      role="slider"
      aria-label="شريط التقدم"
      aria-valuemin={0}
      aria-valuemax={Math.round(safeDuration)}
      aria-valuenow={Math.round(progress)}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') onSeek(Math.max(0, progress - 15))
        if (event.key === 'ArrowRight') onSeek(Math.min(safeDuration, progress + 15))
      }}
      onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect()
        const fromRight = (rect.right - event.clientX) / rect.width
        const fromLeft = (event.clientX - rect.left) / rect.width
        const direction = getComputedStyle(event.currentTarget).direction === 'rtl' ? fromRight : fromLeft
        onSeek(Math.max(0, Math.min(1, direction)) * safeDuration)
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
