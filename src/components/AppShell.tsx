import { useState, type FormEvent, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Activity, CreditCard, FileText, LayoutDashboard, LogOut, Menu, Plus, Search, Settings, Tag, Users } from 'lucide-react'
import { useAuth } from '../app/auth'
import { useData } from '../app/data'
import { Brand, LogoMark } from './Logo'
import { Modal } from './ui'

const NAV = [
  { to: '/', label: 'لوحة التحكم', short: 'الرئيسية', icon: LayoutDashboard },
  { to: '/customers', label: 'العملاء', icon: Users },
  { to: '/invoices', label: 'الفواتير', icon: FileText },
  { to: '/categories', label: 'الفئات', icon: Tag },
  { to: '/payments', label: 'سجل الدفعات', icon: CreditCard },
  { to: '/activity', label: 'سجل العمليات', icon: Activity },
  { to: '/settings', label: 'الإعدادات', icon: Settings },
]

const Item = ({ to, label, icon: Icon, onClick }: (typeof NAV)[number] & { onClick?: () => void }) =>
  <NavLink to={to} end={to === '/'} className="nav-link" onClick={onClick}><Icon size={20} /><span>{label}</span></NavLink>

export function AppShell({ children }: { children: ReactNode }) {
  const [more, setMore] = useState(false)
  const [q, setQ] = useState('')
  const { signOut } = useAuth()
  const { online, syncFailed } = useData()
  const navigate = useNavigate()
  const location = useLocation()
  const search = (e: FormEvent) => {
    e.preventDefault()
    navigate(`/search?q=${encodeURIComponent(q.trim())}`)
    setQ('')
  }
  return (
    <div className="shell">
      <a href="#main" className="skip-link">تخطَّ إلى المحتوى</a>
      <aside className="sidebar">
        <Brand />
        <NavLink to="/new" className="btn btn-primary"><Plus size={18} />عملية جديدة</NavLink>
        <nav aria-label="القائمة الرئيسية">{NAV.map((n) => <Item key={n.to} {...n} />)}</nav>
        <button type="button" className="nav-link sidebar-logout" onClick={() => void signOut()}><LogOut size={20} /><span>تسجيل الخروج</span></button>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <NavLink to="/" className="topbar-logo" aria-label="الرئيسية"><LogoMark size={34} /></NavLink>
          <form className="search" role="search" onSubmit={search}>
            <Search size={18} aria-hidden="true" />
            <input type="search" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث شامل…" aria-label="بحث شامل" />
            <button type="submit" className="btn btn-small">بحث</button>
          </form>
        </header>
        {!online && <div className="banner banner-error" role="alert">لا يوجد اتصال بالإنترنت. لن تُحفظ أي عملية حتى يعود الاتصال.</div>}
        {online && syncFailed && <div className="banner banner-warn" role="status">فشل آخر تحديث للبيانات.</div>}
        <main id="main" key={location.pathname}>{children}</main>
      </div>
      <nav className="tabbar" aria-label="التنقل">
        <Item {...NAV[0]} label={NAV[0].short!} />
        <Item {...NAV[1]} />
        <NavLink to="/new" className="nav-link tab-add"><span className="tab-plus"><Plus size={22} /></span><span>إضافة</span></NavLink>
        <Item {...NAV[2]} />
        <button type="button" className="nav-link" onClick={() => setMore(true)}><Menu size={20} /><span>المزيد</span></button>
      </nav>
      {more && (
        <Modal title="المزيد" onClose={() => setMore(false)}>
          <nav className="more-nav">
            {NAV.slice(3).map((n) => <Item key={n.to} {...n} onClick={() => setMore(false)} />)}
            <button type="button" className="nav-link" onClick={() => void signOut()}><LogOut size={20} /><span>تسجيل الخروج</span></button>
          </nav>
        </Modal>
      )}
    </div>
  )
}
