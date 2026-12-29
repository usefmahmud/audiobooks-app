import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

export function GenreChips({
  items,
  value,
  onChange,
}: {
  items: string[]
  value: string
  onChange: (next: string) => void
}) {
  return (
    <div
      role="tablist"
      aria-label="التصنيفات"
      className="-mx-4 flex snap-x items-center gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] [overscroll-behavior-inline:contain] [&::-webkit-scrollbar]:hidden max-md:scroll-px-4 md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
    >
      {items.map((item) => {
        const selected = value === item
        return (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item)}
            className={cn(
              'inline-flex min-h-11 shrink-0 snap-start items-center whitespace-nowrap rounded-full px-4 text-xs font-semibold transition-all duration-200 active:scale-95',
              selected
                ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25'
                : 'bg-card text-muted-foreground hover:bg-surface-raised hover:text-foreground',
            )}
          >
            {item}
          </button>
        )
      })}
    </div>
  )
}

export function SectionHead({
  title,
  meta,
  action,
}: {
  title: ReactNode
  meta?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="min-w-0 truncate font-display text-[19px] font-bold leading-[1.3] text-foreground">{title}</h2>
      {(meta || action) && (
        <div className="flex shrink-0 items-center gap-2">
          {meta && <span className="text-xs text-muted-foreground tabular-nums">{meta}</span>}
          {action}
        </div>
      )}
    </div>
  )
}

export function FormError({ message, className }: { message: string; className?: string }) {
  if (!message) return null
  return (
    <p
      role="alert"
      className={cn('mb-0 rounded-[var(--radius-sm)] bg-red-500/15 px-3 py-2.5 text-xs leading-relaxed text-foreground', className)}
    >
      {message}
    </p>
  )
}
