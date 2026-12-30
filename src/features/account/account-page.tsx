import { useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Headphones, LogOut, Mail, UserRound } from 'lucide-react'
import { fetchProgress } from '@/services/api'
import { useAuth } from '@/features/auth'
import { NotificationPreferences, PushToggle } from '@/features/notifications'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

export function AccountPage() {
  const { user, profile, signOut } = useAuth()
  const progressQuery = useQuery({
    queryKey: ['progress', user?.id],
    queryFn: () => fetchProgress(user!.id),
    enabled: Boolean(user),
  })

  const stats = useMemo(() => {
    const rows = progressQuery.data ?? []
    const books = new Set<string>()
    let completedChapters = 0
    let seconds = 0
    for (const row of rows) {
      const slug = row.chapters?.books?.slug
      if (slug) books.add(slug)
      if (row.completed) completedChapters += 1
      seconds += row.completed ? Number(row.chapters?.duration_sec ?? 0) : Math.min(Number(row.position_sec ?? 0), Number(row.chapters?.duration_sec ?? 0))
    }
    return { books: books.size, completedChapters, minutes: Math.round(seconds / 60) }
  }, [progressQuery.data])

  if (!user) {
    return (
      <section className="mx-auto my-8 flex max-w-[460px] flex-col items-start gap-2 rounded-[var(--radius-lg)] border border-border bg-card p-7">
        <span className="grid size-12 place-items-center rounded-full bg-surface text-accent-text" aria-hidden="true">
          <UserRound size={22} />
        </span>
        <p className="m-0 text-xs font-semibold text-muted-foreground">حسابي</p>
        <h1 className="m-0 font-display text-[28px] font-bold leading-[1.35]">سجّل دخولك</h1>
        <p className="m-0 text-sm text-muted-foreground">عشان تشوف إحصائياتك وتظبط الإشعارات.</p>
        <Button asChild className="mt-2 h-11">
          <Link to="/signin">تسجيل الدخول</Link>
        </Button>
      </section>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
      <div>
        <p className="mb-1.5 text-[11px] font-semibold text-accent-text">حسابي</p>
        <h1 className="m-0 font-display text-[clamp(24px,2.6vw,34px)] leading-tight">الإعدادات</h1>
      </div>

      <Card className="flex items-center gap-3 p-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground" aria-hidden="true">
          {(profile?.name || user.email || 'أ').trim().charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <strong className="block truncate text-sm">{profile?.name || 'مستخدم أصداء'}</strong>
          <span className="flex items-center gap-1 text-[11px] text-muted-foreground" dir="ltr">
            <Mail size={13} aria-hidden="true" /> {user.email}
          </span>
        </div>
        <Button type="button" variant="outline" size="sm" className="h-10 shrink-0 gap-1.5 text-xs" onClick={() => void signOut()}>
          <LogOut size={15} /> خروج
        </Button>
      </Card>

      <section className="flex flex-col gap-2" aria-label="إحصائيات الاستماع">
        <h2 className="m-0 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <Headphones size={15} aria-hidden="true" /> إحصائيات الاستماع
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: 'كتب بدأتها', value: stats.books },
            { label: 'فصول خلصتها', value: stats.completedChapters },
            { label: 'دقائق مسموعة', value: stats.minutes },
          ].map((item) => (
            <div key={item.label} className="rounded-[var(--radius-md)] border border-border bg-card px-2 py-3 text-center">
              <strong className="block font-display text-xl tabular-nums">{item.value}</strong>
              <span className="text-[10px] text-muted-foreground">{item.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2" aria-label="الإشعارات">
        <h2 className="m-0 text-xs font-semibold text-muted-foreground">الإشعارات</h2>
        <PushToggle />
        <NotificationPreferences />
      </section>

      <div className="flex flex-wrap gap-2">
        <Button asChild variant="secondary" className="h-11 text-xs">
          <Link to="/library">افتح مكتبتي</Link>
        </Button>
      </div>
    </div>
  )
}
