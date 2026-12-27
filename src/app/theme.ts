import { useState } from 'react'

export type Theme = 'light' | 'navy'
const KEY = 'mohasaba-theme' // a display preference only; no financial data is stored in the browser

export function useTheme() {
  const [theme, set] = useState<Theme>(() => (document.documentElement.dataset.theme === 'navy' ? 'navy' : 'light'))
  const setTheme = (t: Theme) => {
    document.documentElement.dataset.theme = t
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'navy' ? '#0b1628' : '#ffffff')
    try { localStorage.setItem(KEY, t) } catch { /* private mode: preference lasts for this visit */ }
    set(t)
  }
  return { theme, setTheme }
}
