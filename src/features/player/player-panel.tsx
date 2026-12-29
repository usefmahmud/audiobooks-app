import { Link } from '@tanstack/react-router'
import { ListMusic, Volume2, VolumeX } from 'lucide-react'
import { usePlayer } from '@/features/player/player-provider'
import { formatDuration } from '@/utils/format'
import { CoverArt } from '@/components/artwork/cover-art'
import { QueuePanel } from '@/features/player/queue-panel'
import { SleepTimerControl } from '@/features/player/sleep-timer-control'
import { TransportControls } from '@/features/player/transport-controls'
import { Slider } from '@/components/ui/slider'

export function PlayerPanel() {
  const {
    current,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    speed,
    queueOpen,
    error,
    seek,
    setSpeed,
    setVolume,
    toggleMute,
    setQueueOpen,
  } = usePlayer()

  if (!current) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-muted-foreground">
        <span className="grid size-14 place-items-center rounded-full bg-surface-raised text-muted-foreground" aria-hidden="true">
          <ListMusic size={24} />
        </span>
        <p className="m-0 max-w-[18ch] text-xs leading-relaxed">اختر كتابًا وابدأ الاستماع</p>
      </div>
    )
  }

  if (queueOpen) {
    return <QueuePanel onClose={() => setQueueOpen(false)} />
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[10px] font-semibold tracking-wide text-accent-text">يُشغَّل الآن</span>
        <button
          type="button"
          className="grid size-11 place-items-center rounded-full bg-surface-raised text-muted-foreground transition-colors hover:bg-accent/15 hover:text-accent-text"
          onClick={() => setQueueOpen(true)}
          aria-label="فتح القائمة"
          title="القائمة"
        >
          <ListMusic size={19} />
        </button>
      </div>

      <div className="relative">
        <div className="pointer-events-none absolute -inset-3 rounded-[28px] bg-accent/15 blur-2xl" aria-hidden="true" />
        <Link to="/now-playing" className="group relative block overflow-hidden rounded-[18px] shadow-[0_20px_50px_-18px_rgba(0,0,0,0.7)]" aria-label="فتح المشغل">
          <CoverArt title={current.bookTitle} coverPath={current.coverPath} className="rounded-[18px]" />
          <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all duration-200 group-hover:bg-black/25 group-hover:opacity-100">
            <span className="rounded-full bg-black/50 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-sm">فتح المشغل</span>
          </span>
        </Link>
        <div className="mt-3 flex items-center justify-center gap-1.5" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((bar) => (
            <span
              key={bar}
              className={`block w-1 rounded-full bg-primary/70 ${isPlaying ? 'animate-pulse' : 'opacity-40'}`}
              style={{ height: `${10 + ((bar * 7) % 13)}px`, animationDelay: `${bar * 120}ms` }}
            />
          ))}
        </div>
      </div>

      <div className="min-w-0 text-center">
        <Link to="/now-playing" className="block truncate font-display text-base leading-snug text-foreground hover:text-accent-text">
          {current.title}
        </Link>
        <p className="mt-1 truncate text-xs text-muted-foreground">
          {current.bookTitle}{current.author ? ` · ${current.author}` : ''}
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <Slider
          value={[Math.min(currentTime, Math.max(duration, 1))]}
          max={Math.max(duration, 1)}
          step={0.5}
          dir="ltr"
          onValueChange={([value]) => seek(value)}
          aria-label="موضع التشغيل"
        />
        <div className="flex items-center justify-between text-[10px] tabular-nums text-muted-foreground" dir="ltr">
          <span>{formatDuration(currentTime)}</span>
          <span>{formatDuration(duration || current.durationSec || 0)}</span>
        </div>
      </div>

      {error && <p className="m-0 rounded-[var(--radius-sm)] bg-red-500/15 px-3 py-2 text-[11px] text-foreground" role="alert">{error}</p>}

      <TransportControls variant="panel" />

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          className="h-10 rounded-full border border-border bg-surface-raised px-3 text-xs font-semibold text-foreground transition-colors hover:border-accent/40 hover:text-accent-text"
          onClick={() => setSpeed(speed >= 3 ? 0.5 : Number((speed + 0.25).toFixed(2)))}
          aria-label={`سرعة التشغيل ${speed} ضعف`}
          title="سرعة التشغيل"
        >
          {speed}x
        </button>
        <SleepTimerControl className="h-10 rounded-full border border-border bg-surface-raised px-3 text-xs font-medium text-foreground hover:border-accent/40 hover:bg-surface-raised hover:text-accent-text" />
      </div>

      <div className="flex items-center gap-1.5 border-t border-border pt-3">
        <button
          type="button"
          className="grid size-11 flex-none place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface-raised hover:text-foreground"
          onClick={toggleMute}
          aria-label={muted ? 'إلغاء الكتم' : 'كتم الصوت'}
        >
          {muted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <Slider
          value={[muted ? 0 : volume]}
          max={1}
          step={0.05}
          dir="ltr"
          onValueChange={([value]) => setVolume(value)}
          aria-label="مستوى الصوت"
          className="flex-1"
        />
      </div>
    </div>
  )
}
