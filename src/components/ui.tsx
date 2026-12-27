import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, RefreshCw, X } from 'lucide-react'
import { STATUS_LABELS, type Status } from '../domain/types'
import { money, num } from '../domain/format'
import { PAGE_SIZE } from '../services/api'
import type { AppError } from '../domain/errors'

export function PageHeader({ title, description, back, children }: { title: string; description?: ReactNode; back?: { to: string; label: string }; children?: ReactNode }) {
  useEffect(() => { document.title = `${title} | المحاسبة` }, [title])
  return (
    <header className="page-header">
      <div>
        {back && <Link className="back-link" to={back.to}><ChevronRight size={16} />{back.label}</Link>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="header-actions">{children}</div>}
    </header>
  )
}

export function Panel({ title, action, children, className = '' }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel ${className}`}>
      {title && <div className="panel-heading"><h2>{title}</h2>{action}</div>}
      {children}
    </section>
  )
}

export const Money = ({ value, tone }: { value: number; tone?: 'paid' | 'due' }) =>
  <bdi className={`money ${tone === 'paid' ? 'paid-text' : tone === 'due' && value > 0 ? 'due-text' : ''}`}>{money(value)}</bdi>

export const StatusPill = ({ status }: { status: Status }) => <span className={`pill pill-${status}`}>{STATUS_LABELS[status]}</span>

export function Empty({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return <div className="empty"><strong>{title}</strong>{text && <p>{text}</p>}{children}</div>
}

/** Loading, failure and stale-data states around any query. */
export function DataState<T>({ query, children }: { query: { data?: T; error?: AppError; loading: boolean; reload(): void }; children: (data: T) => ReactNode }) {
  const retry = <button type="button" className="btn btn-small" onClick={query.reload}><RefreshCw size={15} />إعادة المحاولة</button>
  if (query.data === undefined) {
    return query.error
      ? <div className="empty" role="alert"><strong>تعذر تحميل البيانات</strong><p>{query.error.message}</p>{retry}</div>
      : <div className="skeleton" aria-busy="true"><span /><span /><span /><span className="sr-only">جارٍ التحميل</span></div>
  }
  return (
    <>
      {query.error && <div className="banner banner-error" role="alert">تعذر تحديث البيانات؛ المعروض آخر نسخة تم تحميلها. {retry}</div>}
      <div className={query.loading ? 'is-loading' : undefined} aria-busy={query.loading}>{children(query.data)}</div>
    </>
  )
}

export function Pagination({ page, count, onPage }: { page: number; count: number; onPage(p: number): void }) {
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE))
  return (
    <div className="pagination">
      <span>{num(count)} نتيجة</span>
      {(pages > 1 || page > 1) && (
        <div>
          <button type="button" className="icon-btn" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="الصفحة السابقة"><ChevronRight size={18} /></button>
          <span>{num(page)} من {num(pages)}</span>
          <button type="button" className="icon-btn" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="الصفحة التالية"><ChevronLeft size={18} /></button>
        </div>
      )}
    </div>
  )
}

/** Native <dialog>: focus trapping and Escape for free; bottom sheet on phones. */
export function Modal({ title, subtitle, onClose, busy, children }: { title: string; subtitle?: ReactNode; onClose(): void; busy?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog ref={ref} className="modal" aria-labelledby={id} onCancel={(e) => { e.preventDefault(); if (!busy) onClose() }}>
      <div className="modal-heading">
        <div><h2 id={id}>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
        <button type="button" className="icon-btn" onClick={onClose} disabled={busy} aria-label="إغلاق"><X size={20} /></button>
      </div>
      {children}
    </dialog>
  )
}

export function Field({ label, hint, error, wide, children }: { label: string; hint?: ReactNode; error?: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`field ${wide ? 'field-wide' : ''}`}>
      <span>{label}</span>
      {children}
      {error ? <small className="field-error" role="alert">{error}</small> : hint && <small>{hint}</small>}
    </label>
  )
}

export const FormError = ({ message }: { message: string }) =>
  message ? <div className="banner banner-error field-wide" role="alert">{message}</div> : null
