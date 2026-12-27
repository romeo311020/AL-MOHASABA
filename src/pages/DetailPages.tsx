import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Archive, ArchiveRestore, Pencil, Phone, Plus } from 'lucide-react'
import { useQuery } from '../app/data'
import * as api from '../services/api'
import { date, dateTime, num } from '../domain/format'
import { DataState, Empty, Money, PageHeader, Pagination, Panel, StatusPill } from '../components/ui'
import { InvoiceTable } from '../components/tables'
import { ActivityList } from '../components/ActivityList'
import { ConfirmDialog, CustomerForm, InvoiceForm, NewInvoiceForm, PaymentForm } from '../components/forms'

export function CustomerPage() {
  const { id = '' } = useParams()
  const [page, setPage] = useState(1)
  const [dialog, setDialog] = useState<'edit' | 'invoice' | 'archive' | null>(null)
  const customer = useQuery(`customer:${id}`, () => api.getCustomer(id))
  const invoices = useQuery(`customer-invoices:${id}:${page}`, () => api.listInvoices({ customerId: id, page }))
  const activity = useQuery(`customer-activity:${id}`, () => api.listActivity({ customerId: id }))
  const close = () => setDialog(null)
  const back = { to: '/customers', label: 'العملاء' }
  return (
    <DataState query={customer}>
      {(c) => !c ? <><PageHeader title="العميل غير موجود" back={back} /></> : (
        <>
          <PageHeader title={c.name} back={back} description={<>{c.category} · أضيف في {date(c.created_at)} · آخر تعديل {date(c.updated_at)}</>}>
            <a className="btn" href={`tel:${c.phone}`}><Phone size={16} /><bdi dir="ltr">{c.phone}</bdi></a>
            <button type="button" className="btn" onClick={() => setDialog('edit')}><Pencil size={16} />تعديل</button>
            <button type="button" className="btn" onClick={() => setDialog('archive')}>{c.archived_at ? <><ArchiveRestore size={16} />استعادة</> : <><Archive size={16} />أرشفة</>}</button>
            {!c.archived_at && <button type="button" className="btn btn-primary" onClick={() => setDialog('invoice')}><Plus size={17} />فاتورة جديدة</button>}
          </PageHeader>
          {c.archived_at && <div className="banner banner-warn">هذا العميل مؤرشف. فواتيره ما زالت ضمن الإجماليات.</div>}
          <div className="stack">
            <section className="panel stats">
              <div><span>إجمالي الفواتير</span><strong><Money value={c.total_amount} /></strong></div>
              <div><span>المدفوع</span><strong><Money value={c.paid_amount} tone="paid" /></strong></div>
              <div><span>المتبقي</span><strong><Money value={c.remaining_amount} tone="due" /></strong></div>
            </section>
            <Panel title="الفواتير">
              <DataState query={invoices}>{({ rows, count }) => (
                <>{rows.length ? <InvoiceTable rows={rows} hideCustomer /> : <Empty title="لا توجد فواتير" />}<Pagination page={page} count={count} onPage={setPage} /></>
              )}</DataState>
            </Panel>
            <Panel title="آخر التعديلات">
              <DataState query={activity}>{({ rows }) => <ActivityList rows={rows} />}</DataState>
            </Panel>
          </div>
          {dialog === 'edit' && <CustomerForm customer={c} onClose={close} />}
          {dialog === 'invoice' && <NewInvoiceForm customer={c} onClose={close} />}
          {dialog === 'archive' && (
            <ConfirmDialog onClose={close}
              title={c.archived_at ? 'استعادة العميل' : 'أرشفة العميل'}
              text={c.archived_at ? `سيعود ${c.name} إلى قائمة العملاء.` : `سيُخفى ${c.name} من قائمة العملاء. فواتيره ومبالغه المتبقية تظل محسوبة، ويمكن استعادته في أي وقت.`}
              confirm={c.archived_at ? 'استعادة' : 'أرشفة'} success={c.archived_at ? 'تمت استعادة العميل' : 'تمت أرشفة العميل'}
              action={() => api.setCustomerArchived(c.id, !c.archived_at)} />
          )}
        </>
      )}
    </DataState>
  )
}

