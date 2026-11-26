import type { Session } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { getSupabase } from '../../lib/supabase'

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'forbidden'; email: string }
  | { status: 'error'; message: string }
  | { status: 'admin'; email: string }

interface AuthApi {
  state: AuthState
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
  retry: () => void
}

const AuthContext = createContext<AuthApi | null>(null)

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [check, setCheck] = useState<{ userId: string; result: boolean | string } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const queryClient = useQueryClient()
  const userId = session?.user.id

  useEffect(() => {
    // Keep this callback synchronous: awaiting Supabase calls inside it can deadlock.
    const { data } = getSupabase().auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!userId) {
      setCheck(null)
      return
    }
    let cancelled = false
    // Authorisation is decided by the database, the same function RLS uses.
    void getSupabase().rpc('is_admin').then(({ data, error }) => {
      if (!cancelled) setCheck({ userId, result: error ? error.message : data === true })
    })
    return () => { cancelled = true }
  }, [userId, attempt])

  let state: AuthState
  if (session === undefined) state = { status: 'loading' }
  else if (session === null) state = { status: 'signedOut' }
  else if (!check || check.userId !== userId) state = { status: 'loading' }
  else if (typeof check.result === 'string') state = { status: 'error', message: check.result }
  else state = { status: check.result ? 'admin' : 'forbidden', email: session.user.email ?? '' }

  const api: AuthApi = {
    state,
    async signIn(email, password) {
      const { error } = await getSupabase().auth.signInWithPassword({ email, password })
      if (!error) return null
      return /invalid login/i.test(error.message) ? 'That email and password combination wasn’t recognised.' : error.message
    },
    async signOut() {
      await getSupabase().auth.signOut()
      queryClient.removeQueries({ queryKey: ['admin'] })
    },
    retry() {
      setCheck(null)
      setAttempt((n) => n + 1)
    },
  }

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>
}
