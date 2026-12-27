// Arabic wording with Latin digits: clearer for money columns.
const LOCALE = 'ar-EG-u-nu-latn'
const TZ = 'Africa/Cairo'

const numberFmt = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 })
const moneyFmt = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 0, maximumFractionDigits: 2 })
const dateFmt = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ })
const dateTimeFmt = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: TZ })

export const num = (v: number) => numberFmt.format(v)
export const money = (v: number) => `${moneyFmt.format(v)} ج.م`
export const date = (v: string) => dateFmt.format(new Date(v.length === 10 ? `${v}T12:00:00Z` : v))
export const dateTime = (v: string | number | Date) => dateTimeFmt.format(new Date(v))
/** Today's calendar date in Cairo as YYYY-MM-DD. */
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date())
