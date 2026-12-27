/** Fetching, refresh after writes, truthful sync state, and toasts. */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { toAppError, type AppError } from '../domain/errors'

interface DataContext {
  version: number
  refresh(): void
  lastSync: number | null
  syncFailed: boolean
  online: boolean
  report(ok: boolean): void
  notify(message: string): void
}
const Context = createContext<DataContext | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState(0)
  const [lastSync, setLastSync] = useState<number | null>(null)
  const [syncFailed, setSyncFailed] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const [toast, setToast] = useState('')

  const refresh = useCallback(() => setVersion((v) => v + 1), [])
  const report = useCallback((ok: boolean) => {
    setSyncFailed(!ok)
    if (ok) setLastSync(Date.now())
  }, [])

  useEffect(() => {
    const change = () => { setOnline(navigator.onLine); if (navigator.onLine) refresh() }
    const visible = () => { if (document.visibilityState === 'visible') refresh() }
    window.addEventListener('online', change)
    window.addEventListener('offline', change)
    document.addEventListener('visibilitychange', visible)
    return () => {
      window.removeEventListener('online', change)
      window.removeEventListener('offline', change)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [refresh])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 4000)
    return () => clearTimeout(t)
  }, [toast])

  return (
    <Context.Provider value={{ version, refresh, lastSync, syncFailed, online, report, notify: setToast }}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">{toast && <div className="toast">{toast}</div>}</div>
    </Context.Provider>
  )
}

export function useData() {
  const ctx = useContext(Context)
  if (!ctx) throw new Error('DataProvider missing')
  return ctx
}

export function useQuery<T>(key: string, load: () => Promise<T>) {
  const { version, report } = useData()
  const [state, setState] = useState<{ key: string; data?: T; error?: AppError }>({ key })
  const [nonce, setNonce] = useState(0)
  const loader = useRef(load)
  useEffect(() => { loader.current = load })

  useEffect(() => {
    let cancelled = false
    loader.current().then(
      (data) => { if (!cancelled) { setState({ key, data }); report(true) } },
      (e) => {
        if (cancelled) return
        report(false)
        // keep previously loaded data on screen, flagged by `error`
        setState((prev) => ({ key, data: prev.key === key ? prev.data : undefined, error: toAppError(e) }))
      },
    )
    return () => { cancelled = true }
  }, [key, version, nonce, report])

  const current = state.key === key
  return {
    data: state.data, // may be the previous page while the next one loads
    error: current ? state.error : undefined,
    loading: !current || (state.data === undefined && !state.error),
    reload: () => setNonce((n) => n + 1),
  }
}

/** Runs a write once at a time; a second tap while it is in flight is ignored. */
export function useSubmit() {
  const { refresh, notify } = useData()
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async <T,>(action: () => Promise<T>, success: string, done?: (result: T) => void) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setError('')
    try {
      const result = await action()
      notify(success)
      refresh()
      done?.(result)
    } catch (e) {
      const err = toAppError(e)
      setError(err.network ? `${err.message} لم يتأكد حفظ العملية؛ بياناتك ما زالت في النموذج.` : err.message)
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  return { submit, busy, error, setError }
}
