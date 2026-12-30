import { supabase } from '@/services/api/client'

export type NotificationPreferences = {
  user_id: string
  new_releases: boolean
  continue_reminders: boolean
  reminder_after_days: number
  quiet_hours: boolean
  quiet_start: string
  quiet_end: string
<<<<<<< HEAD
=======
  timezone: string
>>>>>>> origin/feat/dynamic-reminders
}

export const DEFAULT_NOTIFICATION_PREFERENCES = {
  new_releases: true,
  continue_reminders: true,
  reminder_after_days: 3,
  quiet_hours: false,
  quiet_start: '22:00',
  quiet_end: '08:00',
<<<<<<< HEAD
=======
  timezone: 'Africa/Cairo',
>>>>>>> origin/feat/dynamic-reminders
}

export async function fetchNotificationPreferences(userId: string): Promise<NotificationPreferences> {
  const { data, error } = await supabase
    .from('notification_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return (data ?? { user_id: userId, ...DEFAULT_NOTIFICATION_PREFERENCES }) as NotificationPreferences
}

export async function saveNotificationPreferences(
  userId: string,
  patch: Partial<Omit<NotificationPreferences, 'user_id'>>,
): Promise<NotificationPreferences> {
  const current = await fetchNotificationPreferences(userId)
  const next = { ...current, ...patch, user_id: userId, updated_at: new Date().toISOString() }
  const { data, error } = await supabase
    .from('notification_preferences')
    .upsert(next, { onConflict: 'user_id' })
    .select('*')
    .single()
  if (error) throw error
  return data as NotificationPreferences
}
