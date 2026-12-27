/** Dialog forms. Values stay on screen if a save fails; request ids make retries safe. */
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSubmit } from '../app/data'
import { CATEGORIES, type Category, type Customer, type Invoice } from '../domain/types'
import { cleanPhone, isPhone, parseAmount } from '../domain/validation'
import { money } from '../domain/format'
import * as api from '../services/api'
import { Field, FormError, Modal } from './ui'
import { emptyInvoice, InvoiceFields, MethodSelect, parseInvoice } from './InvoiceFields'

function Actions({ busy, label, onClose }: { busy: boolean; label: string; onClose(): void }) {
  return (
    <div className="form-actions field-wide">
      <button type="button" className="btn" onClick={onClose} disabled={busy}>إلغاء</button>
      <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'جارٍ الحفظ…' : label}</button>
    </div>
  )
}

export function PaymentForm({ invoice, onClose }: { invoice: Invoice; onClose(): void }) {
  const [requestId] = useState(() => crypto.randomUUID())
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('')
  const [note, setNote] = useState('')
  const { submit, busy, error, setError } = useSubmit()
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const value = parseAmount(amount)
    if (value === null || value <= 0) return setError('أدخل مبلغًا أكبر من صفر.')
    if (value > invoice.remaining_amount) return setError(`المبلغ يتجاوز المتبقي (${money(invoice.remaining_amount)}).`)
    void submit(() => api.addPayment({ requestId, invoiceId: invoice.id, amount: value, method, note }), 'تم حفظ الدفعة', onClose)
  }
  return (
    <Modal title="تسجيل دفعة" subtitle={<><bdi dir="ltr">{invoice.invoice_number}</bdi> · المتبقي {money(invoice.remaining_amount)}</>} onClose={onClose} busy={busy}>
      <form className="form-grid" onSubmit={onSubmit} noValidate>
        <Field label="مبلغ الدفعة (ج.م)" wide><input className="num-input" autoFocus inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" /></Field>
        <button type="button" className="btn btn-small field-wide" onClick={() => setAmount(String(invoice.remaining_amount))}>سداد كامل المتبقي</button>
        <Field label="طريقة الدفع"><MethodSelect value={method} onChange={setMethod} /></Field>
        <Field label="ملاحظة"><input maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <FormError message={error} />
        <Actions busy={busy} label="حفظ الدفعة" onClose={onClose} />
      </form>
    </Modal>
  )
}

export function CustomerForm({ customer, onClose }: { customer: Customer; onClose(): void }) {
  const [form, setForm] = useState(customer) // keeps updated_at from when the dialog opened
  const { submit, busy, error, setError } = useSubmit()
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const phone = cleanPhone(form.phone)
    if (!form.name.trim()) return setError('اسم العميل مطلوب.')
    if (!isPhone(phone)) return setError('أدخل رقم موبايل مصريًا صحيحًا (11 رقمًا).')
    void submit(() => api.updateCustomer({ ...form, name: form.name.trim(), phone }), 'تم حفظ التعديلات', onClose)
  }
  return (
    <Modal title="تعديل بيانات العميل" onClose={onClose} busy={busy}>
      <form className="form-grid" onSubmit={onSubmit} noValidate>
        <Field label="اسم العميل" wide><input maxLength={160} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="رقم الموبايل"><input type="tel" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
        <Field label="الفئة"><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Category })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <FormError message={error} />
        <Actions busy={busy} label="حفظ التعديلات" onClose={onClose} />
      </form>
    </Modal>
  )
}

export function InvoiceForm({ invoice, onClose }: { invoice: Invoice; onClose(): void }) {
  const [original] = useState(invoice)
  const [total, setTotal] = useState(String(original.total_amount))
  const [day, setDay] = useState(original.invoice_date)
  const [notes, setNotes] = useState(original.notes)
  const { submit, busy, error, setError } = useSubmit()
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const value = parseAmount(total)
    if (value === null || value <= 0) return setError('أدخل مبلغًا أكبر من صفر.')
    if (value < invoice.paid_amount) return setError(`لا يمكن أن يقل الإجمالي عن المدفوع (${money(invoice.paid_amount)}).`)
    if (!day) return setError('تاريخ الفاتورة مطلوب.')
    void submit(() => api.updateInvoice({ id: original.id, total: value, date: day, notes, updatedAt: original.updated_at }), 'تم حفظ التعديلات', onClose)
  }
  return (
    <Modal title="تعديل الفاتورة" subtitle={<bdi dir="ltr">{original.invoice_number}</bdi>} onClose={onClose} busy={busy}>
      <form className="form-grid" onSubmit={onSubmit} noValidate>
        <Field label="الإجمالي (ج.م)"><input className="num-input" inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} /></Field>
        <Field label="تاريخ الفاتورة"><input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></Field>
        <Field label="ملاحظات" wide><textarea rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <FormError message={error} />
        <Actions busy={busy} label="حفظ التعديلات" onClose={onClose} />
      </form>
    </Modal>
  )
}

export function NewInvoiceForm({ customer, onClose }: { customer: Customer; onClose(): void }) {
  const [requestId] = useState(() => crypto.randomUUID())
  const [draft, setDraft] = useState(emptyInvoice)
  const { submit, busy, error, setError } = useSubmit()
  const navigate = useNavigate()
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const input = parseInvoice(draft, requestId)
    if (typeof input === 'string') return setError(input)
    void submit(() => api.createInvoice(customer.id, input), 'تم إنشاء الفاتورة', (id) => navigate(`/invoices/${id}`))
  }
  return (
    <Modal title="فاتورة جديدة" subtitle={customer.name} onClose={onClose} busy={busy}>
      <form className="form-grid" onSubmit={onSubmit} noValidate>
        <InvoiceFields draft={draft} onChange={setDraft} />
        <FormError message={error} />
        <Actions busy={busy} label="إنشاء الفاتورة" onClose={onClose} />
      </form>
    </Modal>
  )
}

export function ConfirmDialog({ title, text, confirm, action, success, onClose }: { title: string; text: string; confirm: string; action: () => Promise<unknown>; success: string; onClose(): void }) {
  const { submit, busy, error } = useSubmit()
  return (
    <Modal title={title} onClose={onClose} busy={busy}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); void submit(action, success, onClose) }}>
        <p className="field-wide">{text}</p>
        <FormError message={error} />
        <Actions busy={busy} label={confirm} onClose={onClose} />
      </form>
    </Modal>
  )
}
