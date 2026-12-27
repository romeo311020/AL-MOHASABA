import { Link } from 'react-router-dom'
import { Archive, ArchiveRestore, CreditCard, FilePlus, Pencil, Tag, UserPlus } from 'lucide-react'
import type { Activity } from '../domain/types'
import { date, dateTime, money } from '../domain/format'

const ACTIONS: Record<string, [string, typeof Pencil]> = {
  customer_created: ['إضافة عميل', UserPlus],
  customer_updated: ['تعديل بيانات عميل', Pencil],
  category_changed: ['تغيير فئة', Tag],
  customer_archived: ['أرشفة عميل', Archive],
  customer_restored: ['استعادة عميل', ArchiveRestore],
  invoice_created: ['إنشاء فاتورة', FilePlus],
  invoice_updated: ['تعديل فاتورة', Pencil],
  invoice_archived: ['أرشفة فاتورة', Archive],
  invoice_restored: ['استعادة فاتورة', ArchiveRestore],
  payment_added: ['إضافة دفعة', CreditCard],
}
const FIELDS: Record<string, string> = {
  name: 'الاسم', phone: 'الهاتف', category: 'الفئة', total_amount: 'المبلغ', amount: 'المبلغ',
  invoice_date: 'تاريخ الفاتورة', notes: 'الملاحظات', method: 'الطريقة',
}
function value(key: string, v: unknown) {
  if (v === '' || v == null) return '—'
  if (key === 'amount' || key === 'total_amount') return money(Number(v))
  if (key === 'invoice_date') return date(String(v))
  return String(v)
}

export function ActivityList({ rows }: { rows: Activity[] }) {
  return (
    <ul className="feed">
      {rows.map((a) => {
        const [title, Icon] = ACTIONS[a.action] ?? [a.action, Pencil]
        const to = a.invoice_id ? `/invoices/${a.invoice_id}` : `/customers/${a.customer_id}`
        return (
          <li key={a.id}>
            <span className="feed-icon"><Icon size={17} /></span>
            <div>
              <strong>{title}</strong>
              <Link to={to} className="sub-link">{a.customer_name}{a.invoice_number && <> · <bdi dir="ltr">{a.invoice_number}</bdi></>}</Link>
              {Object.entries(a.new_values ?? {}).filter(([, v]) => a.old_values || v !== '').map(([k, v]) => (
                <p key={k}>
                  {FIELDS[k] ?? k}: {a.old_values && <><del>{value(k, a.old_values[k])}</del> ← </>}<bdi>{value(k, v)}</bdi>
                </p>
              ))}
              <time dateTime={a.created_at}>{dateTime(a.created_at)}</time>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
