import { useEffect, useRef } from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'

const TABS = ['/', '/explore', '/library', '/signin'] as const
const MIN_DISTANCE = 72
const MAX_OFF_AXIS = 56

type Point = { x: number; y: number }

function hasHorizontalScroll(target: EventTarget | null) {
  let node = target instanceof Element ? target : null
  while (node && node !== document.body) {
    const style = getComputedStyle(node)
    if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && node.scrollWidth > node.clientWidth + 8) return true
    node = node.parentElement
  }
  return false
}

/** Swipe horizontally between the four mobile primary tabs (RTL order). */
export function useSwipeNavigation() {
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const start = useRef<Point | null>(null)
  const pathRef = useRef(pathname)
  pathRef.current = pathname

  useEffect(() => {
    const onStart = (event: TouchEvent) => {
      start.current = null
      if (event.touches.length !== 1 || !window.matchMedia('(max-width: 760px)').matches) return
      const target = event.target as Element | null
      if (!target?.closest('main')) return
      if (target.closest('input, textarea, select, [contenteditable="true"], [role="slider"], [data-swipe-ignore], [role="dialog"]')) return
      if (hasHorizontalScroll(target)) return
      const touch = event.touches[0]
      if (touch.clientX < 20 || touch.clientX > window.innerWidth - 20) return
      start.current = { x: touch.clientX, y: touch.clientY }
    }

    const onEnd = (event: TouchEvent) => {
      const origin = start.current
      start.current = null
      if (!origin) return
      const touch = event.changedTouches[0]
      if (!touch) return
      const dx = touch.clientX - origin.x
      const dy = touch.clientY - origin.y
      if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dy) > MAX_OFF_AXIS || Math.abs(dx) <= Math.abs(dy) * 1.5) return
      const index = TABS.indexOf(pathRef.current as (typeof TABS)[number])
      if (index < 0) return
      // Pages are laid out right-to-left: swipe left moves to the next tab.
      const nextIndex = dx < 0 ? index + 1 : index - 1
      if (nextIndex < 0 || nextIndex >= TABS.length) return
      void navigate({ to: TABS[nextIndex] })
    }

    const onCancel = () => {
      start.current = null
    }

    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchend', onEnd, { passive: true })
    window.addEventListener('touchcancel', onCancel, { passive: true })
    return () => {
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchend', onEnd)
      window.removeEventListener('touchcancel', onCancel)
    }
  }, [navigate])
}
