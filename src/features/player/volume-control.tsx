import { Volume1, Volume2, VolumeX } from 'lucide-react'
import { usePlayer } from '@/features/player/player-provider'
import { Slider } from '@/components/ui/slider'
import { cn } from '@/utils/cn'

export function VolumeControl({ className = '' }: { className?: string }) {
  const { volume, muted, setVolume, toggleMute } = usePlayer()
  const effective = muted ? 0 : volume
  const Icon = effective === 0 ? VolumeX : effective < 0.5 ? Volume1 : Volume2

  return (
    <div className={cn('flex items-center gap-2', className)} aria-label="التحكم في الصوت">
      <button
        type="button"
        className="grid size-11 flex-none place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface-raised hover:text-foreground"
        onClick={toggleMute}
        aria-label={muted ? 'إلغاء الكتم' : 'كتم الصوت'}
        aria-pressed={muted}
      >
        <Icon size={18} aria-hidden="true" />
      </button>
      <Slider
        value={[effective]}
        max={1}
        step={0.05}
        dir="ltr"
        onValueChange={([value]) => setVolume(value)}
        aria-label="مستوى الصوت"
        className="flex-1"
      />
      <span className="w-9 text-end text-[10px] tabular-nums text-muted-foreground" dir="ltr">
        {Math.round(effective * 100)}%
      </span>
    </div>
  )
}
