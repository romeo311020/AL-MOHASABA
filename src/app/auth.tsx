import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { db } from '../services/supabase'
import { toAppError } from '../domain/errors'

type State =
  | { status: 'loading' }
  | { status: 'signed-out'; message?: string }
  | { status: 'error'; message: string }
  | { status: 'owner'; session: Session }

interface Auth {
  state: State
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  retry(): void
}
const Context = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [verified, setVerified] = useState<{ userId: string; error?: string } | null>(null)
  const [message, setMessage] = useState<string>()
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    // Only store the session here: calling Supabase inside this callback can deadlock the client.
    const { data } = db().auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  // Ask the database whether this user is the allow-listed owner. RLS enforces it regardless of the UI.
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    void (async () => {
      const { data, error } = await db().rpc('is_owner')
      if (cancelled) return
      if (error) setVerified({ userId, error: toAppError(error).message })
      else if (data === true) setVerified({ userId })
      else {
        setMessage('هذا الحساب غير مصرح له باستخدام التطبيق.')
        await db().auth.signOut({ scope: 'local' })
      }
    })()
    return () => { cancelled = true }
  }, [userId, attempt])

  const signIn = useCallback(async (email: string, password: string) => {
    setMessage(undefined)
    const { error } = await db().auth.signInWithPassword({ email, password })
    if (!error) return
    if (error.code === 'invalid_credentials') throw new Error('البريد الإلكتروني أو كلمة المرور غير صحيحة.')
    if (error.status === 429) throw new Error('محاولات كثيرة. انتظر دقيقة ثم أعد المحاولة.')
    throw toAppError(error)
  }, [])
  const signOut = useCallback(async () => {
    setVerified(null)
    // "local" always clears this device, even when the server cannot be reached
    await db().auth.signOut({ scope: 'local' })
  }, [])
  const retry = useCallback(() => { setVerified(null); setAttempt((n) => n + 1) }, [])

  const state: State = session === undefined ? { status: 'loading' }
    : !session ? { status: 'signed-out', message }
      : verified?.userId !== session.user.id ? { status: 'loading' }
        : verified.error ? { status: 'error', message: verified.error }
          : { status: 'owner', session }

  return <Context.Provider value={{ state, signIn, signOut, retry }}>{children}</Context.Provider>
}

export function useAuth() {
  const ctx = useContext(Context)
  if (!ctx) throw new Error('AuthProvider missing')
  return ctx
}
