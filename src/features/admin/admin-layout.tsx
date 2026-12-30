import { useEffect, useState } from 'react'
import { Link, Outlet } from '@tanstack/react-router'
import {
  Disc3,
  LayoutDashboard,
  LibraryBig,
  ListOrdered,
  LogIn,
  LogOut,
  ShieldAlert,
  Tags,
  Users,
} from 'lucide-react'
import { useAuth } from '@/features/auth'
import { Button } from '@/components/ui/button'

type AdminTab = {
  to: '/admin' | '/admin/books' | '/admin/albums' | '/admin/series' | '/admin/taxonomy' | '/admin/users'
  label: string
  icon: typeof LayoutDashboard
  exact?: boolean
}

const tabs: AdminTab[] = [
  { to: '/admin', label: 'نظرة عامة', icon: LayoutDashboard, exact: true },
  { to: '/admin/books', label: 'الكتب', icon: LibraryBig },
  { to: '/admin/albums', label: 'الألبومات', icon: Disc3 },
  { to: '/admin/series', label: 'السلاسل', icon: ListOrdered },
  { to: '/admin/taxonomy', label: 'التصنيفات', icon: Tags },
  { to: '/admin/users', label: 'المستخدمون', icon: Users },
]

function GateCard({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="flex justify-center py-7 max-[560px]:py-3">
      <div className="flex w-full max-w-[480px] flex-col items-start gap-1.5 rounded-[var(--radius-lg)] border border-border bg-card p-[26px] shadow-[var(--shadow-soft)] max-[560px]:p-5">
        <span
          className="mb-1.5 inline-grid size-11 place-items-center rounded-full bg-accent/15 text-accent-text"
          aria-hidden="true"
        >
          <ShieldAlert size={22} />
        </span>
        <p className="m-0 text-xs font-semibold text-accent-text">أصداء · الإدارة</p>
        <h1 className="m-0 font-display text-[clamp(22px,4vw,28px)] font-bold leading-[1.3]">
          {title}
        </h1>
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
    return <div className="py-12 text-muted-foreground">جارٍ التحميل…</div>
  }

  if (!user) {
    return (
      <GateCard title="محتاج تسجّل الدخول">
        <p className="m-0 text-[13px] text-muted-foreground">
          لوحة التحكم متاحة بس لحسابات الإدارة. سجّل دخولك بحساب مشرف عشان تكمّل.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button asChild size="sm">
            <a href="/signin?next=/admin">
              <LogIn size={16} aria-hidden="true" />
              تسجيل الدخول
            </a>
          </Button>
          <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
            <Link to="/">رجوع للرئيسية</Link>
          </Button>
        </div>
      </GateCard>
    )
  }

  if (!profile && !waited) {
    return (
      <div className="py-12 text-muted-foreground">جارٍ التحقق من الصلاحيات…</div>
    )
  }

  if (profile?.role !== 'admin') {
    return (
      <GateCard
        title={profile ? 'لوحة التحكم مش متاحة لحسابك' : 'تعذر التحقق من صلاحياتك'}
      >
        <p className="m-0 text-[13px] text-muted-foreground">
          {profile
            ? 'الحساب ده مش حساب إدارة. لو المفروض تكون مشرف، اطلب من مسؤول الإدارة يغيّر صلاحيتك.'
            : 'معرفناش نجيب بيانات حسابك. جرّب إعادة المحاولة أو سجّل الخروج وجرّب تاني.'}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!profile && (
            <Button
              type="button"
              size="sm"
              disabled={refreshing}
              onClick={() => {
                setRefreshing(true)
                void refreshProfile().finally(() => setRefreshing(false))
              }}
            >
              {refreshing ? 'جارٍ التحقق…' : 'إعادة المحاولة'}
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="border border-border"
            onClick={() => void signOut()}
          >
            <LogOut size={15} aria-hidden="true" />
            تسجيل الخروج
          </Button>
          <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
            <Link to="/">رجوع للرئيسية</Link>
          </Button>
        </div>
      </GateCard>
    )
  }

  return (
    <section className="analytics-block flex min-w-0 flex-col gap-3.5 text-[13px]">
      <header className="flex flex-wrap items-end justify-between gap-3 max-[760px]:flex-col max-[760px]:items-start max-[760px]:gap-1.5">
        <div>
          <p className="m-0 mb-1 text-xs font-semibold text-accent-text">
            أصداء · الإدارة
          </p>
          <h1 className="m-0 font-display text-[clamp(24px,2.8vw,30px)] font-bold leading-[1.3]">
            لوحة التحكم
          </h1>
        </div>
        <p className="m-0 text-xs text-muted-foreground">
          مسجّل كمشرف:{' '}
          <strong className="font-semibold text-foreground">
            {profile.name || user.email}
          </strong>
        </p>
      </header>

      <nav
        className="flex items-center gap-1 overflow-x-auto border-b border-border pb-1.5"
        aria-label="أقسام لوحة التحكم"
      >
        {tabs.map(({ to, label, icon: Icon, exact }) => (
          <Link
            key={to}
            to={to}
            className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12.5px] font-semibold transition-colors"
            inactiveProps={{
              className:
                'text-muted-foreground hover:bg-surface-raised hover:text-foreground',
            }}
            activeProps={{ className: 'bg-accent/15 text-accent-text' }}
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
