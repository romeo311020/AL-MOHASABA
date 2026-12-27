import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal } from 'lucide-react'
import { CATEGORIES, STATUS_LABELS, type Category, type Status } from '../domain/types'
import type { CustomerSort, Filters } from '../services/api'
import { Field } from './ui'

/** Filters live in the URL, so Back and reload keep them. */
export function useFilters() {
  const [params, setParams] = useSearchParams()
  const get = (k: string) => params.get(k) ?? ''
  const filters: Filters & { sort: CustomerSort } = {
    q: get('q'),
    category: get('category') as Category | '',
    status: get('status') as Status | '',
    archived: get('archived') === '1',
    amountField: (get('field') || 'total_amount') as Filters['amountField'],
    min: get('min'),
    max: get('max'),
    sort: (get('sort') || 'new') as CustomerSort,
    page: Math.max(1, Number(get('page')) || 1),
  }
  const set = (key: string, value: string) => setParams((prev) => {
    const next = new URLSearchParams(prev)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    return next
  }, { replace: true })
  return { filters, set, key: params.toString() }
}

export function FilterBar({ sortable, archivable = true }: { sortable?: boolean; archivable?: boolean }) {
  const { filters, set } = useFilters()
  const active = [filters.category, filters.status, filters.min, filters.max, filters.archived].filter(Boolean).length
  const [open, setOpen] = useState(active > 0)
  return (
    <div className="filters">
      <div className="filters-main">
        <div className="search"><Search size={18} aria-hidden="true" /><input type="search" value={filters.q} onChange={(e) => set('q', e.target.value)} placeholder="اسم، هاتف، رقم فاتورة أو مبلغ" aria-label="بحث" /></div>
        <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen(!open)}><SlidersHorizontal size={17} />تصفية{active > 0 && <span className="count">{active}</span>}</button>
      </div>
      {open && (
        <div className="filters-grid">
          <Field label="الفئة"><select value={filters.category} onChange={(e) => set('category', e.target.value)}><option value="">كل الفئات</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="حالة الدفع"><select value={filters.status} onChange={(e) => set('status', e.target.value)}><option value="">كل الحالات</option>{(['paid', 'partial', 'unpaid'] as const).map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}</select></Field>
          <Field label="نطاق المبلغ على"><select value={filters.amountField} onChange={(e) => set('field', e.target.value)}><option value="total_amount">الإجمالي</option><option value="paid_amount">المدفوع</option><option value="remaining_amount">المتبقي</option></select></Field>
          <Field label="من"><input className="num-input" inputMode="decimal" value={filters.min} onChange={(e) => set('min', e.target.value)} /></Field>
          <Field label="إلى"><input className="num-input" inputMode="decimal" value={filters.max} onChange={(e) => set('max', e.target.value)} /></Field>
          {sortable && <Field label="الترتيب"><select value={filters.sort} onChange={(e) => set('sort', e.target.value)}><option value="new">الأحدث</option><option value="name">الاسم</option><option value="remaining">الأعلى متبقيًا</option></select></Field>}
          {archivable && <label className="check"><input type="checkbox" checked={filters.archived} onChange={(e) => set('archived', e.target.checked ? '1' : '')} />عرض المؤرشف فقط</label>}
        </div>
      )}
    </div>
  )
}
