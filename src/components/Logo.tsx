/** Mark: an "M" over an accountant's double underline, the sign of a final, balanced total. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="12" className="logo-tile" />
      <path d="M13 29V12.5l11 11 11-11V29" className="logo-m" />
      <path d="M13 34.5h22M13 39h22" className="logo-rule" />
    </svg>
  )
}
export function Brand() {
  return (
    <div className="brand">
      <LogoMark />
      <div><strong>المحاسبة</strong><small lang="en" dir="ltr">AL MOHASABA</small></div>
    </div>
  )
}
