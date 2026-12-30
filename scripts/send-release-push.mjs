#!/usr/bin/env node
// Targeted "new release" push: only users who favorited the book or have progress in it.
// Respects notification_preferences.new_releases, quiet hours (user timezone) and notification_log dedupe.
// Usage: node scripts/send-release-push.mjs --book <slug> [--title "..."] [--body "..."] [--key v1] [--dry-run]
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const webpush = require('web-push')

const argv = process.argv.slice(2)
const DRY = argv.includes('--dry-run')
const arg = (name, fallback = '') => { const i = argv.indexOf(`--${name}`); return i >= 0 ? (argv[i + 1] ?? '') : fallback }
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT = 'mailto:admin@asdaa.app' } = process.env
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) { console.error('Missing env vars'); process.exit(1) }
const bookSlug = arg('book'); if (!bookSlug) { console.error('Missing --book <slug>'); process.exit(1) }
webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)
const headers = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' }
const api = async (path, init = {}) => {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { ...headers, ...(init.headers || {}) } })
  if (!res.ok) throw new Error(`Supabase ${res.status} for ${path}`)
  const text = await res.text(); return text ? JSON.parse(text) : null
}
function localParts(date, tz) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  return { hour: Number(parts.find((p) => p.type === 'hour')?.value ?? 0), minute: Number(parts.find((p) => p.type === 'minute')?.value ?? 0) }
}
function inQuietHours(pref, now) {
  if (!pref.quiet_hours) return false
  const { hour, minute } = localParts(now, pref.timezone || 'Africa/Cairo')
  const cur = hour * 60 + minute
  const toMin = (v) => { const [h, m] = String(v || '').split(':').map(Number); return (h || 0) * 60 + (m || 0) }
  const start = toMin(pref.quiet_start || '22:00'); const end = toMin(pref.quiet_end || '08:00')
  return start <= end ? cur >= start && cur < end : cur >= start || cur < end
}
const books = await api(`books?slug=eq.${encodeURIComponent(bookSlug)}&select=id,slug,title`)
const book = books[0]; if (!book) { console.error('Book not found'); process.exit(1) }
const [favs, progress, prefs, subs, log] = await Promise.all([
  api(`favorites?book_id=eq.${book.id}&select=user_id`),
  api('progress?select=user_id,chapters(book_id)'),
  api('notification_preferences?select=*'),
  api('push_subscriptions?select=user_id,endpoint,p256dh,auth'),
  api('notification_log?select=user_id,kind,dedupe_key'),
])
const targetIds = new Set(favs.map((r) => r.user_id))
for (const row of progress) if (row.chapters?.book_id === book.id && row.user_id) targetIds.add(row.user_id)
const prefByUser = new Map(prefs.map((p) => [p.user_id, p]))
const logKeys = new Set(log.map((l) => `${l.user_id}|${l.kind}|${l.dedupe_key}`))
const subsByUser = new Map()
for (const sub of subs) if (targetIds.has(sub.user_id)) subsByUser.set(sub.user_id, [...(subsByUser.get(sub.user_id) || []), sub])
const now = new Date()
const dedupeKey = `${book.slug}:${arg('key', now.toISOString().slice(0, 10))}`
const payload = { title: arg('title', `جديد: «${book.title}»`), body: arg('body', `فيه جديد في «${book.title}» على أصداء.`), url: `/books/${book.slug}`, tag: `release-${book.slug}` }
let sent = 0, skipped = 0, failed = 0
for (const [userId, list] of subsByUser) {
  const pref = prefByUser.get(userId) || { new_releases: true, quiet_hours: false, timezone: 'Africa/Cairo' }
  if (pref.new_releases === false || inQuietHours(pref, now) || logKeys.has(`${userId}|release|${dedupeKey}`)) { skipped += list.length; continue }
  if (DRY) { sent += list.length; continue }
  for (const sub of list) {
    try { await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload)); sent += 1 }
    catch (error) { failed += 1; if (error?.statusCode === 404 || error?.statusCode === 410) await api(`push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`, { method: 'DELETE' }) }
  }
  await api('notification_log?on_conflict=user_id,kind,dedupe_key', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ user_id: userId, kind: 'release', dedupe_key: dedupeKey, sent_at: now.toISOString() }) })
}
console.log(JSON.stringify({ dryRun: DRY, book: book.slug, targets: targetIds.size, sent, skipped, failed }))
