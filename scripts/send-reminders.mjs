#!/usr/bin/env node
<<<<<<< HEAD
// Personalized continue-listening reminders.
// For each subscribed user: respects notification_preferences, quiet hours (Africa/Cairo),
// inactivity window, and notification_log dedupe. Run with --dry-run to preview.
=======
// Personalized, behavior-aware continue-listening reminders.
// Runs hourly; for each user it derives: timezone, typical listening hour from progress history,
// adaptive inactivity threshold (occasional listeners wait longer), quiet hours, and a 72h cap.
// Run with --dry-run to preview without sending.
>>>>>>> origin/feat/dynamic-reminders
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const webpush = require('web-push')

const DRY = process.argv.includes('--dry-run')
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT = 'mailto:admin@asdaa.app' } = process.env
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
  console.error('Missing push/supabase env vars'); process.exit(1)
}
webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)
const headers = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' }
const api = async (path, init = {}) => {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { ...headers, ...(init.headers || {}) } })
  if (!res.ok) throw new Error(`Supabase ${res.status} for ${path}`)
  const text = await res.text(); return text ? JSON.parse(text) : null
}

<<<<<<< HEAD
function inQuietHours(pref) {
  if (!pref.quiet_hours) return false
  const now = new Date()
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now)
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0)
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0)
  const toMin = (value) => { const [h, m] = String(value).split(':').map(Number); return h * 60 + (m || 0) }
  const current = hour * 60 + minute
  const start = toMin(pref.quiet_start || '22:00')
  const end = toMin(pref.quiet_end || '08:00')
  return start <= end ? current >= start && current < end : current >= start || current < end
}
=======
function localParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const get = (type) => parts.find((p) => p.type === type)?.value ?? ''
  return { day: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')), minute: Number(get('minute')) }
}
function toMinutes(value) {
  const [h, m] = String(value || '').split(':').map(Number)
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0)
}
function inQuietHours(pref, now) {
  if (!pref.quiet_hours) return false
  const tz = pref.timezone || 'Africa/Cairo'
  const { hour, minute } = localParts(now, tz)
  const current = hour * 60 + minute
  const start = toMinutes(pref.quiet_start || '22:00')
  const end = toMinutes(pref.quiet_end || '08:00')
  return start <= end ? current >= start && current < end : current >= start || current < end
}
function typicalHour(rows, tz) {
  const counts = new Map()
  for (const row of rows) {
    if (Date.now() - Date.parse(row.updated_at) > 30 * 86400000) continue
    const { hour } = localParts(new Date(row.updated_at), tz)
    counts.set(hour, (counts.get(hour) || 0) + 1)
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1])
  return sorted.length ? sorted[0][0] : 19
}
>>>>>>> origin/feat/dynamic-reminders

const [subs, prefs, progress, log] = await Promise.all([
  api('push_subscriptions?select=user_id,endpoint,p256dh,auth'),
  api('notification_preferences?select=*'),
<<<<<<< HEAD
  api('progress?select=user_id,chapter_id,updated_at,completed,chapters(title,books(title,slug))&completed=eq.false&order=updated_at.desc'),
  api('notification_log?select=user_id,kind,dedupe_key'),
])
const prefsByUser = new Map(prefs.map((p) => [p.user_id, p]))
const sentKeys = new Set(log.map((l) => `${l.user_id}|${l.kind}|${l.dedupe_key}`))
const latestProgress = new Map()
for (const row of progress) if (!latestProgress.has(row.user_id)) latestProgress.set(row.user_id, row)
const subsByUser = new Map()
for (const sub of subs) subsByUser.set(sub.user_id, [...(subsByUser.get(sub.user_id) || []), sub])

