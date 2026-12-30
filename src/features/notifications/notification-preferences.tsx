<<<<<<< HEAD
=======
import { useEffect } from 'react'
>>>>>>> origin/feat/dynamic-reminders
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth'
import { fetchNotificationPreferences, saveNotificationPreferences, type NotificationPreferences as Prefs } from '@/services/api/notification-preferences'
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/components/ui/toast'

export function NotificationPreferences() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const prefsQuery = useQuery({
    queryKey: ['notification-preferences', user?.id],
    queryFn: () => fetchNotificationPreferences(user!.id),
    enabled: Boolean(user),
  })
<<<<<<< HEAD
=======
  useEffect(() => {
    if (!user || !prefsQuery.data) return
    const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo'
    if (prefsQuery.data.timezone !== browserTz) {
      void saveNotificationPreferences(user.id, { timezone: browserTz }).then(() => queryClient.invalidateQueries({ queryKey: ['notification-preferences', user.id] })).catch(() => undefined)
    }
  }, [user, prefsQuery.data, queryClient])

>>>>>>> origin/feat/dynamic-reminders
  if (!user || prefsQuery.isLoading || !prefsQuery.data) return null
  const prefs = prefsQuery.data

  async function update(patch: Partial<Omit<Prefs, 'user_id'>>) {
    try {
      await saveNotificationPreferences(user!.id, patch)
      await queryClient.invalidateQueries({ queryKey: ['notification-preferences', user!.id] })
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.')
    }
  }

  const row = (label: string, note: string, checked: boolean, onChange: (value: boolean) => void) => (
    <label className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border bg-card px-3 py-2.5">
      <span className="min-w-0">
        <span className="block text-xs font-semibold">{label}</span>
        <span className="mt-0.5 block text-[11px] text-muted-foreground">{note}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </label>
  )

  return (
    <div className="flex flex-col gap-2">
      {row('إصدارات جديدة', 'إشعار لما ينزل كتاب/فصل جديد يخصك.', prefs.new_releases, (value) => void update({ new_releases: value }))}
      {row('تذكير «كمّل كتابك»', 'تذكير هادي لو بطلت تسمع كتاب لسه مخلصتوش.', prefs.continue_reminders, (value) => void update({ continue_reminders: value }))}
      {prefs.continue_reminders && (
        <label className="flex min-h-11 items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border bg-card px-3 py-2.5 text-xs">
          <span>بعد كام يوم سكون؟</span>
          <select
            value={prefs.reminder_after_days}
            onChange={(event) => void update({ reminder_after_days: Number(event.target.value) })}
            aria-label="مدة التذكير"
            className="h-10 rounded-full border border-border bg-background px-3 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {[1, 3, 7, 14].map((days) => <option key={days} value={days}>{days} يوم</option>)}
          </select>
        </label>
      )}
      {row('ساعات الهدوء', 'وقف الإشعارات التلقائية في وقت محدد.', prefs.quiet_hours, (value) => void update({ quiet_hours: value }))}
      {prefs.quiet_hours && (
        <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-border bg-card px-3 py-2.5 text-xs">
          <label className="flex flex-1 items-center gap-2">
            من
            <input type="time" value={prefs.quiet_start.slice(0, 5)} onChange={(event) => void update({ quiet_start: event.target.value })} className="h-10 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-border bg-background px-2 text-xs" />
          </label>
          <label className="flex flex-1 items-center gap-2">
            لـ
            <input type="time" value={prefs.quiet_end.slice(0, 5)} onChange={(event) => void update({ quiet_end: event.target.value })} className="h-10 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-border bg-background px-2 text-xs" />
          </label>
        </div>
      )}
    </div>
  )
}
