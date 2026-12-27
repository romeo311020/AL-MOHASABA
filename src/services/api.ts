/** The only module that reads or writes business data. Reads use views; writes use RPC functions. */
import { db } from './supabase'
import { toAppError } from '../domain/errors'
import { normalizeSearch, parseAmount } from '../domain/validation'
import type {
  Activity, Category, CategorySummary, Customer, CustomerBalance, DashboardSummary, Invoice, Payment, Status,
} from '../domain/types'

export const PAGE_SIZE = 20
export interface Page<T> { rows: T[]; count: number }

type Result<T> = PromiseLike<{ data: T | null; error: unknown; count?: number | null }>

async function run<T>(query: Result<T>): Promise<T> {
  const { data, error } = await query
  if (error) throw toAppError(error)
  return data as T
}
async function page<T>(query: Result<unknown>): Promise<Page<T>> {
  const { data, error, count } = await query
  if (error) throw toAppError(error)
  return { rows: (data ?? []) as T[], count: count ?? 0 }
}
const range = (p: number) => [(p - 1) * PAGE_SIZE, p * PAGE_SIZE - 1] as const
const like = (q: string) => `%${normalizeSearch(q).replace(/[\\%_]/g, '\\$&').replace(/\*/g, '')}%`

export interface Filters {
  q?: string
  category?: Category | ''
  status?: Status | ''
  archived?: boolean
  amountField?: 'total_amount' | 'paid_amount' | 'remaining_amount'
  min?: string
  max?: string
  page?: number
}

function filtered(view: 'invoice_balances' | 'customer_balances', f: Filters) {
  let q = db().from(view).select('*', { count: 'exact' })
  q = f.archived ? q.not('archived_at', 'is', null) : q.is('archived_at', null)
  if (f.q?.trim()) {
    const amount = parseAmount(f.q)
    // `amount` is a parsed number, so it is safe to place inside the or() expression
    q = amount === null || f.q.trim().startsWith('0')
      ? q.ilike('search_text', like(f.q))
      : q.or(`search_text.ilike.*${amount}*,total_amount.eq.${amount},paid_amount.eq.${amount},remaining_amount.eq.${amount}`)
  }
  if (f.category) q = q.eq('category', f.category)
  if (f.status) q = q.eq('status', f.status)
  const min = f.min ? parseAmount(f.min) : null
  const max = f.max ? parseAmount(f.max) : null
  if (min !== null) q = q.gte(f.amountField ?? 'total_amount', min)
  if (max !== null) q = q.lte(f.amountField ?? 'total_amount', max)
  return q
}

export const listInvoices = (f: Filters & { customerId?: string }) => {
  let q = filtered('invoice_balances', f)
  if (f.customerId) q = q.eq('customer_id', f.customerId)
  return page<Invoice>(q.order('invoice_date', { ascending: false }).order('invoice_number', { ascending: false }).range(...range(f.page ?? 1)))
}

export type CustomerSort = 'new' | 'name' | 'remaining'
export const listCustomers = (f: Filters & { sort?: CustomerSort }) => {
  const [column, ascending] = f.sort === 'name' ? ['name', true] as const
    : f.sort === 'remaining' ? ['remaining_amount', false] as const : ['created_at', false] as const
  return page<CustomerBalance>(filtered('customer_balances', f).order(column, { ascending }).order('id').range(...range(f.page ?? 1)))
}

export const getCustomer = (id: string) =>
  run<CustomerBalance | null>(db().from('customer_balances').select('*').eq('id', id).maybeSingle())
export const findByPhone = (phone: string) =>
  run<Customer[]>(db().from('customers').select('*').eq('phone', phone).limit(3))
export const getInvoice = (id: string) =>
  run<Invoice | null>(db().from('invoice_balances').select('*').eq('id', id).maybeSingle())
export const invoicePayments = (invoiceId: string) =>
  run<Payment[]>(db().from('payment_details').select('*').eq('invoice_id', invoiceId).order('paid_at', { ascending: false }))

