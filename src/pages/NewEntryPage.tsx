import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useSubmit } from '../app/data'
import * as api from '../services/api'
import { CATEGORIES, type Category, type Customer } from '../domain/types'
import { cleanPhone, isPhone } from '../domain/validation'
import { Field, FormError, PageHeader, Panel } from '../components/ui'
import { emptyInvoice, InvoiceFields, parseInvoice } from '../components/InvoiceFields'

export default function NewEntryPage() {
  const [params, setParams] = useSearchParams()
  const existing = params.get('mode') === 'existing'
  const [requestId] = useState(() => crypto.randomUUID())
  const [client, setClient] = useState({ name: '', phone: '', category: CATEGORIES[0] as Category })
  const [selected, setSelected] = useState<Customer | null>(null)
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState(emptyInvoice)
  const { submit, busy, error, setError } = useSubmit()
  const navigate = useNavigate()

  const phone = cleanPhone(client.phone)
  const matches = useQuery(`pick:${existing}:${search}`, async () => (existing ? (await api.listCustomers({ q: search, sort: 'name' })).rows.slice(0, 8) : []))
  const duplicates = useQuery(`dup:${existing ? '' : phone}`, async () => (!existing && isPhone(phone) ? api.findByPhone(phone) : []))

  const dirty = Boolean(client.name || client.phone || draft.total || draft.notes)
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (existing && !selected) return setError('اختر العميل أولًا.')
    if (!existing && !client.name.trim()) return setError('اسم العميل مطلوب.')
    if (!existing && !isPhone(phone)) return setError('أدخل رقم موبايل مصريًا صحيحًا (11 رقمًا).')
    const input = parseInvoice(draft, requestId)
    if (typeof input === 'string') return setError(input)
    void submit(
      () => existing ? api.createInvoice(selected!.id, input) : api.createCustomerWithInvoice({ ...client, name: client.name.trim(), phone }, input),
      'تم الحفظ', (id) => navigate(`/invoices/${id}`, { replace: true }),
    )
  }

  return (
    <>
      <PageHeader title="إضافة عميل وفاتورة" />
      <form className="stack narrow" onSubmit={onSubmit} noValidate>
        <div className="segmented" role="group" aria-label="نوع العميل">
          <button type="button" aria-pressed={!existing} onClick={() => setParams({}, { replace: true })}>عميل جديد</button>
          <button type="button" aria-pressed={existing} onClick={() => setParams({ mode: 'existing' }, { replace: true })}>عميل مسجل</button>
        </div>
        <Panel title="العميل">
          <div className="form-grid">
            {!existing ? (
              <>
                <Field label="اسم العميل" wide><input maxLength={160} value={client.name} onChange={(e) => setClient({ ...client, name: e.target.value })} /></Field>
                <Field label="رقم الموبايل" hint={duplicates.data?.length ? `تنبيه: الرقم مسجل باسم ${duplicates.data.map((d) => d.name).join('، ')}` : undefined}><input type="tel" dir="ltr" placeholder="01xxxxxxxxx" value={client.phone} onChange={(e) => setClient({ ...client, phone: e.target.value })} /></Field>
                <Field label="الفئة"><select value={client.category} onChange={(e) => setClient({ ...client, category: e.target.value as Category })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
              </>
            ) : selected ? (
              <div className="selected field-wide"><span><strong>{selected.name}</strong><small>{selected.category} · <bdi dir="ltr">{selected.phone}</bdi></small></span><button type="button" className="btn btn-small" onClick={() => setSelected(null)}>تغيير</button></div>
            ) : (
              <div className="field-wide">
                <Field label="ابحث بالاسم أو الهاتف"><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></Field>
                {matches.error && <FormError message={matches.error.message} />}
                <ul className="picker">{matches.data?.map((c) => <li key={c.id}><button type="button" onClick={() => setSelected(c)}><strong>{c.name}</strong><small>{c.category} · <bdi dir="ltr">{c.phone}</bdi></small></button></li>)}</ul>
                {matches.data?.length === 0 && <p className="muted">لا يوجد عميل مطابق.</p>}
              </div>
            )}
          </div>
        </Panel>
        <Panel title="الفاتورة"><div className="form-grid"><InvoiceFields draft={draft} onChange={setDraft} /></div></Panel>
        <FormError message={error} />
        <button className="btn btn-primary" disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'حفظ'}</button>
      </form>
    </>
  )
}
