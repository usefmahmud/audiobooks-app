import { supabase } from '@/services/api/client'

export type AdminUserRow = {
  id: string
  email: string | null
  name: string | null
  role: string
  created_at: string
  last_sign_in_at: string | null
}

export type AdminProgressRow = {
  user_id: string
  chapter_id: string
  position_sec: number
  completed: boolean
  updated_at: string
  chapters?: {
    id: string
    title: string
    position: number
    duration_sec: number | null
    book_id: string
    books?: { id: string; title: string; slug: string; cover_path?: string | null } | null
  } | null
}

export type AdminFavoriteRow = {
  user_id: string
  book_id: string
  created_at: string
  books?: { id: string; title: string; slug: string; cover_path?: string | null } | null
}

export type AdminBookmarkRow = {
  id: string
  user_id: string
  chapter_id: string
  position_sec: number
  note: string
  created_at: string
  chapters?: { title: string; position: number; books?: { id: string; title: string; slug: string } | null } | null
}

export type AdminPlayRow = {
  user_id: string | null
  chapter_id: string
  started_at: string
  chapters?: { title: string; books?: { title: string; slug: string } | null } | null
}

export type AdminPushRow = {
  user_id: string
  user_agent: string
  updated_at: string
}

export async function fetchAdminUsers(): Promise<AdminUserRow[]> {
  const { data, error } = await supabase.rpc('admin_user_directory')
  if (error) throw error
  return (data ?? []) as AdminUserRow[]
}

export async function fetchAdminActivityRows() {
  const [progress, favorites, bookmarks, plays, pushes] = await Promise.all([
    supabase
      .from('progress')
      .select('user_id, chapter_id, position_sec, completed, updated_at, chapters(id, title, position, duration_sec, book_id, books(id, title, slug, cover_path))')
      .order('updated_at', { ascending: false }),
    supabase.from('favorites').select('user_id, book_id, created_at, books(id, title, slug, cover_path)').order('created_at', { ascending: false }),
    supabase.from('bookmarks').select('id, user_id, chapter_id, position_sec, note, created_at, chapters(title, position, books(id, title, slug))').order('created_at', { ascending: false }),
    supabase.from('play_events').select('user_id, chapter_id, started_at, chapters(title, books(title, slug))').order('started_at', { ascending: false }).limit(2000),
    supabase.from('push_subscriptions').select('user_id, user_agent, updated_at').order('updated_at', { ascending: false }),
  ])
  for (const result of [progress, favorites, bookmarks, plays, pushes]) {
    if (result.error) throw result.error
  }
  return {
    progress: (progress.data ?? []) as unknown as AdminProgressRow[],
    favorites: (favorites.data ?? []) as unknown as AdminFavoriteRow[],
    bookmarks: (bookmarks.data ?? []) as unknown as AdminBookmarkRow[],
    plays: (plays.data ?? []) as unknown as AdminPlayRow[],
    pushes: (pushes.data ?? []) as unknown as AdminPushRow[],
  }
}

export async function fetchAdminUserActivity(userId: string) {
  const all = await fetchAdminActivityRows()
  return {
    progress: all.progress.filter((row) => row.user_id === userId),
    favorites: all.favorites.filter((row) => row.user_id === userId),
    bookmarks: all.bookmarks.filter((row) => row.user_id === userId),
    plays: all.plays.filter((row) => row.user_id === userId),
    pushes: all.pushes.filter((row) => row.user_id === userId),
  }
}
