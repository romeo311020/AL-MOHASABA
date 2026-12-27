const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩'
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹'

export const latinDigits = (s: string) =>
  s.replace(/[٠-٩۰-۹]/g, (d) => String(AR_DIGITS.includes(d) ? AR_DIGITS.indexOf(d) : FA_DIGITS.indexOf(d)))

/** Mirrors public.normalize_search in the database. */
export const normalizeSearch = (s: string) =>
  latinDigits(s.trim().toLowerCase()).replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')

/** Returns a number with at most 2 decimals, or null when the text is not a valid non-negative amount. */
export function parseAmount(input: string): number | null {
  const s = latinDigits(input).replace(/[\s,٬]/g, '').replace('٫', '.')
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(s)) return null
  return Number(s)
}

export const cleanPhone = (s: string) => latinDigits(s).replace(/[\s-]/g, '')
export const isPhone = (s: string) => /^01[0125]\d{8}$/.test(s)
