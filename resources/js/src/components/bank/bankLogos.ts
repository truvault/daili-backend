// Bank brand metadata keyed by bank code.
// Used to render a consistent, reliable bank "logo" (colored initial badge).
// To use real brand images later, add an entry to `logosByCode` (image URL)
// for a code — the BankLogo component will prefer it over the badge.

export interface BankMeta {
  label: string
  /** Short display name used for the badge / list. */
  short?: string
  /** Brand color used for the badge background. */
  color: string
}

const BASE = [
  ['Access Bank', '044', '#EB1923'],
  ['Access Bank (Diamond)', '063', '#D71920'],
  ['Citibank Nigeria', '023', '#0085CA'],
  ['Ecobank Nigeria', '050', '#0099CC'],
  ['Fidelity Bank', '070', '#1E3A8A'],
  ['First Bank of Nigeria', '011', '#007A33'],
  ['FCMB', '214', '#6A1B9A'],
  ['Globus Bank', '00103', '#1E40AF'],
  ['GTBank', '058', '#E51837'],
  ['Heritage Bank', '030', '#F7941D'],
  ['Jaiz Bank', '301', '#0E7A0D'],
  ['Keystone Bank', '082', '#ED1C24'],
  ['Kuda Bank', '50211', '#40196D'],
  ['Moniepoint MFB', '50515', '#075E54'],
  ['Opay', '999992', '#3E7BFA'],
  ['PalmPay', '999991', '#FF4F00'],
  ['Polaris Bank', '076', '#0072CE'],
  ['Providus Bank', '101', '#662D91'],
  ['Stanbic IBTC Bank', '221', '#00529B'],
  ['Standard Chartered', '068', '#047857'],
  ['Sterling Bank', '232', '#0E2A5E'],
  ['Suntrust Bank', '100', '#B71C1C'],
  ['Union Bank', '032', '#EA1D2D'],
  ['United Bank For Africa', '033', '#E30613'],
  ['Unity Bank', '215', '#00529B'],
  ['Wema Bank', '035', '#ED174F'],
  ['Zenith Bank', '057', '#C8102E'],
  ['Titan Trust Bank', '100059', '#C0392B'],
  ['Sparkle Microfinance Bank', '51310', '#F59E0B'],
  ['VFD Microfinance Bank', '56611', '#7C3AED'],
  ['Carbon', '56511', '#2DD4BF'],
  ['Fairmoney Microfinance Bank', '090286', '#22C55E'],
  ['Credence Microfinance Bank', '090129', '#0EA5E9'],
  ['FCMB Microfinance Bank', '090176', '#6A1B9A'],
] as const

export const bankLogos: Record<string, BankMeta> = Object.fromEntries(
  BASE.map(([label, code, color]) => [code as string, { label, color } as BankMeta])
)

/** Real brand logo images (bundled in public/banks), keyed by bank code. Prefer these when present. */
export const logosByCode: Record<string, string> = {
  '044': '/banks/044.png',
  '063': '/banks/063.png',
  '023': '/banks/023.png',
  '050': '/banks/050.png',
  '070': '/banks/070.png',
  '011': '/banks/011.png',
  '214': '/banks/214.png',
  '00103': '/banks/00103.png',
  '058': '/banks/058.png',
  '030': '/banks/030.png',
  '301': '/banks/301.png',
  '082': '/banks/082.png',
  '50211': '/banks/50211.png',
  '50515': '/banks/50515.png',
  '999992': '/banks/999992.png',
  '999991': '/banks/999991.png',
  '104': '/banks/104.png',
  '076': '/banks/076.png',
  '101': '/banks/101.png',
  '221': '/banks/221.png',
  '068': '/banks/068.png',
  '232': '/banks/232.png',
  '100': '/banks/100.png',
  '302': '/banks/302.png',
  '032': '/banks/032.png',
  '033': '/banks/033.png',
  '215': '/banks/215.png',
  '035': '/banks/035.png',
  '057': '/banks/057.png',
  '100059': '/banks/100059.png',
  '51310': '/banks/51310.png',
  '56611': '/banks/56611.png',
  '56511': '/banks/56511.png',
  '090286': '/banks/090286.png',
}

const COLOR_POOL = [
  '#1D4ED8', '#0F766E', '#B45309', '#7C3AED', '#BE185D',
  '#0369A1', '#15803D', '#C2410C', '#4338CA', '#0E7490',
]

export function bankColor(code: string): string {
  const meta = bankLogos[code]
  if (meta?.color) return meta.color
  let hash = 0
  for (const ch of code) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return COLOR_POOL[hash % COLOR_POOL.length]
}

export function bankInitials(bankName: string): string {
  const words = bankName.replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean)
  if (words.length === 0) return 'B'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

export function bankLabel(code: string, fallbackName?: string): string {
  return bankLogos[code]?.label ?? fallbackName ?? code
}
