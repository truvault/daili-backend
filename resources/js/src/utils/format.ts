const NAIRA = '\u20A6'

export function formatNaira(n: number | null | undefined): string {
  if (n === null || n === undefined) return NAIRA + '0'
  return NAIRA + n.toLocaleString('en-NG', { maximumFractionDigits: 2 })
}

export function formatNairaFull(n: number | null | undefined): string {
  if (n === null || n === undefined) return NAIRA + '0'
  return NAIRA + n.toLocaleString('en-NG', { maximumFractionDigits: 2 })
}

/** Compact naira like ₦2.07M / ₦850K / ₦920 — for large headline figures. */
export function formatNairaCompact(n: number | null | undefined): string {
  if (n === null || n === undefined) return NAIRA + '0'
  const abs = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  const trimZeros = (v: number) => (Math.round(v * 100) / 100).toString().replace(/\.?0+$/, '')
  if (abs >= 1e9) return `${sign}${NAIRA}${trimZeros(abs / 1e9)}B`
  if (abs >= 1e6) return `${sign}${NAIRA}${trimZeros(abs / 1e6)}M`
  if (abs >= 1e3) return `${sign}${NAIRA}${trimZeros(abs / 1e3)}K`
  return formatNaira(n)
}

function trimZero(v: number): string {
  return (Math.round(v * 10) / 10).toString().replace(/\.0$/, '')
}

export function koboToNaira(k: number | null | undefined): number {
  return (k ?? 0) / 100
}

export function pdfText(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/\u20A6/g, 'NGN ')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E]/g, '')
}

export function sanitizeDecimalInput(v: string): string {
  const digits = v.replace(/[^0-9.]/g, '')
  const dot = digits.indexOf('.')
  if (dot === -1) return digits
  return digits.slice(0, dot + 1) + digits.slice(dot + 1).replace(/\./g, '')
}

export function formatDate(s: string | null): string {
  if (!s) return '—'
  return new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export function formatDateFull(s: string | null): string {
  if (!s) return '—'
  return new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(s: string | null): string {
  if (!s) return '—'
  const d = new Date(s)
  const date = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return `${date} · ${time}`
}

export function timeAgo(s: string): string {
  const then = new Date(s).getTime()
  const diff = Date.now() - then
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}
