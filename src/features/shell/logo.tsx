import { AudioLines } from 'lucide-react'
import { cn } from '@/utils/cn'

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5" aria-label="أصداء">
      <span
        className={cn(
          'grid shrink-0 place-items-center bg-accent text-accent-ink shadow-[0_6px_18px_color-mix(in_srgb,var(--accent)_28%,transparent)]',
          compact ? 'size-[30px] rounded-[10px]' : 'size-9 rounded-xl',
        )}
        aria-hidden="true"
      >
        <AudioLines size={20} strokeWidth={2.4} />
      </span>
      <span className={cn('whitespace-nowrap font-display font-bold', compact ? 'inline text-[17px]' : 'text-xl')}>أصداء</span>
    </div>
  )
}
