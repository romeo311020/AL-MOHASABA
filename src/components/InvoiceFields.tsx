import { parseAmount } from '../domain/validation'
import { today, money } from '../domain/format'
import type { InvoiceInput } from '../services/api'
import { Field } from './ui'

export const PAYMENT_METHODS = ['نقدًا', 'تحويل بنكي', 'محفظة إلكترونية', 'شيك']

export const emptyInvoice = () => ({ total: '', paid: '', date: today(), notes: '', method: '' })
export type InvoiceDraft = ReturnType<typeof emptyInvoice>

export function parseInvoice(d: InvoiceDraft, requestId: string): InvoiceInput | string {
  const total = parseAmount(d.total)
  const paid = d.paid.trim() ? parseAmount(d.paid) : 0
  if (total === null || total <= 0) return 'أدخل إجمالي فاتورة أكبر من صفر (بحد أقصى خانتين عشريتين).'
  if (paid === null) return 'المبلغ المدفوع غير صالح.'
  if (paid > total) return 'المبلغ المدفوع لا يمكن أن يتجاوز إجمالي الفاتورة.'
  if (!d.date) return 'تاريخ الفاتورة مطلوب.'
  return { requestId, total, paid, date: d.date, notes: d.notes.trim(), method: paid > 0 ? d.method : '' }
}

export function MethodSelect({ value, onChange }: { value: string; onChange(v: string): void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">غير محددة</option>
      {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
    </select>
  )
}

export function InvoiceFields({ draft, onChange }: { draft: InvoiceDraft; onChange(d: InvoiceDraft): void }) {
  const set = (patch: Partial<InvoiceDraft>) => onChange({ ...draft, ...patch })
  const total = parseAmount(draft.total)
  const paid = draft.paid.trim() ? parseAmount(draft.paid) : 0
  return (
    <>
      <Field label="إجمالي الفاتورة (ج.م)"><input className="num-input" inputMode="decimal" required value={draft.total} onChange={(e) => set({ total: e.target.value })} placeholder="0.00" /></Field>
      <Field label="المدفوع الآن (اختياري)" hint={total !== null && paid !== null && paid <= total ? `المتبقي بعد الحفظ: ${money(Math.round((total - paid) * 100) / 100)}` : undefined}>
        <input className="num-input" inputMode="decimal" value={draft.paid} onChange={(e) => set({ paid: e.target.value })} placeholder="0.00" />
      </Field>
      <Field label="تاريخ الفاتورة"><input type="date" required value={draft.date} onChange={(e) => set({ date: e.target.value })} /></Field>
      <Field label="طريقة الدفع"><MethodSelect value={draft.method} onChange={(method) => set({ method })} /></Field>
      <Field label="ملاحظات" wide><textarea rows={3} maxLength={2000} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
    </>
  )
}
