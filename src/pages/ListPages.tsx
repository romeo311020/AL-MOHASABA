import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useQuery } from '../app/data'
import * as api from '../services/api'
import { num } from '../domain/format'
import { DataState, Empty, Money, PageHeader, Pagination, Panel } from '../components/ui'
import { FilterBar, useFilters } from '../components/FilterBar'
import { CustomerTable, InvoiceTable, PaymentTable } from '../components/tables'
import { ActivityList } from '../components/ActivityList'
import { CATEGORIES, type Category } from '../domain/types'
import { Search } from 'lucide-react'

const filtering = (f: api.Filters) => Boolean(f.q || f.category || f.status || f.min || f.max || f.archived)

export function CustomersPage() {
  const { filters, set, key } = useFilters()
  const query = useQuery(`customers:${key}`, () => api.listCustomers(filters))
  return (
    <>
      <PageHeader title="العملاء"><Link to="/new" className="btn btn-primary"><Plus size={18} />إضافة عميل</Link></PageHeader>
      <Panel>
        <FilterBar sortable />
        <DataState query={query}>
          {({ rows, count }) => (
            <>
              {rows.length ? <CustomerTable rows={rows} /> : <Empty title={filtering(filters) ? 'لا توجد نتائج مطابقة' : 'لا يوجد عملاء بعد'} />}
              <Pagination page={filters.page!} count={count} onPage={(p) => set('page', String(p))} />
            </>
          )}
        </DataState>
      </Panel>
    </>
  )
}

export function InvoicesPage() {
  const { filters, set, key } = useFilters()
  const query = useQuery(`invoices:${key}`, () => api.listInvoices(filters))
  return (
    <>
      <PageHeader title="الفواتير"><Link to="/new?mode=existing" className="btn btn-primary"><Plus size={18} />فاتورة جديدة</Link></PageHeader>
      <Panel>
        <FilterBar />
        <DataState query={query}>
          {({ rows, count }) => (
            <>
              {rows.length ? <InvoiceTable rows={rows} /> : <Empty title={filtering(filters) ? 'لا توجد نتائج مطابقة' : 'لا توجد فواتير بعد'} />}
              <Pagination page={filters.page!} count={count} onPage={(p) => set('page', String(p))} />
            </>
          )}
        </DataState>
      </Panel>
    </>
  )
}

export function SearchPage() {
  const { filters, set, key } = useFilters()
  const customers = useQuery(`search-c:${key}`, () => api.listCustomers({ ...filters, page: 1 }))
  const invoices = useQuery(`search-i:${key}`, () => api.listInvoices(filters))
  return (
    <>
      <PageHeader title="البحث الشامل" description="بالاسم والهاتف ورقم الفاتورة والفئة وحالة الدفع والمبالغ." />
      <div className="stack">
        <Panel><FilterBar /></Panel>
        <Panel title="العملاء">
          <DataState query={customers}>{({ rows, count }) => rows.length
            ? <><CustomerTable rows={rows} />{count > rows.length && <Link className="sub-link" to={`/customers?${key}`}>عرض كل النتائج ({num(count)})</Link>}</>
            : <Empty title="لا يوجد عملاء مطابقون" />}</DataState>
        </Panel>
        <Panel title="الفواتير">
          <DataState query={invoices}>{({ rows, count }) => (
            <>
              {rows.length ? <InvoiceTable rows={rows} /> : <Empty title="لا توجد فواتير مطابقة" />}
              <Pagination page={filters.page!} count={count} onPage={(p) => set('page', String(p))} />
            </>
          )}</DataState>
        </Panel>
      </div>
    </>
  )
}

export function CategoriesPage() {
  const { filters, set, key } = useFilters()
  const selected = CATEGORIES.includes(filters.category as Category) ? (filters.category as Category) : null
  const summary = useQuery('categories', api.categorySummary)
  return (
    <>
      <PageHeader title="الفئات" description="اختر فئة لعرض عملائها." />
      <div className="stack">
        <DataState query={summary}>
          {(rows) => (
            <div className="category-grid">
              {rows.map((c) => (
                <button type="button" key={c.category} className="panel category-card" aria-pressed={selected === c.category} onClick={() => set('category', selected === c.category ? '' : c.category)}>
                  <strong>{c.category}</strong>
                  <small>{num(c.customer_count)} عميل · {num(c.invoice_count)} فاتورة</small>
                  <dl>
                    <div><dt>الإجمالي</dt><dd><Money value={c.total_amount} /></dd></div>
                    <div><dt>المدفوع</dt><dd><Money value={c.paid_amount} tone="paid" /></dd></div>
                    <div><dt>المتبقي</dt><dd><Money value={c.remaining_amount} tone="due" /></dd></div>
                  </dl>
                </button>
              ))}
            </div>
          )}
        </DataState>
        {selected && <CategoryCustomers key={selected} filters={filters} queryKey={key} onPage={(p) => set('page', String(p))} />}
      </div>
    </>
  )
}
function CategoryCustomers({ filters, queryKey, onPage }: { filters: api.Filters; queryKey: string; onPage(p: number): void }) {
  const query = useQuery(`category:${queryKey}`, () => api.listCustomers(filters))
  return (
    <Panel title={`عملاء ${filters.category}`}>
      <DataState query={query}>{({ rows, count }) => (
        <>
          {rows.length ? <CustomerTable rows={rows} /> : <Empty title="لا يوجد عملاء في هذه الفئة" />}
          <Pagination page={filters.page!} count={count} onPage={onPage} />
        </>
      )}</DataState>
    </Panel>
  )
}

export function PaymentsPage() {
  const { filters, set, key } = useFilters()
  const query = useQuery(`payments:${key}`, () => api.listPayments(filters.q!, filters.page!))
  return (
    <>
      <PageHeader title="سجل الدفعات" description="كل دفعة سجل مستقل ولا تُستبدل." />
      <Panel>
        <div className="filters"><div className="search"><Search size={18} aria-hidden="true" /><input type="search" value={filters.q} onChange={(e) => set('q', e.target.value)} placeholder="اسم العميل، رقم الفاتورة أو الملاحظة" aria-label="بحث في الدفعات" /></div></div>
        <DataState query={query}>{({ rows, count }) => (
          <>
            {rows.length ? <PaymentTable rows={rows} /> : <Empty title="لا توجد دفعات" />}
            <Pagination page={filters.page!} count={count} onPage={(p) => set('page', String(p))} />
          </>
        )}</DataState>
      </Panel>
    </>
  )
}

export function ActivityPage() {
  const [page, setPage] = useState(1)
  const query = useQuery(`activity:${page}`, () => api.listActivity({ page }))
  return (
    <>
      <PageHeader title="سجل العمليات والتعديلات" description="يُكتب تلقائيًا من قاعدة البيانات ولا يمكن تعديله من التطبيق." />
      <Panel>
        <DataState query={query}>{({ rows, count }) => (
          <>
            {rows.length ? <ActivityList rows={rows} /> : <Empty title="لا توجد عمليات بعد" />}
            <Pagination page={page} count={count} onPage={setPage} />
          </>
        )}</DataState>
      </Panel>
    </>
  )
}
