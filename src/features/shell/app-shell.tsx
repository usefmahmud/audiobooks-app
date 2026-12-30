import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  Compass,
  Home,
  LibraryBig,
  LogIn,
  LogOut,
  Moon,
  Search,
  UserRound,
  Settings,
  Sun,
  Download,
} from 'lucide-react'
import { useAuth } from '@/features/auth'
import { Logo } from '@/features/shell/logo'
import { TopbarSearch } from '@/features/shell/topbar-search'
import { TAB_ROUTES } from '@/features/shell/tab-routes'
import { useIsMobile } from '@/features/shell/use-is-mobile'
import { LazyPlayerPanel, MiniPlayer, usePlayer } from '@/features/player'
import { usePwaInstall } from '@/features/shell/use-pwa-install'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'

const PwaStatus = lazy(() => import('@/features/shell/lazy-pwa-status'))

const MobileTabsPager = lazy(() =>
  import('@/features/shell/mobile-tabs-pager').then((module) => ({ default: module.MobileTabsPager })),
)

const navItems = [
  { to: '/', label: 'الرئيسية', icon: Home },
  { to: '/explore', label: 'استكشف', icon: Compass },
  { to: '/library', label: 'مكتبتي', icon: LibraryBig },
  { to: '/admin', label: 'الإدارة', icon: Settings },
] as const

const sidebarLinkClass =
  'flex min-h-11 items-center justify-start gap-3 rounded-xl px-3 text-[13px] font-semibold text-muted-foreground transition-[background-color,color,transform] duration-200 hover:bg-surface-raised hover:text-foreground active:scale-[0.98] aria-[current=page]:bg-[color-mix(in_srgb,var(--accent)_15%,var(--surface-raised))] aria-[current=page]:text-accent-text aria-[current=page]:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--accent)_22%,transparent)]'

const sidebarActionClass =
  'h-11 w-full justify-start gap-2.5 rounded-xl px-3 text-xs font-semibold text-muted-foreground hover:bg-surface-raised hover:text-foreground [&_svg]:size-[18px]'

const mobileNavLinkClass =
  'flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-[3px] rounded-[var(--radius-md)] px-1 py-1.5 text-[11px] font-medium text-muted-foreground transition-[background-color,color,transform] duration-200 aria-[current=page]:bg-[color-mix(in_srgb,var(--accent)_13%,transparent)] aria-[current=page]:text-accent-text'

function useTheme() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('audiobooks-theme')
    return saved === 'light' ? 'light' : 'dark'
  })
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('audiobooks-theme', theme)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0F0F12' : '#FFFFFF')
  }, [theme])
  return { theme, toggle: () => setTheme((v) => (v === 'dark' ? 'light' : 'dark')) }
}