let sent = 0, skipped = 0, failed = 0
for (const [userId, subList] of subsByUser) {
  const pref = prefsByUser.get(userId) || { continue_reminders: true, reminder_after_days: 3, quiet_hours: false }
  if (!pref.continue_reminders) { skipped += subList.length; continue }
  const row = latestProgress.get(userId)
  if (!row || !row.chapters?.books) { skipped += subList.length; continue }
  const inactiveDays = (Date.now() - Date.parse(row.updated_at)) / 86400000
  if (inactiveDays < Number(pref.reminder_after_days || 3)) { skipped += subList.length; continue }
  if (inQuietHours(pref)) { skipped += subList.length; continue }
  const key = `resume:${row.chapter_id}:${String(row.updated_at).slice(0, 10)}`
  if (sentKeys.has(`${userId}|reminder|${key}`)) { skipped += subList.length; continue }
=======
  api('progress?select=user_id,chapter_id,updated_at,completed,chapters(title,books(title,slug))&order=updated_at.desc'),
  api('notification_log?select=user_id,kind,dedupe_key,sent_at&order=sent_at.desc'),
])
const prefsByUser = new Map(prefs.map((p) => [p.user_id, p]))
const latestProgress = new Map()
const progressByUser = new Map()
for (const row of progress) {
  if (!progressByUser.has(row.user_id)) progressByUser.set(row.user_id, [])
  progressByUser.get(row.user_id).push(row)
  if (!row.completed && !latestProgress.has(row.user_id)) latestProgress.set(row.user_id, row)
}
const sentKeys = new Set(log.map((l) => `${l.user_id}|${l.kind}|${l.dedupe_key}`))
const lastReminderAt = new Map()
for (const entry of log) {
  if (entry.kind !== 'reminder') continue
  const current = lastReminderAt.get(entry.user_id)
  const at = Date.parse(entry.sent_at)
  if (!current || at > current) lastReminderAt.set(entry.user_id, at)
}
const subsByUser = new Map()
for (const sub of subs) subsByUser.set(sub.user_id, [...(subsByUser.get(sub.user_id) || []), sub])

const now = new Date()
let sent = 0, skipped = 0, failed = 0
const preview = []
for (const [userId, subList] of subsByUser) {
  const pref = prefsByUser.get(userId) || { continue_reminders: true, reminder_after_days: 3, quiet_hours: false, timezone: 'Africa/Cairo' }
  if (!pref.continue_reminders) { skipped += subList.length; continue }
  const row = latestProgress.get(userId)
  if (!row || !row.chapters?.books) { skipped += subList.length; continue }
  const tz = pref.timezone || 'Africa/Cairo'
  const local = localParts(now, tz)
  if (inQuietHours(pref, now)) { skipped += subList.length; continue }

  const rows = progressByUser.get(userId) || []
  const activeDays = new Set(rows.filter((item) => Date.now() - Date.parse(item.updated_at) <= 30 * 86400000).map((item) => localParts(new Date(item.updated_at), tz).day)).size
  const adaptiveWait = Math.max(1, Number(pref.reminder_after_days || 3) + (activeDays <= 3 ? 4 : activeDays <= 8 ? 2 : 0))
  const inactiveDays = (Date.now() - Date.parse(row.updated_at)) / 86400000
  if (inactiveDays < adaptiveWait) { skipped += subList.length; continue }

  const preferredHour = typicalHour(rows, tz)
  // Send near the user's usual listening hour (allow the current or previous hour so a slow tick isn't lost).
  const hourDelta = (local.hour - preferredHour + 24) % 24
  if (hourDelta > 1) { skipped += subList.length; continue }

  const lastAt = lastReminderAt.get(userId)
  if (lastAt && Date.now() - lastAt < 72 * 3600000) { skipped += subList.length; continue }
  const key = `resume:${row.chapter_id}:${String(row.updated_at).slice(0, 10)}`
  if (sentKeys.has(`${userId}|reminder|${key}`)) { skipped += subList.length; continue }

>>>>>>> origin/feat/dynamic-reminders
  const payload = {
    title: `كمّل «${row.chapters.books.title}»`,
    body: `وقفت عند «${row.chapters.title}» — تحب ترجع تكمل من مكانك؟`,
    url: `/books/${row.chapters.books.slug}`,
    tag: `reminder-${row.chapters.books.slug}`,
  }
<<<<<<< HEAD
  if (DRY) { console.log('DRY', userId, payload.title); sent += subList.length; continue }
=======
  if (DRY) { preview.push({ userId, adaptiveWait: Math.round(adaptiveWait * 10) / 10, preferredHour, activeDays, payload }); sent += subList.length; continue }
>>>>>>> origin/feat/dynamic-reminders
  for (const sub of subList) {
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload))
      sent += 1
    } catch (error) {
      failed += 1
      if (error?.statusCode === 404 || error?.statusCode === 410) {
        await api(`push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`, { method: 'DELETE' })
      }
    }
  }
<<<<<<< HEAD
  await api('notification_log?on_conflict=user_id,kind,dedupe_key', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ user_id: userId, kind: 'reminder', dedupe_key: key }) })
  sentKeys.add(`${userId}|reminder|${key}`)
}
console.log(JSON.stringify({ dryRun: DRY, sent, skipped, failed, users: subsByUser.size }))
=======
  await api('notification_log?on_conflict=user_id,kind,dedupe_key', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ user_id: userId, kind: 'reminder', dedupe_key: key, sent_at: now.toISOString() }) })
  sentKeys.add(`${userId}|reminder|${key}`)
}
console.log(JSON.stringify({ dryRun: DRY, now: now.toISOString(), sent, skipped, failed, users: subsByUser.size, preview }))
>>>>>>> origin/feat/dynamic-reminders
