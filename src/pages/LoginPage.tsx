import { useEffect, useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../app/auth'
import { Brand } from '../components/Logo'
import { Field, FormError } from '../components/ui'

export default function LoginPage({ message }: { message?: string }) {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { document.title = 'تسجيل الدخول | المحاسبة' }, [])
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password) return setError('أدخل البريد الإلكتروني وكلمة المرور.')
    setBusy(true)
    setError('')
    try {
      await signIn(email.trim(), password)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="center-screen">
      <div className="auth-card">
        <Brand />
        <h1>تسجيل الدخول</h1>
        <p className="muted">هذا التطبيق خاص بمالك الحساب فقط.</p>
        <form className="form-grid" onSubmit={submit} noValidate>
          <Field label="البريد الإلكتروني" wide><input type="email" dir="ltr" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <div className="field field-wide">
            <label htmlFor="password">كلمة المرور</label>
            <div className="password">
              <input id="password" dir="ltr" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
          </div>
          <FormError message={error || message || ''} />
          <button className="btn btn-primary field-wide" disabled={busy}>{busy ? 'جارٍ التحقق…' : 'دخول'}</button>
        </form>
      </div>
    </main>
  )
}
