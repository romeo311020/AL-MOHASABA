import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useData, useQuery } from '../app/data'
import * as api from '../services/api'
import { dateTime, num } from '../domain/format'
import { DataState, Empty, Money, PageHeader, Panel } from '../components/ui'
import { ActivityList } from '../components/ActivityList'

const Chart = lazy(() => import('../components/CollectionsChart'))

export default function DashboardPage() {
  const query = useQuery('dashboard', api.dashboard)
  const { lastSync, syncFailed } = useData()
  return (
    <>
      <PageHeader title="لوحة التحكم" description={lastSync ? <>آخر تحديث ناجح: {dateTime(lastSync)}{syncFailed && ' — فشلت المحاولة الأخيرة'}</> : 'لم تُحمَّل البيانات بعد'}>
        <Link to="/new" className="btn btn-primary hide-mobile"><Plus size={18} />إضافة عميل وفاتورة</Link>
      </PageHeader>
      <DataState query={query}>
        {({ summary: s, categories, months, payments, activity }) => (
          <div className="stack">
            <section className="balance panel">
              <div><span>إجمالي المتبقي</span><strong className="due-text"><Money value={s.remaining_amount} /></strong></div>
              <div className="progress" role="img" aria-label="نسبة التحصيل"><i style={{ width: `${s.total_amount ? (s.paid_amount / s.total_amount) * 100 : 0}%` }} /></div>
              <dl>
                <div><dt>إجمالي الفواتير</dt><dd><Money value={s.total_amount} /></dd></div>
                <div><dt>إجمالي المدفوع</dt><dd><Money value={s.paid_amount} tone="paid" /></dd></div>
                <div><dt>عدد العملاء</dt><dd><Link to="/customers">{num(s.customer_count)}</Link></dd></div>
                <div><dt>عدد الفواتير</dt><dd><Link to="/invoices">{num(s.invoice_count)}</Link></dd></div>
              </dl>
              <div className="status-links">
                <Link to="/invoices?status=paid" className="pill pill-paid">مدفوع بالكامل: {num(s.paid_count)}</Link>
                <Link to="/invoices?status=partial" className="pill pill-partial">مدفوع جزئيًا: {num(s.partial_count)}</Link>
                <Link to="/invoices?status=unpaid" className="pill pill-unpaid">لم يتم الدفع: {num(s.unpaid_count)}</Link>
              </div>
            </section>
            <div className="columns">
              <Panel title="التحصيل الشهري">
                {months.length ? <Suspense fallback={<div className="chart" />}><Chart months={months} /></Suspense> : <Empty title="لا توجد دفعات بعد" />}
              </Panel>
              <Panel title="ملخص الفئات" action={<Link className="sub-link" to="/categories">التفاصيل</Link>}>
                <ul className="rows">
                  <li className="rows-head"><span>الفئة</span><span>العملاء</span><span>المتبقي</span></li>
                  {categories.map((c) => <li key={c.category}><Link to={`/categories?category=${encodeURIComponent(c.category)}`}>{c.category}</Link><span>{num(c.customer_count)}</span><Money value={c.remaining_amount} tone="due" /></li>)}
                </ul>
              </Panel>
              <Panel title="آخر الدفعات" action={<Link className="sub-link" to="/payments">عرض الكل</Link>}>
                {payments.length ? <ul className="rows">{payments.map((p) => <li key={p.id}><Link to={`/invoices/${p.invoice_id}`}>{p.customer_name}<small>{dateTime(p.paid_at)}</small></Link><Money value={p.amount} tone="paid" /></li>)}</ul> : <Empty title="لا توجد دفعات بعد" />}
              </Panel>
              <Panel title="آخر العمليات" action={<Link className="sub-link" to="/activity">عرض الكل</Link>}>
                {activity.length ? <ActivityList rows={activity} /> : <Empty title="لا توجد عمليات بعد" text="ابدأ بإضافة أول عميل وفاتورة."><Link to="/new" className="btn btn-primary">إضافة عميل وفاتورة</Link></Empty>}
              </Panel>
            </div>
          </div>
        )}
      </DataState>
    </>
  )
}
