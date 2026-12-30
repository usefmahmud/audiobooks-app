import { supabase } from '@/services/api/client'

const QUEUE_KEY = 'asdaa-offline-mutations'

type OfflineOp =
  | { type: 'favorite'; userId: string; bookId: string; isFavorite: boolean }
  | { type: 'progress'; userId: string; chapterId: string; positionSec: number; completed?: boolean }
  | { type: 'bookmark_add'; userId: string; chapterId: string; positionSec: number; note: string }
  | { type: 'bookmark_note'; userId: string; bookmarkId: string; note: string }

export function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

function readQueue(): OfflineOp[] {
  try {
    const raw = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]') as unknown
    return Array.isArray(raw) ? (raw as OfflineOp[]) : []
  } catch {
    return []
  }
}
function writeQueue(ops: OfflineOp[]) {
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(ops)) } catch { /* storage full */ }
}

export function queueOfflineMutation(op: OfflineOp) {
  writeQueue([...readQueue(), op])
}

async function runOp(op: OfflineOp): Promise<void> {
  if (op.type === 'favorite') {
    if (op.isFavorite) {
      const { error } = await supabase.from('favorites').delete().eq('user_id', op.userId).eq('book_id', op.bookId)
      if (error) throw error
    } else {
      const { error } = await supabase.from('favorites').insert({ user_id: op.userId, book_id: op.bookId })
      if (error) throw error
    }
    return
  }
  if (op.type === 'progress') {
    const { error } = await supabase.from('progress').upsert({
      user_id: op.userId,
      chapter_id: op.chapterId,
      position_sec: Math.max(0, Math.round(op.positionSec)),
      completed: op.completed ?? false,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id,chapter_id' })
    if (error) throw error
    return
  }
  if (op.type === 'bookmark_add') {
    const { error } = await supabase.from('bookmarks').insert({
      user_id: op.userId,
      chapter_id: op.chapterId,
      position_sec: Math.max(0, Math.round(op.positionSec)),
      note: op.note,
    })
    if (error) throw error
    return
  }
  if (op.type === 'bookmark_note') {
    const { error } = await supabase.from('bookmarks').update({ note: op.note }).eq('user_id', op.userId).eq('id', op.bookmarkId)
    if (error) throw error
  }
}

let flushing = false
export async function flushOfflineQueue(): Promise<number> {
  if (flushing || isOffline()) return 0
  flushing = true
  let synced = 0
  try {
    const ops = readQueue()
    if (!ops.length) return 0
    const remaining = [...ops]
    while (remaining.length) {
      try {
        await runOp(remaining[0])
        remaining.shift()
        synced += 1
      } catch {
        break
      }
    }
    writeQueue(remaining)
    if (synced > 0) window.dispatchEvent(new CustomEvent('asdaa:offline-synced', { detail: { synced } }))
    return synced
  } finally {
    flushing = false
  }
}

export function initOfflineSync() {
  if (typeof window === 'undefined') return
  window.addEventListener('online', () => { void flushOfflineQueue() })
  if (navigator.onLine !== false) void flushOfflineQueue()
}
