import { useMemo } from 'react'
import { Link, useParams } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Activity, BookOpen, Bookmark, Clock, Heart, Smartphone } from 'lucide-react'
import { fetchAdminActivityRows, fetchAdminUsers } from '@/features/admin/admin-users-api'
import { makeActivitySummary } from '@/features/admin/admin-users-page'
import { LoadingState, ErrorState } from '@/components'
import { formatDuration } from '@/utils/format'

function formatWhen(value: string | null | undefined) {
  if (!value) return '—'
  return new Date(value).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function AdminUserDetailPage() {
  const { userId } = useParams({ strict: false }) as { userId: string }
  const usersQuery = useQuery({ queryKey: ['admin', 'users'], queryFn: fetchAdminUsers, refetchInterval: 15_000 })
  const activityQuery = useQuery({ queryKey: ['admin', 'activity'], queryFn: fetchAdminActivityRows, refetchInterval: 15_000 })
  const summary = useMemo(() => {
    const user = usersQuery.data?.find((row) => row.id === userId)
    if (!user || !activityQuery.data) return null
    return makeActivitySummary(user, activityQuery.data)
  }, [usersQuery.data, activityQuery.data, userId])

  if (usersQuery.isLoading || activityQuery.isLoading) return <LoadingState />
  if (usersQuery.isError || activityQuery.isError) return <ErrorState message="تعذر تحميل نشاط المستخدم" onRetry={() => { void usersQuery.refetch(); void activityQuery.refetch() }} />
  if (!summary) return <ErrorState message="المستخدم غير موجود" onRetry={() => { void usersQuery.refetch() }} />

  const { user, progress, favorites, bookmarks, plays, pushes, activeNow } = summary

  return (
    <div className="flex flex-col gap-4">
      <Link to="/admin/users" className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground">
        <ArrowRight size={17} /> كل المستخدمين
      </Link>

      <section className="flex flex-wrap items-start justify-between gap-3 rounded-[var(--radius-md)] border border-border bg-card p-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="m-0 truncate font-display text-xl font-bold">{user.name || 'بدون اسم'}</h2>
            {activeNow && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" /> بيسمع دلوقتي
              </span>
            )}
          </div>
          <p className="m-0 mt-1 text-xs text-muted-foreground" dir="ltr">{user.email || '—'}</p>
          <p className="m-0 mt-1.5 text-[11px] text-muted-foreground">
            {user.role === 'admin' ? 'حساب إدارة' : 'مستمع'} · سجّل {formatWhen(user.created_at)} · آخر دخول {formatWhen(user.last_sign_in_at)} · آخر نشاط {formatWhen(summary.lastActiveAt)}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-raised px-3 py-1.5 text-[11px] text-muted-foreground">
          <Smartphone size={14} /> {pushes.length} جهاز إشعارات
        </span>
      </section>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { icon: Activity, label: 'تشغيل', value: plays.length },
          { icon: BookOpen, label: 'تقدّم محفوظ', value: progress.length },
          { icon: Heart, label: 'مفضلة', value: favorites.length },
          { icon: Bookmark, label: 'علامات', value: bookmarks.length },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="rounded-[var(--radius-md)] border border-border bg-card px-3 py-3 text-center">
            <strong className="block font-display text-xl tabular-nums">{value}</strong>
            <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-muted-foreground"><Icon size={12} /> {label}</span>
          </div>
        ))}
      </div>

      <section className="flex flex-col gap-2">
        <h3 className="m-0 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><BookOpen size={15} /> التقدّم المحفوظ</h3>
        {progress.length ? (
          <div className="flex flex-col gap-2">
            {progress.map((row) => {
              const chapter = row.chapters
              const book = chapter?.books
              const percent = chapter?.duration_sec ? Math.min(100, Math.round((Number(row.position_sec) / chapter.duration_sec) * 100)) : 0
              return (
                <div key={row.chapter_id} className="rounded-[var(--radius-md)] border border-border bg-card p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link to="/books/$slug" params={{ slug: book?.slug ?? '' }} className="block truncate text-[13px] font-semibold">{book?.title ?? '—'}</Link>
                      <p className="m-0 mt-0.5 truncate text-[11px] text-muted-foreground">{chapter?.title ?? '—'}</p>
                    </div>
                    <span className="shrink-0 text-[10px] text-muted-foreground">{row.completed ? 'خلصه' : 'لسه'}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-foreground/15"><span className="block h-full rounded-[inherit] bg-primary" style={{ width: `${percent}%` }} /></div>
                    <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground" dir="ltr">{formatDuration(row.position_sec)} / {formatDuration(chapter?.duration_sec)}</span>
                  </div>
                  <p className="m-0 mt-1.5 flex items-center gap-1 text-[10px] text-muted-foreground"><Clock size={11} /> آخر تحديث {formatWhen(row.updated_at)}</p>
                </div>
              )
            })}
          </div>
        ) : <p className="text-xs text-muted-foreground">مفيش تقدّم مسجل.</p>}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="flex flex-col gap-2">
          <h3 className="m-0 text-xs font-semibold text-muted-foreground">آخر عمليات التشغيل</h3>
          {plays.length ? (
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {plays.slice(0, 20).map((play, index) => (
                <li key={`${play.chapter_id}-${play.started_at}-${index}`} className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-border bg-card px-3 py-2 text-[11px]">
                  <span className="min-w-0 truncate">{play.chapters?.books?.title ?? '—'} — {play.chapters?.title ?? ''}</span>
                  <span className="shrink-0 text-[10px] text-muted-foreground">{formatWhen(play.started_at)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-xs text-muted-foreground">مفيش تشغيل مسجل.</p>}
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="m-0 text-xs font-semibold text-muted-foreground">المفضلة والعلامات</h3>
          {favorites.length ? (
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {favorites.map((fav) => (
                <li key={fav.book_id} className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-border bg-card px-3 py-2 text-[11px]">
                  <span className="inline-flex min-w-0 items-center gap-1.5"><Heart size={12} className="shrink-0 text-accent-text" /> <span className="truncate">{fav.books?.title ?? '—'}</span></span>
                  <span className="shrink-0 text-[10px] text-muted-foreground">{formatWhen(fav.created_at)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-xs text-muted-foreground">مفيش مفضلة.</p>}
          {bookmarks.length ? (
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {bookmarks.slice(0, 20).map((bookmark) => (
                <li key={bookmark.id} className="rounded-[var(--radius-sm)] border border-border bg-card px-3 py-2 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate">{bookmark.chapters?.books?.title ?? '—'} — {bookmark.chapters?.title ?? ''}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground" dir="ltr">{formatDuration(bookmark.position_sec)}</span>
                  </div>
                  {bookmark.note && <p className="m-0 mt-1 text-[10px] text-muted-foreground">{bookmark.note}</p>}
                </li>
              ))}
            </ul>
          ) : <p className="text-xs text-muted-foreground">مفيش علامات.</p>}
        </section>
      </div>
    </div>
  )
}
