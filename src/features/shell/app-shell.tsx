import { useEffect, useState, type ReactNode } from 'react'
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
} from 'lucide-react'
import { useAuth } from '@/features/auth'
import { Logo } from '@/features/shell/logo'
import { TopbarSearch } from '@/features/shell/topbar-search'
import { MiniPlayer, PlayerPanel, usePlayer } from '@/features/player'

const navItems = [
  { to: '/', label: 'الرئيسية', icon: Home },
  { to: '/explore', label: 'استكشف', icon: Compass },
  { to: '/library', label: 'مكتبتي', icon: LibraryBig },
  { to: '/admin', label: 'الإدارة', icon: Settings },
] as const

function useTheme() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('audiobooks-theme')
    return saved === 'light' ? 'light' : 'dark'
  })
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('audiobooks-theme', theme)
  }, [theme])
  return { theme, toggle: () => setTheme((v) => (v === 'dark' ? 'light' : 'dark')) }
}

export function AppShell({ children }: { children: ReactNode }) {
  const { theme, toggle } = useTheme()
  const { user, profile, signOut } = useAuth()
  const { current } = usePlayer()
  const visibleNav = navItems.filter((item) => item.to !== '/admin' || profile?.role === 'admin')
  const initial = (profile?.name || user?.email || 'أ').trim().charAt(0)
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const isAdminArea = pathname === '/admin' || pathname.startsWith('/admin/')

  return (
    <div className={`app-shell${isAdminArea ? ' app-shell--admin' : ''}${current ? ' app-shell--playing' : ''}`}>
      <aside className="sidebar" aria-label="التنقل الرئيسي">
        <Link to="/" className="sidebar-brand" aria-label="أصداء — الرئيسية">
          <Logo />
        </Link>
        <nav className="sidebar-nav">
          {visibleNav.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className="sidebar-link" activeProps={{ 'aria-current': 'page' }} aria-label={label} title={label}>
              <Icon size={20} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-foot">
          <button type="button" className="sidebar-icon-btn sidebar-action" onClick={toggle} aria-label={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'} title={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}>
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            <span>{theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}</span>
          </button>
          {user ? (
            <button type="button" className="sidebar-icon-btn sidebar-action" onClick={() => void signOut()} aria-label="تسجيل الخروج" title="تسجيل الخروج">
              <LogOut size={18} />
              <span>تسجيل الخروج</span>
            </button>
          ) : (
            <Link to="/signin" className="sidebar-icon-btn sidebar-action" aria-label="تسجيل الدخول" title="تسجيل الدخول">
              <LogIn size={18} />
              <span>تسجيل الدخول</span>
            </Link>
          )}
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <Link to="/" className="mobile-brand" aria-label="أصداء — الرئيسية">
            <Logo />
          </Link>
          <TopbarSearch />
          <div className="topbar-actions">
            {pathname !== '/explore' && (
              <Link to="/explore" className="icon-button mobile-search-link" aria-label="بحث">
                <Search size={19} />
              </Link>
            )}
            <Link to="/signin" className="avatar-button" aria-label={user ? `الحساب — ${profile?.name || user.email}` : 'الحساب'} title={profile?.name || user?.email || 'الحساب'}>
              <span>{initial}</span>
            </Link>
          </div>
        </header>

        <main className="page-content">{children}</main>

        <MiniPlayer />

        <div className="mobile-bottom-scrim" aria-hidden="true" />

        <nav className="mobile-nav" aria-label="التنقل">
          {visibleNav.slice(0, 3).map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className="mobile-nav-link" activeProps={{ 'aria-current': 'page' }}>
              <Icon size={21} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
          <Link to="/signin" className="mobile-nav-link">
            <UserRound size={21} aria-hidden="true" />
            <span>حسابي</span>
          </Link>
        </nav>
      </div>

      {current && (
        <aside className="player-column" aria-label="المشغل">
          <PlayerPanel />
        </aside>
      )}
    </div>
  )
}
