import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  import.meta.env.VITE_SUPABASE_ANON_KEY
)?.trim()

/** A secret key in a browser bundle bypasses RLS, so the app refuses to start with one. */
function isSecretKey(k: string): boolean {
  if (k.startsWith('sb_secret_')) return true
  try {
    return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'
  } catch {
    return false
  }
}

export const configError = !url || !key
  ? 'لم يتم ضبط VITE_SUPABASE_URL و VITE_SUPABASE_PUBLISHABLE_KEY.'
  : isSecretKey(key)
    ? 'المفتاح المستخدم سري (service_role). استبدله بمفتاح anon العام فورًا، ثم دوّر المفتاح السري من لوحة Supabase.'
    : null

const timeoutFetch: typeof fetch = (input, init) =>
  fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(20_000) })

let client: SupabaseClient | null = null
export function db(): SupabaseClient {
  if (configError) throw new Error(configError)
  client ??= createClient(url!, key!, { global: { fetch: timeoutFetch } })
  return client
}