export function AppShell({ children }: { children: ReactNode }) {
  const { theme, toggle } = useTheme()
  const { user, profile, signOut } = useAuth()
  const { canInstall, promptInstall } = usePwaInstall()
  const { current } = usePlayer()
  const visibleNav = navItems.filter((item) => item.to !== '/admin' || profile?.role === 'admin')
  const initial = (profile?.name || user?.email || 'أ').trim().charAt(0)
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const isAdminArea = pathname === '/admin' || pathname.startsWith('/admin/')
  const isNowPlaying = pathname === '/now-playing'
  const isMobile = useIsMobile()
  const pagerActive = isMobile && TAB_ROUTES.includes(pathname as (typeof TAB_ROUTES)[number])
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div
      className={cn(
        'grid min-h-dvh grid-cols-1 bg-background bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,color-mix(in_srgb,var(--accent)_5%,transparent),transparent)]',
        'max-[760px]:h-dvh max-[760px]:min-h-0 max-[760px]:overflow-hidden',
        'min-[761px]:grid-cols-[204px_minmax(0,1fr)]',
        current ? 'min-[1181px]:grid-cols-[236px_minmax(0,1fr)_340px]' : 'min-[1181px]:grid-cols-[236px_minmax(0,1fr)]',
      )}
      data-admin-area={isAdminArea || undefined}
    >
      <aside
        className="sticky top-0 z-10 hidden h-dvh flex-col gap-[22px] border-e border-border bg-[linear-gradient(180deg,#18181d_0%,var(--surface)_45%,#17171b_100%)] px-3.5 py-[22px] min-[761px]:flex"
        aria-label="التنقل الرئيسي"
      >
        <Link to="/" className="flex items-center px-2.5 py-1 text-foreground" aria-label="أصداء — الرئيسية">
          <Logo />
        </Link>
        <nav className="flex w-full flex-col gap-1">
          {visibleNav.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className={sidebarLinkClass} activeProps={{ 'aria-current': 'page' }} aria-label={label} title={label}>
              <Icon size={20} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-1 border-t border-border pt-3.5">
          {canInstall && (
            <Button
              type="button"
              variant="ghost"
              className={sidebarActionClass}
              onClick={() => void promptInstall()}
              aria-label="تثبيت التطبيق"
              title="تثبيت التطبيق"
            >
              <Download size={18} aria-hidden="true" />
              <span>تثبيت التطبيق</span>
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            className={sidebarActionClass}
            onClick={toggle}
            aria-label={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
            title={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
          >
            {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
            <span>{theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}</span>
          </Button>
          {user ? (
            <Button
              type="button"
              variant="ghost"
              className={sidebarActionClass}
              onClick={() => void signOut()}
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
            >
              <LogOut size={18} aria-hidden="true" />
              <span>تسجيل الخروج</span>
            </Button>
          ) : (
            <Button asChild variant="ghost" className={sidebarActionClass}>
              <Link to="/signin" aria-label="تسجيل الدخول" title="تسجيل الدخول">
                <LogIn size={18} aria-hidden="true" />
                <span>تسجيل الدخول</span>
              </Link>
            </Button>
          )}
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col max-[760px]:h-dvh max-[760px]:min-h-0 max-[760px]:overflow-hidden">
        <header className={cn('sticky top-0 z-[15] flex min-h-[58px] shrink-0 items-center justify-between gap-4 border-b border-b-transparent bg-[color-mix(in_srgb,var(--bg)_90%,transparent)] px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-[18px] min-[761px]:min-h-16 min-[761px]:border-b-[color-mix(in_srgb,var(--border)_55%,transparent)] min-[761px]:bg-[color-mix(in_srgb,var(--bg)_86%,transparent)] min-[761px]:px-6 min-[761px]:py-2.5 min-[1181px]:px-8', isNowPlaying && 'max-[760px]:hidden')}>
          <Link to="/" className="inline-flex min-h-11 items-center min-[761px]:hidden" aria-label="أصداء — الرئيسية">
            <Logo compact />
          </Link>
          <TopbarSearch />
          <div className="ms-auto flex items-center gap-1.5">
            {canInstall && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="rounded-xl text-muted-foreground hover:bg-surface-raised hover:text-foreground"
                onClick={() => void promptInstall()}
                aria-label="تثبيت التطبيق"
                title="تثبيت التطبيق"
              >
                <Download size={19} />
              </Button>
            )}
            {pathname !== '/explore' && (
              <Button
                asChild
                variant="ghost"
                size="icon"
                className="rounded-xl text-muted-foreground hover:bg-surface-raised hover:text-foreground min-[761px]:hidden"
              >
                <Link to="/explore" aria-label="بحث">
                  <Search size={19} />
                </Link>
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-xl text-muted-foreground hover:bg-surface-raised hover:text-foreground min-[761px]:hidden"
              onClick={toggle}
              aria-label={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
              title={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
            >
              {theme === 'dark' ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}
            </Button>
            <Link
              to={user ? '/account' : '/signin'}
              className="group grid size-11 place-items-center rounded-full"
              aria-label={user ? `الحساب — ${profile?.name || user.email}` : 'الحساب'}
              title={profile?.name || user?.email || 'الحساب'}
            >
              <span className="grid size-10 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground transition-[transform,box-shadow] duration-150 group-hover:shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_16%,transparent)] group-active:scale-95">
                {initial}
              </span>
            </Link>
          </div>
        </header>

        <main
          ref={mainRef}
          className={cn(
            'mx-auto w-full min-w-0 max-w-[1320px] flex-1 px-4 pb-[calc(176px+env(safe-area-inset-bottom))] pt-2 min-[761px]:px-6 min-[761px]:pb-12 min-[761px]:pt-6 min-[1181px]:px-8 min-[1181px]:pb-14 min-[1181px]:pt-7',
            pagerActive
              ? 'max-[760px]:flex max-[760px]:h-full max-[760px]:min-h-0 max-[760px]:max-w-none max-[760px]:flex-col max-[760px]:overflow-hidden max-[760px]:p-0'
              : isNowPlaying
                ? 'max-[760px]:h-dvh max-[760px]:max-w-none max-[760px]:overflow-hidden max-[760px]:p-0'
                : 'max-[760px]:min-h-0 max-[760px]:overflow-y-auto max-[760px]:overflow-x-hidden max-[760px]:overscroll-y-none max-[760px]:[scrollbar-width:none] max-[760px]:[&::-webkit-scrollbar]:hidden',
          )}
        >
          {pagerActive ? <Suspense fallback={children}><MobileTabsPager /></Suspense> : children}
        </main>

        {pathname !== '/now-playing' && <MiniPlayer />}

        <Suspense fallback={null}>
          <PwaStatus isMobile={isMobile} hasMiniPlayer={Boolean(current) && pathname !== '/now-playing'} isNowPlaying={isNowPlaying} canInstall={canInstall} promptInstall={promptInstall} />
        </Suspense>

        {!isNowPlaying && (
          <div
            className="pointer-events-none fixed inset-x-0 bottom-0 z-[28] h-[calc(102px+env(safe-area-inset-bottom))] bg-[linear-gradient(to_top,var(--bg)_30%,color-mix(in_srgb,var(--bg)_72%,transparent)_68%,transparent)] min-[761px]:hidden"
            aria-hidden="true"
          />
        )}

        <nav
          className={cn('fixed inset-x-3.5 bottom-[calc(12px+env(safe-area-inset-bottom))] z-30 flex animate-[mini-in_360ms_cubic-bezier(0.2,0.8,0.2,1)_both] items-center justify-between gap-0.5 rounded-full border border-border bg-[color-mix(in_srgb,var(--surface)_96%,transparent)] p-1.5 shadow-[var(--shadow-soft)] backdrop-blur-[18px] min-[761px]:hidden', isNowPlaying && 'hidden')}
          aria-label="التنقل"
        >
          {visibleNav.slice(0, 3).map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className={mobileNavLinkClass} activeProps={{ 'aria-current': 'page' }}>
              <Icon size={21} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
          <Link to={user ? '/account' : '/signin'} className={mobileNavLinkClass} activeProps={{ 'aria-current': 'page' }}>
            <UserRound size={21} aria-hidden="true" />
            <span>حسابي</span>
          </Link>
        </nav>
      </div>

      {current && pathname !== '/now-playing' && (
        <aside
          className="sticky top-0 hidden h-dvh overflow-y-auto border-s border-border bg-[linear-gradient(180deg,#17171c_0%,var(--bg)_100%)] p-5 min-[1181px]:block"
          aria-label="المشغل"
        >
          <LazyPlayerPanel />
        </aside>
      )}
    </div>
  )
}
