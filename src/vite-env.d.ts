/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string\n  /** Backwards compatibility with older Supabase projects. */\n  readonly VITE_SUPABASE_ANON_KEY?: string
}
