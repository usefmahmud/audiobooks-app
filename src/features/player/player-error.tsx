import { RotateCw, TriangleAlert } from 'lucide-react'
import { cn } from '@/utils/cn'

type PlayerErrorProps = {
  message: string
  onRetry: () => void
  className?: string
}

export function PlayerError({ message, onRetry, className }: PlayerErrorProps) {
  if (!message) return null
  return (
    <div
      role="alert"
      className={cn(
        'flex items-center justify-between gap-3 rounded-[14px] border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-[11px] text-foreground',
        className,
      )}
    >
      <span className="flex min-w-0 items-start gap-2 leading-relaxed">
        <TriangleAlert size={15} className="mt-0.5 flex-none text-[#ffb4a8]" aria-hidden="true" />
        <span>{message}</span>
      </span>
      <button
        type="button"
        className="inline-flex h-9 flex-none items-center gap-1.5 rounded-full border border-red-500/25 bg-red-500/10 px-3 text-[11px] font-semibold text-foreground transition-colors hover:bg-red-500/20"
        onClick={onRetry}
      >
        <RotateCw size={13} aria-hidden="true" />
        إعادة المحاولة
      </button>
    </div>
  )
}
