import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Activity, BookOpen, Bookmark, Clock, Heart, RefreshCw, Search, Users } from 'lucide-react'
import { fetchAdminActivityRows, fetchAdminUsers, type AdminBookmarkRow, type AdminFavoriteRow, type AdminPlayRow, type AdminProgressRow, type AdminPushRow, type AdminUserRow } from '@/features/admin/admin-users-api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { LoadingState, ErrorState } from '@/components'
import { countLabel, formatDuration } from '@/utils/format'
import { cn } from '@/utils/cn'

const ACTIVE_WINDOW_MS = 5 * 60 * 1000

export type UserActivitySummary = {
  user: AdminUserRow
  progress: AdminProgressRow[]
  favorites: AdminFavoriteRow[]
  bookmarks: AdminBookmarkRow[]
  plays: AdminPlayRow[]
  pushes: AdminPushRow[]
  favoriteCount: number
  bookmarkCount: number
  playCount: number
  lastPlayAt: string | null
  lastProgressAt: string | null
  lastActiveAt: string | null
  activeNow: boolean
  current: AdminProgressRow | null
}

export function makeActivitySummary(user: AdminUserRow, rows: Awaited<ReturnType<typeof fetchAdminActivityRows>>): UserActivitySummary {
  const progress = rows.progress.filter((row) => row.user_id === user.id)
  const favorites = rows.favorites.filter((row) => row.user_id === user.id)
  const bookmarks = rows.bookmarks.filter((row) => row.user_id === user.id)
  const pushes = rows.pushes.filter((row) => row.user_id === user.id)
  const plays = rows.plays.filter((row) => row.user_id === user.id)
  const lastProgressAt = progress[0]?.updated_at ?? null
  const lastPlayAt = plays[0]?.started_at ?? null
  const lastActiveAt = [lastProgressAt, lastPlayAt].filter((value): value is string => Boolean(value)).sort().at(-1) ?? user.last_sign_in_at
  const latest = lastProgressAt ? new Date(lastProgressAt).getTime() : 0
  return {
    user,
    progress,
    favorites,
    bookmarks,
    plays,
    pushes,
    favoriteCount: favorites.length,
    bookmarkCount: bookmarks.length,
    playCount: plays.length,
    lastPlayAt,
    lastProgressAt,
    lastActiveAt,
    activeNow: latest > 0 && Date.now() - latest <= ACTIVE_WINDOW_MS,
    current: progress.find((row) => !row.completed) ?? progress[0] ?? null,
  }
}

