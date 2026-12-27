import type { Invoice, Payment } from './types'

export function money(value: number): string {
  return `${new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 2 }).format(value)} ج.م`
}

export function summarize(invoices: Invoice[], payments: Payment[]) {
  const paidByInvoice: Record<string, number> = {}
  for (const payment of payments) {
    paidByInvoice[payment.invoiceId] = (paidByInvoice[payment.invoiceId] ?? 0) + payment.amount
  }
  const remainingByInvoice: Record<string, number> = {}
  for (const invoice of invoices) {
    remainingByInvoice[invoice.id] = Math.max(0, invoice.total - (paidByInvoice[invoice.id] ?? 0))
  }
  const total = invoices.reduce((sum, invoice) => sum + invoice.total, 0)
  const paid = payments.reduce((sum, payment) => sum + payment.amount, 0)
  return { total, paid, remaining: Math.max(0, total - paid), paidByInvoice, remainingByInvoice }
}

export function invoiceStatus(invoice: Invoice, payments: Payment[]): string {
  const paid = payments.filter(payment => payment.invoiceId === invoice.id).reduce((sum, payment) => sum + payment.amount, 0)
  if (paid <= 0) return 'لم يتم الدفع'
  if (paid >= invoice.total) return 'مدفوع بالكامل'
  return 'مدفوع جزئي'
}
