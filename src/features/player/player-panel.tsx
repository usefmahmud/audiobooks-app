import { Link } from '@tanstack/react-router'
import { ListMusic, SkipForward } from 'lucide-react'
import { usePlayer } from '@/features/player/player-provider'
import { formatDuration } from '@/utils/format'
import { CoverArt } from '@/components/artwork/cover-art'
import { QueuePanel } from '@/features/player/queue-panel'
import { SleepTimerControl } from '@/features/player/sleep-timer-control'
import { PlaybackOptionsControl } from '@/features/player/playback-options-control'
import { SpeedControl } from '@/features/player/speed-control'
import { TransportControls } from '@/features/player/transport-controls'
import { VolumeControl } from '@/features/player/volume-control'
import { PlayerError } from '@/features/player/player-error'
import { Slider } from '@/components/ui/slider'

export function PlayerPanel() {
  const {
    current,
    queue,
    currentIndex,
    isPlaying,
    currentTime,
    duration,
    buffering,
    queueOpen,
    repeat,
    error,
    seek,
    retry,
    next,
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

  const nextItem = queue[currentIndex + 1] ?? (repeat === 'queue' ? queue[0] : null)
  const total = duration || current.durationSec || 0

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold tracking-wide text-accent-text">يُشغَّل الآن</span>
          {buffering && <span className="text-[10px] text-muted-foreground">جارٍ التحميل…</span>}
        </div>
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
        <Link to="/now-playing" className="group relative mx-auto block w-[min(76%,230px)] overflow-hidden rounded-[18px] shadow-[0_20px_50px_-18px_rgba(0,0,0,0.7)]" aria-label="فتح المشغل">
          <CoverArt title={current.bookTitle} coverPath={current.coverPath} className="aspect-square rounded-[18px]" />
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

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
          <span>الفصل {currentIndex + 1} من {queue.length}</span>
          <span>{Math.round(total > 0 ? Math.min(100, (currentTime / total) * 100) : 0)}%</span>
        </div>
        <Slider
          value={[Math.min(currentTime, Math.max(total, 1))]}
          max={Math.max(total, 1)}
          step={0.5}
          dir="ltr"
          onValueChange={([value]) => seek(value)}
          aria-label="موضع التشغيل"
        />
        <div className="flex items-center justify-between text-[10px] tabular-nums text-muted-foreground" dir="ltr">
          <span>{formatDuration(currentTime)}</span>
          <span>{formatDuration(total)}</span>
        </div>
      </div>

      <PlayerError message={error} onRetry={retry} />

      <TransportControls variant="panel" />

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <SpeedControl className="h-11 rounded-full border border-border bg-surface-raised px-3 text-xs font-semibold text-foreground hover:border-accent/40 hover:bg-surface-raised hover:text-accent-text" />
        <SleepTimerControl className="h-11 rounded-full border border-border bg-surface-raised px-3 text-xs font-medium text-foreground hover:border-accent/40 hover:bg-surface-raised hover:text-accent-text" />
        <PlaybackOptionsControl className="h-11 rounded-full border border-border bg-surface-raised px-3 text-xs font-medium text-foreground hover:border-accent/40 hover:bg-surface-raised hover:text-accent-text" />
      </div>

      <button
        type="button"
        onClick={next}
        disabled={!nextItem}
        className="flex items-center gap-2.5 rounded-[14px] border border-border bg-background/40 px-3 py-2.5 text-start transition-colors hover:border-accent/35 hover:bg-surface-raised disabled:pointer-events-none disabled:opacity-70"
      >
        <span className="grid size-8 flex-none place-items-center rounded-full bg-surface-raised text-muted-foreground" aria-hidden="true">
          <SkipForward size={14} aria-hidden="true" className="icon-directional" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-semibold text-muted-foreground">التالي</span>
          <span className="mt-0.5 block truncate text-[11px] text-foreground">{nextItem?.title || 'نهاية القائمة'}</span>
        </span>
      </button>

      <div className="mt-auto border-t border-border pt-2">
        <VolumeControl />
      </div>
    </div>
  )
}
