import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

if (!url || !anonKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY')
}

export const supabase = createClient(url, anonKey, {
  auth: {
    persistSession: true,
    detectSessionInUrl: true,
    autoRefreshToken: true,
  },
})

export const supabaseUrl = url as string
export const supabaseAnonKey = anonKey as string

let cachedAccessToken: string | null = null
supabase.auth.onAuthStateChange((_event, session) => {
  cachedAccessToken = session?.access_token ?? null
})
void supabase.auth.getSession().then(({ data }) => {
  cachedAccessToken = data.session?.access_token ?? null
})

/** Synchronous token snapshot used by keepalive requests during pagehide. */
export function getCachedAccessToken() {
  return cachedAccessToken
}

export function isSupabaseConfigured() {
  return Boolean(url && anonKey)
}
