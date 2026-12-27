import type { AppData } from './types'

const STORAGE_KEY = 'al-mohasaba-demo-data-v1'

export function readAppData(): AppData | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return null
    const parsed: unknown = JSON.parse(stored)
    if (!parsed || typeof parsed !== 'object') return null
    const data = parsed as Partial<AppData>
    if (!Array.isArray(data.customers) || !Array.isArray(data.invoices) || !Array.isArray(data.payments) || !Array.isArray(data.activities)) return null
    return data as AppData
  } catch (error) {
    console.error('Unable to read local demo data:', error)
    return null
  }
}

export function writeAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch (error) {
    console.error('Unable to save local demo data:', error)
  }
}

// Replace this local adapter with a Supabase-backed implementation without changing UI consumers.
export interface AccountingRepository {
  load(): Promise<AppData>
  save(data: AppData): Promise<void>
}
