import { useRef, useState, type TouchEvent as ReactTouchEvent } from 'react'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { QueuePanel } from '@/features/player/queue-panel'

type QueueDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type DragState = {
  startY: number
  startedAt: number
}

/** Mobile bottom drawer that can be dragged down from anywhere while the list is at the top. */
export function QueueDrawer({ open, onOpenChange }: QueueDrawerProps) {
  const [dragY, setDragY] = useState(0)
  const [dragging, setDragging] = useState(false)
  const drag = useRef<DragState | null>(null)

  function canStartDrag(target: EventTarget | null) {
    let node = target instanceof Element ? target : null
    while (node && node !== document.body) {
      const style = getComputedStyle(node)
      if ((style.overflowY === 'auto' || style.overflowY === 'scroll') && node.scrollHeight > node.clientHeight + 4) {
        return node.scrollTop <= 0
      }
      node = node.parentElement
    }
    return true
  }

  function onTouchStart(event: ReactTouchEvent<HTMLDivElement>) {
    if (event.touches.length !== 1) return
    if ((event.target as Element).closest('input, textarea, [role="slider"]')) return
    if (!canStartDrag(event.target)) return
    drag.current = { startY: event.touches[0].clientY, startedAt: performance.now() }
    setDragging(false)
  }

  function onTouchMove(event: ReactTouchEvent<HTMLDivElement>) {
    const state = drag.current
    if (!state) return
    const dy = event.touches[0].clientY - state.startY
    if (dy <= 0) {
      setDragY(0)
      return
    }
    setDragging(true)
    setDragY(dy)
  }

  function finishDrag(event: ReactTouchEvent<HTMLDivElement>, cancelled = false) {
    const state = drag.current
    drag.current = null
    setDragging(false)
    if (!state || cancelled) {
      setDragY(0)
      return
    }
    const endY = event.changedTouches[0]?.clientY ?? state.startY
    const dy = Math.max(0, endY - state.startY)
    const elapsed = Math.max(1, performance.now() - state.startedAt)
    const shouldClose = dy > 110 || (dy > 28 && dy / elapsed > 0.55)
    setDragY(0)
    if (shouldClose) onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        showClose={false}
        className="pointer-events-none h-[86dvh] max-h-[86dvh] overflow-hidden border-0 bg-transparent p-0 pb-0 shadow-none"
      >
        <div
          className="pointer-events-auto flex h-full min-h-0 flex-col rounded-t-3xl border border-border bg-popover text-popover-foreground shadow-2xl will-change-transform"
          style={{
            transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
            transition: dragging ? 'none' : 'transform 180ms cubic-bezier(0.2,0.8,0.2,1)',
          }}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={(event) => finishDrag(event)}
          onTouchCancel={(event) => finishDrag(event, true)}
        >
          <div className="mx-auto mt-2 h-1.5 w-12 flex-none rounded-full bg-muted-foreground/40" aria-hidden="true" />
          <div className="flex min-h-0 flex-1 flex-col pb-[env(safe-area-inset-bottom)]">
            <QueuePanel onClose={() => onOpenChange(false)} />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
