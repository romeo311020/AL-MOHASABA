/** Responsive lists: real tables when there is room, cards when there is not (CSS container query). */
import { Link } from 'react-router-dom'
import type { CustomerBalance, Invoice, Payment } from '../domain/types'
import { date, dateTime, num } from '../domain/format'
import { Money, StatusPill } from './ui'

export function InvoiceTable({ rows, hideCustomer }: { rows: Invoice[]; hideCustomer?: boolean }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>رقم الفاتورة</th>{!hideCustomer && <><th>العميل</th><th>الفئة</th></>}<th>التاريخ</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th><th>الحالة</th></tr></thead>
        <tbody>
          {rows.map((i) => (
            <tr key={i.id}>
              <td className="cell-title"><Link className="row-link" to={`/invoices/${i.id}`}><bdi dir="ltr">{i.invoice_number}</bdi></Link></td>
              {!hideCustomer && <><td data-label="العميل"><Link to={`/customers/${i.customer_id}`} className="sub-link">{i.customer_name}</Link></td><td data-label="الفئة">{i.category}</td></>}
              <td data-label="التاريخ">{date(i.invoice_date)}</td>
              <td data-label="الإجمالي"><Money value={i.total_amount} /></td>
              <td data-label="المدفوع"><Money value={i.paid_amount} tone="paid" /></td>
              <td data-label="المتبقي"><Money value={i.remaining_amount} tone="due" /></td>
              <td className="cell-status"><StatusPill status={i.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function CustomerTable({ rows }: { rows: CustomerBalance[] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>العميل</th><th>الهاتف</th><th>الفئة</th><th>الفواتير</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th><th>الحالة</th></tr></thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.id}>
              <td className="cell-title"><Link className="row-link" to={`/customers/${c.id}`}>{c.name}</Link></td>
              <td data-label="الهاتف"><bdi dir="ltr">{c.phone}</bdi></td>
              <td data-label="الفئة">{c.category}</td>
              <td data-label="الفواتير">{num(c.invoice_count)}</td>
              <td data-label="الإجمالي"><Money value={c.total_amount} /></td>
              <td data-label="المدفوع"><Money value={c.paid_amount} tone="paid" /></td>
              <td data-label="المتبقي"><Money value={c.remaining_amount} tone="due" /></td>
              <td className="cell-status"><StatusPill status={c.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function PaymentTable({ rows }: { rows: Payment[] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>العميل</th><th>رقم الفاتورة</th><th>المبلغ</th><th>التاريخ والوقت</th><th>الطريقة</th><th>ملاحظة</th></tr></thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td className="cell-title"><Link className="row-link" to={`/invoices/${p.invoice_id}`}>{p.customer_name}</Link></td>
              <td data-label="الفاتورة"><bdi dir="ltr">{p.invoice_number}</bdi>{p.invoice_archived_at && <span className="tag">مؤرشفة</span>}</td>
              <td data-label="المبلغ"><Money value={p.amount} tone="paid" /></td>
              <td data-label="الوقت">{dateTime(p.paid_at)}</td>
              <td data-label="الطريقة">{p.method || '—'}</td>
              <td data-label="ملاحظة">{p.note || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
