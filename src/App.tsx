import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './app/auth'
import { DataProvider } from './app/data'
import { AppShell } from './components/AppShell'
import { Empty } from './components/ui'
import { configError } from './services/supabase'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import NewEntryPage from './pages/NewEntryPage'
import SettingsPage from './pages/SettingsPage'
import { CustomerPage, InvoicePage } from './pages/DetailPages'
import { ActivityPage, CategoriesPage, CustomersPage, InvoicesPage, PaymentsPage, SearchPage } from './pages/ListPages'

function Gate() {
  const { state, retry, signOut } = useAuth()
  if (state.status === 'loading') return <main className="center-screen" aria-busy="true"><p>جارٍ التحقق من الجلسة…</p></main>
  if (state.status === 'signed-out') return <LoginPage message={state.message} />
  if (state.status === 'error') {
    return (
      <main className="center-screen">
        <Empty title="تعذر التحقق من الصلاحية" text={state.message}>
          <button type="button" className="btn btn-primary" onClick={retry}>إعادة المحاولة</button>
          <button type="button" className="btn" onClick={() => void signOut()}>تسجيل الخروج</button>
        </Empty>
      </main>
    )
  }
  return (
    <DataProvider key={state.session.user.id}>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/login" element={<DashboardPage />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/customers/:id" element={<CustomerPage />} />
          <Route path="/new" element={<NewEntryPage />} />
          <Route path="/invoices" element={<InvoicesPage />} />
          <Route path="/invoices/:id" element={<InvoicePage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/activity" element={<ActivityPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Empty title="الصفحة غير موجودة"><Link to="/" className="btn">العودة للرئيسية</Link></Empty>} />
        </Routes>
      </AppShell>
    </DataProvider>
  )
}

export default function App() {
  if (configError) return <main className="center-screen"><Empty title="التطبيق يحتاج إلى إعداد" text={configError}><p>راجع قسم «إعداد Supabase» في README.</p></Empty></main>
  return <BrowserRouter><AuthProvider><Gate /></AuthProvider></BrowserRouter>
}