export function InvoicePage() {
  const { id = '' } = useParams()
  const [dialog, setDialog] = useState<'pay' | 'edit' | 'archive' | null>(null)
  const invoice = useQuery(`invoice:${id}`, () => api.getInvoice(id))
  const payments = useQuery(`invoice-payments:${id}`, () => api.invoicePayments(id))
  const activity = useQuery(`invoice-activity:${id}`, () => api.listActivity({ invoiceId: id }))
  const close = () => setDialog(null)
  const back = { to: '/invoices', label: 'الفواتير' }
  return (
    <DataState query={invoice}>
      {(i) => !i ? <PageHeader title="الفاتورة غير موجودة" back={back} /> : (
        <>
          <PageHeader title={`فاتورة ${i.invoice_number}`} back={back} description={<>تاريخ الفاتورة {date(i.invoice_date)} · أُنشئت {dateTime(i.created_at)}</>}>
            {!i.archived_at && <button type="button" className="btn" onClick={() => setDialog('edit')}><Pencil size={16} />تعديل</button>}
            <button type="button" className="btn" onClick={() => setDialog('archive')}>{i.archived_at ? <><ArchiveRestore size={16} />استعادة</> : <><Archive size={16} />أرشفة</>}</button>
            {!i.archived_at && i.remaining_amount > 0 && <button type="button" className="btn btn-primary" onClick={() => setDialog('pay')}><Plus size={17} />تسجيل دفعة</button>}
          </PageHeader>
          {i.archived_at && <div className="banner banner-warn">الفاتورة مؤرشفة ولا تدخل في الإجماليات.</div>}
          <div className="stack">
            <section className="balance panel">
              <div><span>المتبقي</span><strong className={i.remaining_amount > 0 ? 'due-text' : 'paid-text'}><Money value={i.remaining_amount} /></strong><StatusPill status={i.status} /></div>
              <div className="progress" role="img" aria-label="نسبة السداد"><i style={{ width: `${(i.paid_amount / i.total_amount) * 100}%` }} /></div>
              <dl>
                <div><dt>الإجمالي</dt><dd><Money value={i.total_amount} /></dd></div>
                <div><dt>المدفوع</dt><dd><Money value={i.paid_amount} tone="paid" /></dd></div>
                <div><dt>العميل</dt><dd><Link className="sub-link" to={`/customers/${i.customer_id}`}>{i.customer_name}</Link></dd></div>
                <div><dt>الهاتف</dt><dd><bdi dir="ltr">{i.customer_phone}</bdi></dd></div>
                <div><dt>الفئة</dt><dd>{i.category}</dd></div>
                <div><dt>عدد الدفعات</dt><dd>{num(i.payment_count)}</dd></div>
              </dl>
              {i.notes && <p className="notes">{i.notes}</p>}
            </section>
            <Panel title="الدفعات">
              <DataState query={payments}>{(rows) => rows.length ? (
                <ul className="rows">{rows.map((p) => <li key={p.id}><span>{dateTime(p.paid_at)}<small>{[p.method, p.note].filter(Boolean).join(' · ')}</small></span><Money value={p.amount} tone="paid" /></li>)}</ul>
              ) : <Empty title="لم تُسجل دفعات" />}</DataState>
            </Panel>
            <Panel title="سجل الفاتورة">
              <DataState query={activity}>{({ rows }) => <ActivityList rows={rows} />}</DataState>
            </Panel>
          </div>
          {dialog === 'pay' && <PaymentForm invoice={i} onClose={close} />}
          {dialog === 'edit' && <InvoiceForm invoice={i} onClose={close} />}
          {dialog === 'archive' && (
            <ConfirmDialog onClose={close}
              title={i.archived_at ? 'استعادة الفاتورة' : 'أرشفة الفاتورة'}
              text={i.archived_at ? 'ستعود الفاتورة ودفعاتها إلى الإجماليات.' : `ستُستبعد الفاتورة من الإجماليات، ومعها دفعاتها (${num(i.payment_count)}). لا يُحذف شيء ويمكن استعادتها.`}
              confirm={i.archived_at ? 'استعادة' : 'أرشفة'} success={i.archived_at ? 'تمت استعادة الفاتورة' : 'تمت أرشفة الفاتورة'}
              action={() => api.setInvoiceArchived(i.id, !i.archived_at)} />
          )}
        </>
      )}
    </DataState>
  )
}
