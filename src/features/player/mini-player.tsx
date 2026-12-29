import { Link } from '@tanstack/react-router'
import { LoaderCircle, Pause, Play, SkipForward } from 'lucide-react'
import { usePlayer } from '@/features/player/player-provider'
import { CoverArt } from '@/components/artwork/cover-art'

export function MiniPlayer() {
  const { current, isPlaying, loading, buffering, currentTime, duration, togglePlay, next } = usePlayer()
  if (!current) return null
  const busy = loading || buffering
  const progress = Math.min(100, (currentTime / Math.max(duration || current.durationSec || 1, 1)) * 100)
  return (
    <div
      className="fixed inset-x-3 bottom-[calc(84px+env(safe-area-inset-bottom))] z-[calc(var(--z-mini)+1)] overflow-hidden rounded-[18px] border border-white/10 bg-[#15151a]/95 shadow-[0_18px_44px_rgba(0,0,0,0.55)] backdrop-blur-xl md:hidden"
      role="region"
      aria-label="المشغل المصغر"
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