function formatWhen(value: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function AdminUsersPage() {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'active'>('all')
  const usersQuery = useQuery({ queryKey: ['admin', 'users'], queryFn: fetchAdminUsers, refetchInterval: 15_000 })
  const activityQuery = useQuery({ queryKey: ['admin', 'activity'], queryFn: fetchAdminActivityRows, refetchInterval: 15_000 })

  const rows = useMemo(() => {
    const users = usersQuery.data ?? []
    const activity = activityQuery.data
    if (!activity) return []
    return users.map((user) => makeActivitySummary(user, activity)).sort((a, b) => {
      const at = a.lastActiveAt ? Date.parse(a.lastActiveAt) : 0
      const bt = b.lastActiveAt ? Date.parse(b.lastActiveAt) : 0
      return bt - at
    })
  }, [usersQuery.data, activityQuery.data])

  const visible = rows.filter((row) => {
    if (filter === 'active' && !row.activeNow) return false
    const term = query.trim().toLowerCase()
    if (!term) return true
    return `${row.user.name ?? ''} ${row.user.email ?? ''}`.toLowerCase().includes(term)
  })
  const activeCount = rows.filter((row) => row.activeNow).length

  if (usersQuery.isLoading || activityQuery.isLoading) return <LoadingState />
  if (usersQuery.isError || activityQuery.isError) {
    return <ErrorState message="تعذر تحميل المستخدمين" onRetry={() => { void usersQuery.refetch(); void activityQuery.refetch() }} />
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="m-0 flex items-center gap-2 font-display text-[clamp(20px,2.2vw,24px)] font-bold leading-[1.3]">
            <Users size={21} aria-hidden="true" /> المستخدمون
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {countLabel(rows.length, { one: 'حساب واحد', two: 'حسابان', few: '{n} حسابات', many: '{n} حسابًا' })} · يتحدّث تلقائيًا كل 15 ثانية
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" className="h-10 gap-1.5 text-xs" onClick={() => { void usersQuery.refetch(); void activityQuery.refetch() }}>
          <RefreshCw size={15} /> تحديث
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-[var(--radius-md)] border border-border bg-card px-3 py-3 text-center">
          <strong className="block font-display text-xl tabular-nums">{rows.length}</strong>
          <span className="text-[10px] text-muted-foreground">إجمالي الحسابات</span>
        </div>
        <div className="rounded-[var(--radius-md)] border border-border bg-card px-3 py-3 text-center">
          <strong className="block font-display text-xl tabular-nums text-emerald-400">{activeCount}</strong>
          <span className="text-[10px] text-muted-foreground">بيسمعوا دلوقتي</span>
        </div>
        <div className="rounded-[var(--radius-md)] border border-border bg-card px-3 py-3 text-center">
          <strong className="block font-display text-xl tabular-nums">{rows.reduce((sum, row) => sum + row.playCount, 0)}</strong>
          <span className="text-[10px] text-muted-foreground">إجمالي التشغيل</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-h-11 min-w-[200px] flex-1 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-muted-foreground">
          <Search size={17} aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث بالاسم أو الإيميل…"
            aria-label="بحث في المستخدمين"
            className="h-10 min-w-0 border-0 bg-transparent px-0 py-0 focus-visible:ring-0"
          />
        </div>
        <div className="flex gap-1.5" role="group" aria-label="فلترة المستخدمين">
          <button type="button" onClick={() => setFilter('all')} className={cn('min-h-10 rounded-full border px-3 text-[11px]', filter === 'all' ? 'border-accent/50 bg-accent/15 text-accent-text' : 'border-border bg-card text-muted-foreground')}>الكل</button>
          <button type="button" onClick={() => setFilter('active')} className={cn('min-h-10 rounded-full border px-3 text-[11px]', filter === 'active' ? 'border-accent/50 bg-accent/15 text-accent-text' : 'border-border bg-card text-muted-foreground')}>بيسمعوا دلوقتي</button>
        </div>
      </div>

      {visible.length ? (
        <div className="flex flex-col gap-2.5">
          {visible.map((summary) => {
            const { user, current, activeNow } = summary
            const chapter = current?.chapters
            const book = chapter?.books
            const percent = current && chapter?.duration_sec ? Math.min(100, Math.round((Number(current.position_sec) / chapter.duration_sec) * 100)) : 0
            return (
              <Link
                key={user.id}
                to="/admin/users/$userId"
                params={{ userId: user.id }}
                className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-border bg-card p-3.5 transition-colors hover:border-accent/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <strong className="truncate text-sm">{user.name || 'بدون اسم'}</strong>
                      {user.role === 'admin' && <Badge variant="secondary" className="text-[10px]">إدارة</Badge>}
                      {activeNow && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                          <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" /> بيسمع دلوقتي
                        </span>
                      )}
                    </div>
                    <span className="block truncate text-[11px] text-muted-foreground" dir="ltr">{user.email || '—'}</span>
                  </div>
                  <div className="shrink-0 text-end text-[10px] text-muted-foreground">
                    <span className="flex items-center gap-1"><Clock size={12} /> آخر نشاط: {formatWhen(summary.lastActiveAt)}</span>
                    <span className="mt-0.5 block">آخر دخول: {formatWhen(user.last_sign_in_at)}</span>
                  </div>
                </div>

                {current && book && chapter && (
                  <div className="rounded-[var(--radius-sm)] bg-surface-raised px-3 py-2.5">
                    <p className="m-0 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <BookOpen size={13} aria-hidden="true" />
                      {current.completed ? 'آخر فصل خلّصه' : activeNow ? 'بيسمع دلوقتي' : 'آخر موضع محفوظ'}
                    </p>
                    <p className="m-0 mt-1 truncate text-xs font-semibold">{book.title}</p>
                    <p className="m-0 mt-0.5 truncate text-[11px] text-muted-foreground">{chapter.title}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-foreground/15">
                        <span className="block h-full rounded-[inherit] bg-primary" style={{ width: `${percent}%` }} />
                      </div>
                      <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground" dir="ltr">{formatDuration(current.position_sec)} / {formatDuration(chapter.duration_sec)}</span>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Activity size={13} /> {summary.playCount} تشغيل</span>
                  <span className="inline-flex items-center gap-1"><BookOpen size={13} /> {summary.progress.length} تقدّم</span>
                  <span className="inline-flex items-center gap-1"><Heart size={13} /> {summary.favoriteCount} مفضلة</span>
                  <span className="inline-flex items-center gap-1"><Bookmark size={13} /> {summary.bookmarkCount} علامة</span>
                  <span>سجّل: {formatWhen(user.created_at)}</span>
                </div>
              </Link>
            )
          })}
        </div>
      ) : <p className="text-sm text-muted-foreground">مفيش مستخدمين مطابقين للفلاتر.</p>}
    </div>
  )
}
