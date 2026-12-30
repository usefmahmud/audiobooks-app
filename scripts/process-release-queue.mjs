#!/usr/bin/env node
// Processes pending admin-published release notifications from release_notification_queue.
import { execFileSync } from 'node:child_process'
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) { console.error('Missing Supabase env'); process.exit(1) }
const headers = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' }
const api = async (path, init = {}) => {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { ...headers, ...(init.headers || {}) } })
  if (!res.ok) throw new Error(`Supabase ${res.status}`)
  const text = await res.text(); return text ? JSON.parse(text) : null
}
const pending = await api('release_notification_queue?status=eq.pending&select=id,book_id,dedupe_key,books(slug,title)&order=created_at.asc')
let sent = 0, failed = 0
for (const row of pending) {
  const slug = row.books?.slug
  let status = 'sent', error = null
  try {
    if (!slug) throw new Error('Book slug missing')
    execFileSync(process.execPath, ['scripts/send-release-push.mjs', '--book', slug, '--key', row.dedupe_key, '--title', `جديد: «${row.books.title}»`], { cwd: process.cwd(), env: process.env, stdio: 'pipe' })
    sent += 1
  } catch (err) {
    status = 'failed'; failed += 1; error = String(err?.stderr || err?.message || err).slice(0, 500)
  }
  await api(`release_notification_queue?id=eq.${row.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status, error, processed_at: new Date().toISOString() }) })
}
console.log(JSON.stringify({ pending: pending.length, sent, failed }))
