const NAIRA = '\u20A6'

export function formatNaira(n: number | null | undefined): string {
  if (n === null || n === undefined) return NAIRA + '0'
  if (n >= 1_000_000) {
    const v = n / 1_000_000
    return NAIRA + trimZero(v) + 'm'
  }
  if (n >= 1_000) {
    const v = n / 1_000
    return NAIRA + trimZero(v) + 'k'
  }
  return NAIRA + n.toLocaleString('en-NG')
}

export function formatNairaFull(n: number | null | undefined): string {
  if (n === null || n === undefined) return NAIRA + '0'
  return NAIRA + n.toLocaleString('en-NG', { maximumFractionDigits: 2 })
}

function trimZero(v: number): string {
  return (Math.round(v * 10) / 10).toString().replace(/\.0$/, '')
}

export function koboToNaira(k: number | null | undefined): number {
  return (k ?? 0) / 100
}

export function sanitizeDecimalInput(v: string): string {
  const digits = v.replace(/[^0-9.]/g, '')
  const dot = digits.indexOf('.')
  if (dot === -1) return digits
  return digits.slice(0, dot + 1) + digits.slice(dot + 1).replace(/\./g, '')
}

export function formatDate(s: string | null): string {
  if (!s) return '—'
  return new Date(s).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })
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
