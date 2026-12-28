import { createClient } from '@supabase/supabase-js'
import type { AccountingRepository } from './repository'
import type { AppData } from './types'

interface Database {
  public: {
    Tables: {
      workspace_state: {
        Row: { user_id: string; payload: AppData; updated_at: string }
        Insert: { user_id: string; payload: AppData; updated_at?: string }
        Update: { payload?: AppData; updated_at?: string }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  import.meta.env.VITE_SUPABASE_ANON_KEY
)

export const supabase = supabaseUrl && supabasePublishableKey
  ? createClient<Database>(supabaseUrl, supabasePublishableKey)
  : null

export class SupabaseAccountingRepository implements AccountingRepository {
  private async getUserId(client: NonNullable<typeof supabase>): Promise<string> {
    const { data, error } = await client.auth.getUser()
    if (error) throw new Error(`Unable to verify the Supabase session: ${error.message}`)
    if (!data.user) throw new Error('A signed-in Supabase user is required to access accounting data.')
    return data.user.id
  }

  async load(): Promise<AppData> {
    const client = supabase
    if (!client) throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.')
    const userId = await this.getUserId(client)
    const { data, error } = await client.from('workspace_state').select('payload').eq('user_id', userId).single()
    if (error) throw new Error(`Unable to load accounting data: ${error.message}`)
    return data.payload
  }

  async save(data: AppData): Promise<void> {
    const client = supabase
    if (!client) throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.')
    const userId = await this.getUserId(client)
    const { error } = await client.from('workspace_state').upsert({ user_id: userId, payload: data })
    if (error) throw new Error(`Unable to save accounting data: ${error.message}`)
  }
}
