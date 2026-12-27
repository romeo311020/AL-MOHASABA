export const CATEGORIES = ['ضريبي 1', 'ضريبي 2', 'ضريبي 3', 'ضريبي 4', 'حكومي 1', 'حكومي 2', 'أورنج'] as const
export type Category = (typeof CATEGORIES)[number]

export const STATUS_LABELS = {
  paid: 'مدفوع بالكامل',
  partial: 'مدفوع جزئيًا',
  unpaid: 'لم يتم الدفع',
  none: 'بلا فواتير',
} as const
export type Status = keyof typeof STATUS_LABELS

export interface Customer {
  id: string
  name: string
  phone: string
  category: Category
  archived_at: string | null
  created_at: string
  updated_at: string
}
export interface CustomerBalance extends Customer {
  total_amount: number
  paid_amount: number
  remaining_amount: number
  invoice_count: number
  status: Status
}
export interface Invoice {
  id: string
  invoice_number: string
  customer_id: string
  total_amount: number
  invoice_date: string
  notes: string
  archived_at: string | null
  created_at: string
  updated_at: string
  customer_name: string
  customer_phone: string
  category: Category
  paid_amount: number
  remaining_amount: number
  payment_count: number
  status: Exclude<Status, 'none'>
}
export interface Payment {
  id: string
  invoice_id: string
  amount: number
  paid_at: string
  method: string
  note: string
  invoice_number: string
  invoice_archived_at: string | null
  customer_id: string
  customer_name: string
}
export interface Activity {
  id: number
  action: string
  customer_id: string | null
  invoice_id: string | null
  old_values: Record<string, unknown> | null
  new_values: Record<string, unknown> | null
  created_at: string
  customer_name: string | null
  invoice_number: string | null
}
export interface Totals {
  customer_count: number
  invoice_count: number
  total_amount: number
  paid_amount: number
  remaining_amount: number
}
export interface DashboardSummary extends Totals {
  paid_count: number
  partial_count: number
  unpaid_count: number
}
export interface CategorySummary extends Totals {
  category: Category
}
