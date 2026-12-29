import { useEffect, useRef, type RefObject } from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'

const TABS = ['/', '/explore', '/library', '/signin'] as const
const MIN_DISTANCE = 72
const MAX_OFF_AXIS = 56
const MIN_VELOCITY = 0.45

type PagerMode = 'pending' | 'vertical' | 'shelf' | 'pager'
type Gesture = {
  x: number
  y: number
  target: Element | null
  mode: PagerMode
  shelf: Element | null
  lastX: number
  lastAt: number
  velocity: number
}

function findHorizontalShelf(target: Element | null) {
  let node = target
  while (node && node !== document.body) {
    const style = getComputedStyle(node)
    if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && node.scrollWidth > node.clientWidth + 8) return node
    node = node.parentElement
  }
  return null
}

function shelfCanScroll(node: Element, dx: number) {
  const max = node.scrollWidth - node.clientWidth
  const style = getComputedStyle(node)
  // RTL scrollLeft is negative in Chromium/Safari; abs() works for both conventions.
  const progress = style.direction === 'rtl' ? Math.min(max, Math.abs(node.scrollLeft)) : Math.min(max, Math.max(0, node.scrollLeft))
  return dx < 0 ? progress < max - 1 : progress > 1
}

function tabIndexFor(pathname: string) {
  return TABS.indexOf(pathname as (typeof TABS)[number])
}

function targetIndexFor(index: number, dx: number) {
  // Pages are laid out right-to-left: swipe left moves to the next tab.
  return dx < 0 ? index + 1 : index - 1
}

/** Interactive RTL tab pager for mobile primary tabs. */
export function useSwipeNavigation(mainRef: RefObject<HTMLElement | null>) {
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const gesture = useRef<Gesture | null>(null)
  const settleTimer = useRef<number | null>(null)
  const pathRef = useRef(pathname)
  pathRef.current = pathname

  useEffect(() => {
    function clearSettle() {
      if (settleTimer.current !== null) {
        window.clearTimeout(settleTimer.current)
        settleTimer.current = null
      }
    }

    function setDrag(px: number, animate: boolean) {
      const node = mainRef.current
      if (!node) return
      clearSettle()
      node.style.transition = animate ? 'transform 190ms cubic-bezier(0.2,0.8,0.2,1)' : 'none'
      node.style.willChange = 'transform'
      node.style.transform = `translate3d(${Math.round(px)}px,0,0)`
      if (animate) {
        settleTimer.current = window.setTimeout(() => {
          if (mainRef.current) {
            mainRef.current.style.transition = ''
            mainRef.current.style.transform = ''
            mainRef.current.style.willChange = ''
          }
          settleTimer.current = null
        }, 210)
      }
    }

    function resetDrag() {
      clearSettle()
      if (mainRef.current) {
        mainRef.current.style.transition = ''
        mainRef.current.style.transform = ''
        mainRef.current.style.willChange = ''
      }
    }

    function navigateTo(targetIndex: number) {
      resetDrag()
      void navigate({ to: TABS[targetIndex] })
    }

    const onStart = (event: TouchEvent) => {
      resetDrag()
      gesture.current = null
      if (event.touches.length !== 1 || !window.matchMedia('(max-width: 760px)').matches) return
      if (tabIndexFor(pathRef.current) < 0) return
      const target = event.target instanceof Element ? event.target : null
      if (!target?.closest('main')) return
      if (target.closest('input, textarea, select, [contenteditable="true"], [role="slider"], [data-swipe-ignore], [role="dialog"]')) return
      const touch = event.touches[0]
      gesture.current = {
        x: touch.clientX,
        y: touch.clientY,
        target,
        mode: 'pending',
        shelf: null,
        lastX: touch.clientX,
        lastAt: performance.now(),
        velocity: 0,
      }
    }

    const onMove = (event: TouchEvent) => {
      const active = gesture.current
      if (!active || active.mode === 'vertical') return
      const touch = event.touches[0]
      if (!touch) return
      const dx = touch.clientX - active.x
      const dy = touch.clientY - active.y

      if (active.mode === 'pending') {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
        if (Math.abs(dy) > Math.abs(dx)) {
          active.mode = 'vertical'
          return
        }
        if (Math.abs(dx) <= Math.abs(dy) * 1.2) return
        const shelf = findHorizontalShelf(active.target)
        if (shelf && shelfCanScroll(shelf, dx)) {
          active.mode = 'shelf'
          active.shelf = shelf
          return
        }
        active.mode = 'pager'
      }

      if (active.mode === 'shelf') {
        if (active.shelf && shelfCanScroll(active.shelf, dx)) return
        // The shelf hit its edge mid-gesture: continue as a tab drag from here.
        active.mode = 'pager'
        active.x = touch.clientX
        active.y = touch.clientY
        active.lastX = touch.clientX
        active.lastAt = performance.now()
        return
      }

      if (active.mode !== 'pager') return
      if (event.cancelable) event.preventDefault()
      const index = tabIndexFor(pathRef.current)
      if (index < 0) return
      const nextIndex = targetIndexFor(index, dx)
      const hasTarget = nextIndex >= 0 && nextIndex < TABS.length
      const factor = hasTarget ? 0.9 : 0.16
      const limit = window.innerWidth * 0.85
      setDrag(Math.max(-limit, Math.min(limit, dx * factor)), false)
      active.velocity = (touch.clientX - active.lastX) / Math.max(1, performance.now() - active.lastAt)
      active.lastX = touch.clientX
      active.lastAt = performance.now()
    }

    const finish = (event: TouchEvent, cancelled = false) => {
      const active = gesture.current
      gesture.current = null
      if (!active) return
      if (cancelled || active.mode === 'vertical' || active.mode === 'shelf') {
        resetDrag()
        return
      }
      const index = tabIndexFor(pathRef.current)
      if (index < 0) {
        resetDrag()
        return
      }
      const touch = event.changedTouches[0]
      if (!touch) {
        setDrag(0, true)
        return
      }
      const dx = touch.clientX - active.x
      const dy = touch.clientY - active.y
      const nextIndex = targetIndexFor(index, dx)
      const hasTarget = nextIndex >= 0 && nextIndex < TABS.length
      let shelfBlocks = false
      if (active.mode === 'pending') {
        const shelf = findHorizontalShelf(active.target)
        shelfBlocks = Boolean(shelf && shelfCanScroll(shelf, dx))
      }
      const farEnough = Math.abs(dx) >= MIN_DISTANCE
      const fastEnough = Math.abs(active.velocity) > MIN_VELOCITY && Math.abs(dx) > 40
      const mostlyHorizontal = Math.abs(dy) <= MAX_OFF_AXIS && Math.abs(dx) > Math.abs(dy) * 1.5

      if (hasTarget && !shelfBlocks && mostlyHorizontal && (farEnough || fastEnough)) {
        navigateTo(nextIndex)
        return
      }
      setDrag(0, true)
    }

    const onEnd = (event: TouchEvent) => finish(event)
    const onCancel = (event: TouchEvent) => finish(event, true)

    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchmove', onMove, { passive: false })
    window.addEventListener('touchend', onEnd, { passive: true })
    window.addEventListener('touchcancel', onCancel, { passive: true })
    return () => {
      clearSettle()
      resetDrag()
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onEnd)
      window.removeEventListener('touchcancel', onCancel)
    }
  }, [navigate, mainRef])

  useEffect(() => {
    const node = mainRef.current
    if (node) {
      node.style.transition = ''
      node.style.transform = ''
      node.style.willChange = ''
    }
  }, [pathname, mainRef])
}
