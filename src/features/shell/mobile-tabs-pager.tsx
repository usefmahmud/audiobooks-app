import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import useEmblaCarousel from 'embla-carousel-react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { LoadingState } from '@/components'

export const TAB_ROUTES = ['/', '/explore', '/library', '/signin'] as const
export type TabRoute = (typeof TAB_ROUTES)[number]

const HomePage = lazy(() => import('@/features/catalog').then((module) => ({ default: module.HomePage })))
const ExplorePage = lazy(() => import('@/features/catalog').then((module) => ({ default: module.ExplorePage })))
const LibraryPage = lazy(() => import('@/features/library').then((module) => ({ default: module.LibraryPage })))
const SignInPage = lazy(() => import('@/features/auth').then((module) => ({ default: module.SignInPage })))

function findHorizontalShelf(target: EventTarget | null): Element | null {
  let node = target instanceof Element ? target : null
  while (node && node !== document.body) {
    const style = getComputedStyle(node)
    if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && node.scrollWidth > node.clientWidth + 8) return node
    node = node.parentElement
  }
  return null
}

const PAGE_BY_TAB: Record<TabRoute, typeof HomePage> = {
  '/': HomePage,
  '/explore': ExplorePage,
  '/library': LibraryPage,
  '/signin': SignInPage,
}

function tabIndexFor(pathname: string) {
  return TAB_ROUTES.indexOf(pathname as TabRoute)
}

// Stable reference: useEmblaCarousel re-inits when options change, so a fresh
// callback on every render would reset the pager mid-transition.
function watchPagerDrag(_api: unknown, event: Event) {
  const target = event.target instanceof Element ? event.target : null
  if (target?.closest('input, textarea, select, [contenteditable="true"], [role="slider"], [data-swipe-ignore]')) return false
  if (findHorizontalShelf(target)) return false
  return true
}

/** Four real tab screens inside Embla on mobile; desktop keeps the normal router outlet. */
export function MobileTabsPager() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const navigate = useNavigate()
  const activeIndex = Math.max(0, tabIndexFor(pathname))
  const pathnameRef = useRef(pathname)
  pathnameRef.current = pathname
  // Capture only the initial index. Changing startIndex later would make Embla
  // re-init and jump to the new page instead of animating the release.
  const [initialIndex] = useState(activeIndex)

  const [viewportRef, emblaApi] = useEmblaCarousel({
    direction: 'rtl',
    loop: false,
    align: 'start',
    containScroll: 'trimSnaps',
    startIndex: initialIndex,
    slidesToScroll: 1,
    // Embla's default 25ms tween is nearly instant; 220ms lets the release settle smoothly.
    duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 25,
    dragThreshold: 6,
    skipSnaps: false,
    watchDrag: watchPagerDrag,
  })

  // Keep the pager in sync when navigation happens outside a swipe (bottom nav, topbar search, redirects).
  useEffect(() => {
    if (!emblaApi) return
    if (emblaApi.selectedScrollSnap() !== activeIndex) emblaApi.scrollTo(activeIndex)
  }, [emblaApi, activeIndex])

  // Swiping settles in Embla first, then we update the URL.
  useEffect(() => {
    if (!emblaApi) return
    const onSelect = () => {
      const nextPath = TAB_ROUTES[emblaApi.selectedScrollSnap()]
      if (nextPath && nextPath !== pathnameRef.current) void navigate({ to: nextPath })
    }
    emblaApi.on('select', onSelect)
    return () => {
      emblaApi.off('select', onSelect)
    }
  }, [emblaApi, navigate])

  // Horizontal shelves own their gesture, but when a swipe starts at a shelf
  // edge the shelf can't move — hand that gesture off to the tab pager once.
  useEffect(() => {
    if (!emblaApi) return
    const node = emblaApi.rootNode()
    let start: { x: number; y: number; shelf: Element; scrollLeft: number } | null = null
    let suppressClick = false
    let clickTimer = 0

    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0]
      if (!touch) return
      const shelf = findHorizontalShelf(event.target)
      start = shelf ? { x: touch.clientX, y: touch.clientY, shelf, scrollLeft: shelf.scrollLeft } : null
    }
    const onTouchEnd = (event: TouchEvent) => {
      if (!start) return
      const touch = event.changedTouches[0]
      const gesture = start
      start = null
      if (!touch) return
      const dx = touch.clientX - gesture.x
      const dy = touch.clientY - gesture.y
      const shelfMoved = Math.abs(gesture.shelf.scrollLeft - gesture.scrollLeft) > 2
      if (shelfMoved || Math.abs(dx) < 50 || Math.abs(dy) > Math.abs(dx)) return
      if (dx > 0) {
        if (!emblaApi.canScrollNext()) return
        emblaApi.scrollNext()
      } else {
        if (!emblaApi.canScrollPrev()) return
        emblaApi.scrollPrev()
      }
      suppressClick = true
      window.clearTimeout(clickTimer)
      clickTimer = window.setTimeout(() => {
        suppressClick = false
      }, 90)
    }
    const onClickCapture = (event: MouseEvent) => {
      if (!suppressClick) return
      event.preventDefault()
      event.stopPropagation()
      suppressClick = false
    }
    const reset = () => {
      start = null
    }

    node.addEventListener('touchstart', onTouchStart, { passive: true })
    node.addEventListener('touchend', onTouchEnd, { passive: true })
    node.addEventListener('touchcancel', reset, { passive: true })
    node.addEventListener('click', onClickCapture, true)
    return () => {
      window.clearTimeout(clickTimer)
      node.removeEventListener('touchstart', onTouchStart)
      node.removeEventListener('touchend', onTouchEnd)
      node.removeEventListener('touchcancel', reset)
      node.removeEventListener('click', onClickCapture, true)
    }
  }, [emblaApi])

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col" dir="rtl" data-mobile-tabs-pager>
      <div ref={viewportRef} className="min-h-0 flex-1 touch-pan-y overflow-hidden select-none">
        <div className="flex h-full items-stretch [will-change:transform]">
          {TAB_ROUTES.map((route) => {
            const Page = PAGE_BY_TAB[route]
            return (
              <div
                key={route}
                className="min-w-0 flex-[0_0_100%] overflow-y-auto overflow-x-hidden overscroll-y-none px-4 pb-[calc(176px+env(safe-area-inset-bottom))] pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                data-tab-slide={route}
              >
                <Suspense fallback={<LoadingState />}>
                  <Page />
                </Suspense>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
