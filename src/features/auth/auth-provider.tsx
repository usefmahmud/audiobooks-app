import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { fetchProfile } from '@/services/api'
import { supabase } from '@/services/api/client'
import { track } from '@/features/analytics'
import type { Profile } from '@/types'

type AuthContextValue = {
  session: Session | null
  user: User | null
  profile: Profile | null
  loading: boolean
  signInWithGoogle: (next?: string) => Promise<void>
  sendMagicLink: (email: string, next?: string) => Promise<void>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function redirectUrl(next = '/') {
  return `${window.location.origin}${next.startsWith('/') ? next : '/library'}`
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const signedInTracked = useRef<string | null>(null)

  async function loadProfile(userId: string) {
    try {
      setProfile(await fetchProfile(userId))
    } catch (error) {
      console.error('profile load failed', error)
      setProfile(null)
    }
  }

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      setSession(data.session)
      if (data.session?.user) await loadProfile(data.session.user.id)
      if (active) setLoading(false)
    })

    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      if (nextSession?.user) {
        if (event === 'SIGNED_IN' && signedInTracked.current !== nextSession.user.id) {
          signedInTracked.current = nextSession.user.id
          const provider = nextSession.user.app_metadata?.provider as string | undefined
          track('sign_in_completed', { method: provider === 'google' ? 'google' : 'email' })
        }
        void loadProfile(nextSession.user.id)
      } else {
        signedInTracked.current = null
        setProfile(null)
      }
    })

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      signInWithGoogle: async (next = '/') => {
        track('sign_in_started', { method: 'google' })
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: redirectUrl(next) },
        })
        if (error) throw error
      },
      sendMagicLink: async (email, next = '/') => {
        track('sign_in_started', { method: 'magic_link' })
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: redirectUrl(next) },
        })
        if (error) throw error
      },
      signOut: async () => {
        track('signed_out')
        const { error } = await supabase.auth.signOut()
        if (error) throw error
      },
      refreshProfile: async () => {
        if (session?.user) await loadProfile(session.user.id)
      },
    }),
    [session, profile, loading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
