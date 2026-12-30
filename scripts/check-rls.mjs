#!/usr/bin/env node
// Anonymous-access smoke checks for Supabase RLS. Requires SUPABASE_URL and SUPABASE_ANON_KEY.
// Skips cleanly when the env vars are absent (local/CI without secrets).
const BASE = process.env.SUPABASE_URL
const KEY = process.env.SUPABASE_ANON_KEY

if (!BASE || !KEY) {
  console.log('RLS check skipped: SUPABASE_URL / SUPABASE_ANON_KEY not set')
  process.exit(0)
}

const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }
let failed = 0
function check(name, ok, detail = '') {
  if (!ok) failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`)
}

async function get(path) {
  const res = await fetch(`${BASE}/rest/v1/${path}`, { headers })
  let body = null
  try { body = await res.json() } catch { /* non-json */ }
  return { status: res.status, body }
}

async function post(path, payload, extra = {}) {
  const res = await fetch(`${BASE}${path}`, { method: 'POST', headers: { ...headers, ...extra }, body: JSON.stringify(payload) })
  let body = null
  try { body = await res.json() } catch { /* non-json */ }
  return { status: res.status, body }
}

function blocked(result) {
  if (result.status === 401 || result.status === 403) return true
  if (result.status === 200 && Array.isArray(result.body) && result.body.length === 0) return true
  return false
}

const publicQueries = [
  ['published books', 'books?select=id&status=eq.published&limit=1'],
  ['authors', 'authors?select=id&limit=1'],
  ['narrators', 'narrators?select=id&limit=1'],
  ['genres', 'genres?select=id&limit=1'],
  ['published series', 'series?select=id&status=eq.published&limit=1'],
]
for (const [name, path] of publicQueries) {
  const r = await get(path)
  check(`anon can read ${name}`, r.status === 200 && Array.isArray(r.body) && r.body.length > 0, `status ${r.status}`)
}

const draft = await get('books?select=id&status=eq.draft&limit=1')
check('anon cannot read draft books', blocked(draft), `status ${draft.status}`)

for (const table of ['profiles', 'favorites', 'bookmarks', 'progress', 'play_events', 'notification_preferences', 'notification_log', 'push_subscriptions', 'release_notification_queue']) {
  const r = await get(`${table}?select=*&limit=1`)
  check(`anon cannot read ${table}`, blocked(r), `status ${r.status}`)
}

const writeBook = await post('/rest/v1/books', { title: 'rls-check', slug: `rls-check-${Date.now()}` })
check('anon cannot insert a book', writeBook.status >= 400, `status ${writeBook.status}`)

const writeBookmark = await post('/rest/v1/bookmarks', { user_id: crypto.randomUUID(), book_id: crypto.randomUUID() })
check('anon cannot insert a bookmark', writeBookmark.status >= 400, `status ${writeBookmark.status}`)

const writeProgress = await post('/rest/v1/progress', { user_id: crypto.randomUUID(), book_id: crypto.randomUUID(), chapter_number: 1, position_seconds: 1 })
check('anon cannot insert progress', writeProgress.status >= 400, `status ${writeProgress.status}`)

const writePush = await post('/rest/v1/push_subscriptions', { user_id: crypto.randomUUID(), endpoint: 'https://example.invalid/x', p256dh: 'x', auth: 'x' })
check('anon cannot insert push subscription', writePush.status >= 400, `status ${writePush.status}`)

const signed = await post('/storage/v1/object/sign/audio/rls-check.mp3', { expiresIn: 60 })
check('anon cannot sign a private audio URL', signed.status >= 400, `status ${signed.status}`)

console.log(failed ? `RLS check FAILED: ${failed} check(s)` : 'RLS check passed')
process.exit(failed ? 1 : 0)
