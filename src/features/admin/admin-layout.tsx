import { useEffect, useState } from 'react'
import { Link, Outlet } from '@tanstack/react-router'
import {
  Disc3,
  LayoutDashboard,
  LibraryBig,
  LogIn,
  LogOut,
  ShieldAlert,
  Tags,
} from 'lucide-react'
import { useAuth } from '@/features/auth/auth-provider'

type AdminTab = {
  to: '/admin' | '/admin/books' | '/admin/albums' | '/admin/taxonomy'
  label: string
  icon: typeof LayoutDashboard
  exact?: boolean
}

const tabs: AdminTab[] = [
  { to: '/admin', label: 'نظرة عامة', icon: LayoutDashboard, exact: true },
  { to: '/admin/books', label: 'الكتب', icon: LibraryBig },
  { to: '/admin/albums', label: 'الألبومات', icon: Disc3 },
  { to: '/admin/taxonomy', label: 'التصنيفات', icon: Tags },
]

function GateCard({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="admin-gate">
      <div className="admin-gate-card">
        <span className="admin-gate-icon" aria-hidden="true">
          <ShieldAlert size={22} />
        </span>
        <p className="eyebrow">أصداء · الإدارة</p>
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  )
}

export function AdminLayout() {
  const { user, profile, loading, signOut, refreshProfile } = useAuth()
  const [waited, setWaited] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    if (!user || profile) {
      setWaited(false)
      return
    }
    const timer = window.setTimeout(() => setWaited(true), 1500)
    return () => window.clearTimeout(timer)
  }, [user, profile])

  if (loading) {
    return <div className="page-loading">جارٍ التحميل…</div>
  }

  if (!user) {
    return (
      <GateCard title="محتاج تسجّل الدخول">
        <p>
          لوحة التحكم متاحة بس لحسابات الإدارة. سجّل دخولك بحساب مشرف عشان تكمّل.
        </p>
        <div className="admin-gate-actions">
          <a href="/signin?next=/admin" className="admin-btn admin-btn--primary">
            <LogIn size={16} aria-hidden="true" />
            تسجيل الدخول
          </a>
          <Link to="/" className="admin-btn admin-btn--ghost">
            رجوع للرئيسية
          </Link>
        </div>
      </GateCard>
    )
  }

  if (!profile && !waited) {
    return <div className="page-loading">جارٍ التحقق من الصلاحيات…</div>
  }

  if (profile?.role !== 'admin') {
    return (
      <GateCard
        title={profile ? 'لوحة التحكم مش متاحة لحسابك' : 'تعذر التحقق من صلاحياتك'}
      >
        <p>
          {profile
            ? 'الحساب ده مش حساب إدارة. لو المفروض تكون مشرف، اطلب من مسؤول الإدارة يغيّر صلاحيتك.'
            : 'معرفناش نجيب بيانات حسابك. جرّب إعادة المحاولة أو سجّل الخروج وجرّب تاني.'}
        </p>
        <div className="admin-gate-actions">
          {!profile && (
            <button
              type="button"
              className="admin-btn admin-btn--primary"
              disabled={refreshing}
              onClick={() => {
                setRefreshing(true)
                void refreshProfile().finally(() => setRefreshing(false))
              }}
            >
              {refreshing ? 'جارٍ التحقق…' : 'إعادة المحاولة'}
            </button>
          )}
          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            onClick={() => void signOut()}
          >
            <LogOut size={15} aria-hidden="true" />
            تسجيل الخروج
          </button>
          <Link to="/" className="admin-btn admin-btn--ghost">
            رجوع للرئيسية
          </Link>
        </div>
      </GateCard>
    )
  }

  return (
    <section className="admin">
      <header className="admin-header">
        <div>
          <p className="eyebrow">أصداء · الإدارة</p>
          <h1>لوحة التحكم</h1>
        </div>
        <p className="admin-user">
          مسجّل كمشرف: <strong>{profile.name || user.email}</strong>
        </p>
      </header>

      <nav className="admin-tabs" aria-label="أقسام لوحة التحكم">
        {tabs.map(({ to, label, icon: Icon, exact }) => (
          <Link
            key={to}
            to={to}
            className="admin-tab"
            activeProps={{ 'aria-current': 'page' }}
            activeOptions={{ exact: Boolean(exact) }}
          >
            <Icon size={15} aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>

      <Outlet />
    </section>
  )
}
