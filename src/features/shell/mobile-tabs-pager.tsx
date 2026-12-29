import { lazy, Suspense, useEffect, useRef } from 'react'
import useEmblaCarousel from 'embla-carousel-react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { LoadingState } from '@/components'

export const TAB_ROUTES = ['/', '/explore', '/library', '/signin'] as const
export type TabRoute = (typeof TAB_ROUTES)[number]

const HomePage = lazy(() => import('@/features/catalog').then((module) => ({ default: module.HomePage })))
const ExplorePage = lazy(() => import('@/features/catalog').then((module) => ({ default: module.ExplorePage })))
const LibraryPage = lazy(() => import('@/features/library').then((module) => ({ default: module.LibraryPage })))
const SignInPage = lazy(() => import('@/features/auth').then((module) => ({ default: module.SignInPage })))

function isHorizontalShelf(target: EventTarget | null) {
  let node = target instanceof Element ? target : null
  while (node && node !== document.body) {
    const style = getComputedStyle(node)
    if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && node.scrollWidth > node.clientWidth + 8) return true
    node = node.parentElement
  }
  return false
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

/** Four real tab screens inside Embla on mobile; desktop keeps the normal router outlet. */
export function MobileTabsPager() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const navigate = useNavigate()
  const activeIndex = Math.max(0, tabIndexFor(pathname))
  const pathnameRef = useRef(pathname)
  pathnameRef.current = pathname

  const [viewportRef, emblaApi] = useEmblaCarousel({
    direction: 'rtl',
    loop: false,
    align: 'start',
    startIndex: activeIndex,
    slidesToScroll: 1,
    watchDrag: (_api, event) => {
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest('input, textarea, select, [contenteditable="true"], [role="slider"], [data-swipe-ignore]')) return false
      if (isHorizontalShelf(target)) return false
      return true
    },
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
      if (nextPath && nextPath !== pathnameRef.current) void navigate({ to: nextPath, replace: true })
    }
    emblaApi.on('select', onSelect)
    return () => {
      emblaApi.off('select', onSelect)
    }
  }, [emblaApi, navigate])

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col" dir="rtl" data-mobile-tabs-pager>
      <div ref={viewportRef} className="min-h-0 flex-1 overflow-hidden">
        <div className="flex h-full items-stretch">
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
