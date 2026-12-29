import { useEffect, useRef } from 'react'
import { ArrowDown, ArrowUp, GripVertical, ListMusic, Play, X } from 'lucide-react'
import { usePlayer } from '@/features/player/player-provider'
import { countLabel, formatDuration } from '@/utils/format'
import { cn } from '@/utils/cn'
import { useIsMobile } from '@/features/player/use-is-mobile'

export function QueuePanel({ onClose }: { onClose?: () => void }) {
  const { queue, currentIndex, jumpTo, removeAt, moveItem } = usePlayer()
  const isMobile = useIsMobile()
  const currentItemRef = useRef<HTMLLIElement>(null)

  useEffect(() => {
    currentItemRef.current?.scrollIntoView({ block: 'nearest' })
  }, [])

  const header = (
    <div className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
      <strong className="flex items-center gap-2 font-display text-sm font-bold">
        القائمة
        {queue.length > 0 && (
          <span className="rounded-full bg-surface-raised px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
            {countLabel(queue.length, { one: 'فصل واحد', two: 'فصلان', few: '{n} فصول', many: '{n} فصلًا' })}
          </span>
        )}
      </strong>
      {onClose && (
        <button
          type="button"
          className="grid size-11 place-items-center rounded-full bg-surface-raised text-muted-foreground transition-colors hover:bg-accent/15 hover:text-accent-text"
          onClick={onClose}
          aria-label="إغلاق القائمة"
        >
          <X size={17} />
        </button>
      )}
    </div>
  )

  if (!queue.length) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        {header}
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-muted-foreground">
          <span className="grid size-12 place-items-center rounded-full bg-surface-raised"><ListMusic size={20} /></span>
          <p className="m-0 text-xs">مفيش حلقات في القائمة.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {header}
      <ol className="m-0 flex min-h-0 flex-1 list-none flex-col gap-1.5 overflow-y-auto px-3 pb-4">
        {queue.map((item, index) => (
          <li
            key={`${item.chapterId}-${index}`}
            className={cn(
              'flex items-center gap-2 rounded-[14px] border border-transparent px-1.5 py-1 transition-colors',
              index === currentIndex ? 'border-accent/25 bg-accent/10' : 'hover:bg-surface-raised',
            )}
            ref={index === currentIndex ? currentItemRef : undefined}
            aria-current={index === currentIndex ? 'true' : undefined}
            draggable={!isMobile}
            onDragStart={(event) => event.dataTransfer.setData('text/plain', String(index))}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              const from = Number(event.dataTransfer.getData('text/plain'))
              if (Number.isInteger(from)) moveItem(from, index)
            }}
          >
            {!isMobile && (
              <span className="grid size-8 flex-none cursor-grab place-items-center text-muted-foreground/60 active:cursor-grabbing" aria-hidden="true">
                <GripVertical size={16} />
              </span>
            )}
            <button
              type="button"
              className="flex min-w-0 flex-1 flex-col gap-0.5 bg-transparent px-1 py-2 text-start"
              onClick={() => jumpTo(index)}
              aria-label={`تشغيل ${item.title}`}
              aria-current={index === currentIndex ? 'true' : undefined}
            >
              <span className={cn('truncate text-xs font-semibold', index === currentIndex && 'text-accent-text')}>{item.title}</span>
              <span className="truncate text-[11px] text-muted-foreground">
                {index === currentIndex ? 'قيد التشغيل · ' : ''}{item.bookTitle}{item.durationSec ? ` · ${formatDuration(item.durationSec)}` : ''}
              </span>
            </button>
            <div className="flex flex-none items-center gap-0.5">
              {isMobile ? (
                <>
                  <button
                    type="button"
                    className="grid size-11 place-items-center rounded-full text-foreground/70 transition-colors hover:bg-surface-raised hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
                    onClick={() => moveItem(index, index - 1)}
                    disabled={index === 0}
                    aria-label={`تحريك ${item.title} لأعلى`}
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    type="button"
                    className="grid size-11 place-items-center rounded-full text-foreground/70 transition-colors hover:bg-surface-raised hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
                    onClick={() => moveItem(index, index + 1)}
                    disabled={index === queue.length - 1}
                    aria-label={`تحريك ${item.title} لأسفل`}
                  >
                    <ArrowDown size={16} />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                  onClick={() => jumpTo(index)}
                  aria-label={`تشغيل ${item.title}`}
                >
                  <Play size={14} />
                </button>
              )}
              <button
                type="button"
                className={cn(
                  'place-items-center rounded-full text-[#ff9d92]/80 transition-colors hover:bg-red-500/15 hover:text-[#ffb4a8]',
                  isMobile ? 'grid size-11' : 'grid size-9',
                )}
                onClick={() => removeAt(index)}
                aria-label={`إزالة ${item.title}`}
              >
                <X size={15} />
              </button>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
