export function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// The previous prototype kept its data under this key. It is only ever read, never deleted.
const LEGACY_KEY = 'al-mohasaba-demo-data-v1'
const DEMO_ID = /^[cipa][1-9]$/

export function readLegacy(): { raw: string; userRecords: number | null } | null {
  try {
    const raw = localStorage.getItem(LEGACY_KEY)
    if (!raw) return null
    try {
      const data = JSON.parse(raw) as Record<string, { id: string }[]>
      const userRecords = ['customers', 'invoices', 'payments']
        .flatMap((k) => data[k] ?? []).filter((r) => !DEMO_ID.test(r.id)).length
      return { raw, userRecords }
    } catch {
      return { raw, userRecords: null }
    }
  } catch {
    return null
  }
}
