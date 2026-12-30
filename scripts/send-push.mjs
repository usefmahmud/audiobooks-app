#!/usr/bin/env node
// Send a Web Push notification to every stored subscription.
// Usage: node scripts/send-push.mjs --title "عنوان" --body "نص" [--url /books/slug]
// Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
<<<<<<< HEAD
import webpush from 'web-push'
=======
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const webpush = require('web-push')
>>>>>>> origin/dev

const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, arg, index, all) => {
  if (arg.startsWith('--')) pairs.push([arg.slice(2), all[index + 1] ?? ''])
  return pairs
}, []))
const title = args.title
const body = args.body || 'فيه جديد على أصداء.'
if (!title) { console.error('Missing --title'); process.exit(1) }

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT = 'mailto:admin@asdaa.app' } = process.env
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
  console.error('Missing push/supabase env vars'); process.exit(1)
}
webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)
const headers = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' }
const res = await fetch(`${SUPABASE_URL}/rest/v1/push_subscriptions?select=endpoint,p256dh,auth`, { headers })
if (!res.ok) { console.error('Failed to load subscriptions', res.status); process.exit(1) }
const subs = await res.json()
let sent = 0; let failed = 0
for (const sub of subs) {
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify({ title, body, url: args.url || '/', tag: args.tag || 'asdaa-update' }))
    sent += 1
  } catch (error) {
    failed += 1
    if (error?.statusCode === 404 || error?.statusCode === 410) {
      await fetch(`${SUPABASE_URL}/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`, { method: 'DELETE', headers })
    }
  }
}
console.log(JSON.stringify({ sent, failed, total: subs.length }))