export function listPayments(q: string, p: number) {
  let query = db().from('payment_details').select('*', { count: 'exact' })
  if (q.trim()) query = query.ilike('search_text', like(q))
  return page<Payment>(query.order('paid_at', { ascending: false }).order('id').range(...range(p)))
}

export function listActivity(f: { page?: number; customerId?: string; invoiceId?: string }) {
  let query = db().from('activity_details').select('*', { count: 'exact' })
  if (f.customerId) query = query.eq('customer_id', f.customerId)
  if (f.invoiceId) query = query.eq('invoice_id', f.invoiceId)
  return page<Activity>(query.order('id', { ascending: false }).range(...range(f.page ?? 1)))
}

export async function dashboard() {
  const [summary, categories, months, payments, activity] = await Promise.all([
    run<DashboardSummary>(db().from('dashboard_summary').select('*').single()),
    categorySummary(),
    run<{ month: string; amount: number }[]>(db().from('monthly_collections').select('*').order('month', { ascending: false }).limit(12)),
    run<Payment[]>(db().from('payment_details').select('*').is('invoice_archived_at', null).order('paid_at', { ascending: false }).limit(5)),
    run<Activity[]>(db().from('activity_details').select('*').order('id', { ascending: false }).limit(5)),
  ])
  return { summary, categories, months, payments, activity }
}
export const categorySummary = () => run<CategorySummary[]>(db().from('category_summary').select('*'))

// ---------- writes ----------
export interface InvoiceInput { requestId: string; total: number; date: string; notes: string; paid: number; method: string }
const invoiceArgs = (i: InvoiceInput) => ({
  p_request_id: i.requestId, p_total: i.total, p_date: i.date, p_notes: i.notes, p_paid: i.paid, p_method: i.method,
})

export const createCustomerWithInvoice = (c: { name: string; phone: string; category: Category }, i: InvoiceInput) =>
  run<string>(db().rpc('create_customer_with_invoice', { p_name: c.name, p_phone: c.phone, p_category: c.category, ...invoiceArgs(i) }))
export const createInvoice = (customerId: string, i: InvoiceInput) =>
  run<string>(db().rpc('create_invoice', { p_customer_id: customerId, ...invoiceArgs(i) }))
export const addPayment = (p: { requestId: string; invoiceId: string; amount: number; method: string; note: string }) =>
  run<string>(db().rpc('add_payment', { p_request_id: p.requestId, p_invoice_id: p.invoiceId, p_amount: p.amount, p_method: p.method, p_note: p.note }))
export const updateCustomer = (c: Customer) =>
  run(db().rpc('update_customer', { p_id: c.id, p_name: c.name, p_phone: c.phone, p_category: c.category, p_expected_updated_at: c.updated_at }))
export const updateInvoice = (i: { id: string; total: number; date: string; notes: string; updatedAt: string }) =>
  run(db().rpc('update_invoice', { p_id: i.id, p_total: i.total, p_date: i.date, p_notes: i.notes, p_expected_updated_at: i.updatedAt }))
export const setCustomerArchived = (id: string, archived: boolean) =>
  run(db().rpc('set_customer_archived', { p_id: id, p_archived: archived }))
export const setInvoiceArchived = (id: string, archived: boolean) =>
  run(db().rpc('set_invoice_archived', { p_id: id, p_archived: archived }))

// ---------- system ----------
export async function systemStatus() {
  const started = performance.now()
  const data = await run<{ server_time: string; rls: Record<string, boolean> }>(db().rpc('system_status'))
  return { ...data, latency: Math.round(performance.now() - started), checkedAt: Date.now() }
}

/** Reads every row (in batches, because the API caps each response). */
export async function exportAll() {
  const out: Record<string, unknown[]> = {}
  for (const table of ['customers', 'invoices', 'payments', 'activity_logs']) {
    const rows: unknown[] = []
    for (;;) {
      const batch = await run<unknown[]>(db().from(table).select('*').order('id').range(rows.length, rows.length + 999))
      if (!batch.length) break
      rows.push(...batch)
    }
    out[table] = rows
  }
  return out
}
