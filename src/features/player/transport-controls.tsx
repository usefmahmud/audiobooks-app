import {
  LoaderCircle,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react'
import { usePlayer } from '@/features/player/player-provider'
import { cn } from '@/utils/cn'

type TransportControlsProps = {
  variant?: 'panel' | 'stage'
}

const BASE_BUTTON =
  'relative grid shrink-0 place-items-center rounded-full text-muted-foreground transition-all duration-200 hover:bg-surface-raised hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 active:scale-95'

const ACTIVE_BUTTON =
  'bg-accent/20 text-accent-text ring-1 ring-inset ring-accent/45 hover:bg-accent/25 hover:text-accent-text'

export function TransportControls({ variant = 'panel' }: TransportControlsProps) {
  const {
    isPlaying,
    loading,
    buffering,
    shuffle,
    repeat,
    skipBackward,
    skipForward,
    togglePlay,
    toggleShuffle,
    cycleRepeat,
    next,
    previous,
    skip,
  } = usePlayer()

  const stage = variant === 'stage'
  const busy = loading || buffering
  const secondarySize = 'size-11' // 44px touch target
  const playSize = stage ? 'size-[60px] sm:size-16' : 'size-[60px]'
  const playIcon = stage ? 28 : 25
  const repeatLabel =
    repeat === 'chapter' ? 'تكرار: الفصل' : repeat === 'queue' ? 'تكرار: القائمة' : 'تكرار: إيقاف'

  return (
    <div
      role="group"
      aria-label="أدوات التشغيل"
      data-swipe-ignore
      className={cn('flex items-center justify-center', stage ? 'gap-0.5 sm:gap-1.5' : 'gap-0.5')}
    >
      {stage && (
        <button
          type="button"
          onClick={toggleShuffle}
          aria-label="عشوائي"
          aria-pressed={shuffle}
          title="عشوائي"
          className={cn(BASE_BUTTON, secondarySize, shuffle && ACTIVE_BUTTON)}
        >
          <Shuffle size={18} aria-hidden="true" />
        </button>
      )}

      <button
        type="button"
        onClick={previous}
        aria-label="السابق"
        title="السابق"
        className={cn(BASE_BUTTON, secondarySize, 'hover:bg-transparent hover:text-foreground')}
      >
        <SkipBack size={20} aria-hidden="true" className="icon-directional" />
      </button>

      <button
        type="button"
        onClick={() => skip(-skipBackward)}
        aria-label={`رجوع ${skipBackward} ثانية`}
        title={`رجوع ${skipBackward} ثانية`}
        className={cn(BASE_BUTTON, secondarySize, 'text-foreground/75')}
      >
        <span className="relative grid place-items-center">
          <RotateCcw size={21} aria-hidden="true" />
          <span aria-hidden="true" className="absolute inset-0 grid place-items-center pt-px text-[9px] font-extrabold leading-none">
            {skipBackward}
          </span>
        </span>
      </button>

      <button
        type="button"
        onClick={togglePlay}
        aria-label={isPlaying ? 'إيقاف' : 'تشغيل'}
        aria-busy={busy}
        className={cn(
          'grid shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-all duration-200 hover:scale-[1.04] hover:bg-primary/90 active:scale-95',
          'shadow-[0_16px_36px_-12px_rgba(244,113,79,0.65)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          playSize,
        )}
      >
        {busy ? (
          <LoaderCircle size={playIcon} className="animate-spin" aria-hidden="true" />
        ) : isPlaying ? (
          <Pause size={playIcon} fill="currentColor" aria-hidden="true" />
        ) : (
          <Play size={playIcon} fill="currentColor" aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        onClick={() => skip(skipForward)}
        aria-label={`تقدّم ${skipForward} ثانية`}
        title={`تقدّم ${skipForward} ثانية`}
        className={cn(BASE_BUTTON, secondarySize, 'text-foreground/75')}
      >
        <span className="relative grid place-items-center">
          <RotateCw size={21} aria-hidden="true" />
          <span aria-hidden="true" className="absolute inset-0 grid place-items-center pt-px text-[9px] font-extrabold leading-none">
            {skipForward}
          </span>
        </span>
      </button>

      <button
        type="button"
        onClick={next}
        aria-label="التالي"
        title="التالي"
        className={cn(BASE_BUTTON, secondarySize, 'hover:bg-transparent hover:text-foreground')}
      >
        <SkipForward size={20} aria-hidden="true" className="icon-directional" />
      </button>

      {stage && (
        <button
          type="button"
          onClick={cycleRepeat}
          aria-label={repeatLabel}
          aria-pressed={repeat !== 'off'}
          title={repeatLabel}
          className={cn(BASE_BUTTON, secondarySize, repeat !== 'off' && ACTIVE_BUTTON)}
        >
          {repeat === 'chapter' ? <Repeat1 size={18} aria-hidden="true" /> : <Repeat size={18} aria-hidden="true" />}
        </button>
      )}
    </div>
  )
}
