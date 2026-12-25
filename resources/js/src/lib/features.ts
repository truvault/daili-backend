import type { FeatureKey } from '../store'
import type { GlyphName } from '../components/FeatureGlyph'

export interface FeatureMeta {
  label: string
  eyebrow: string
  sub: string
  tintBg: string
  tintFg: string
  icon?: GlyphName
}

// Single source of truth for how every feature is labelled, shown in the home
// grid, the shared FeaturePage hero and the notification bell deep links.
export const FEATURE_META: Record<FeatureKey, FeatureMeta> = {
  vtu: {
    label: 'Buy Airtime / Data',
    eyebrow: 'Bills & Top-up',
    sub: 'Airtime & mobile data',
    tintBg: 'rgba(59, 130, 246, 0.14)',
    tintFg: '#60A5FA',
    icon: 'phone',
  },
  bills: {
    label: 'Pay Bills',
    eyebrow: 'Bills & Top-up',
    sub: 'Electricity & cable TV',
    tintBg: 'rgba(245, 158, 11, 0.14)',
    tintFg: '#FBBF24',
    icon: 'zap',
  },
  ledger: {
    label: 'Cashbook',
    eyebrow: 'Accounting',
    sub: 'Income, expenses & balances',
    tintBg: 'rgba(127, 119, 221, 0.14)',
    tintFg: '#AFA9EC',
    icon: 'ledger',
  },
  inventory: {
    label: 'Inventory',
    eyebrow: 'Business Health',
    sub: 'Products, stock & cost',
    tintBg: 'rgba(186, 117, 23, 0.16)',
    tintFg: '#EF9F27',
  },
  credit: {
    label: 'Credit Book',
    eyebrow: 'Business Health',
    sub: 'Debtors & repayments',
    tintBg: 'rgba(29, 158, 117, 0.14)',
    tintFg: '#5DCAA5',
  },
  shield: {
    label: 'Levy Shield',
    eyebrow: 'Business Health',
    sub: 'Levy receipts & protection',
    tintBg: 'rgba(216, 90, 48, 0.14)',
    tintFg: '#F0997B',
  },
  insights: {
    label: 'Performance',
    eyebrow: 'Business Intelligence',
    sub: 'KPIs, margins & reports',
    tintBg: 'rgba(127, 119, 221, 0.14)',
    tintFg: '#AFA9EC',
    icon: 'insights',
  },
  goals: {
    label: 'Savings Goals',
    eyebrow: 'Savings',
    sub: 'Targets & auto-save',
    tintBg: 'rgba(29, 158, 117, 0.14)',
    tintFg: '#5DCAA5',
    icon: 'piggy',
  },
  stats: {
    label: 'Stats',
    eyebrow: 'Savings',
    sub: 'Streaks & history',
    tintBg: 'rgba(186, 117, 23, 0.16)',
    tintFg: '#EF9F27',
    icon: 'piggy',
  },
  history: {
    label: 'Transactions',
    eyebrow: 'Savings',
    sub: 'Deposits, saves & more',
    tintBg: 'rgba(127, 119, 221, 0.14)',
    tintFg: '#AFA9EC',
    icon: 'piggy',
  },
  profile: {
    label: 'Profile & Security',
    eyebrow: 'Account',
    sub: 'PIN, 2FA & preferences',
    tintBg: 'rgba(127, 119, 221, 0.14)',
    tintFg: '#AFA9EC',
  },
  sale: {
    label: 'Add sale',
    eyebrow: 'Business Health',
    sub: 'Record a sale from your stock',
    tintBg: 'rgba(29, 158, 117, 0.14)',
    tintFg: '#5DCAA5',
  },
  expense: {
    label: 'Add expense',
    eyebrow: 'Business Health',
    sub: 'Record a business expense',
    tintBg: 'rgba(216, 90, 48, 0.14)',
    tintFg: '#F0997B',
  },
  expenses: {
    label: 'Expenses',
    eyebrow: 'Business Health',
    sub: 'Previous expenses & filters',
    tintBg: 'rgba(216, 90, 48, 0.14)',
    tintFg: '#F0997B',
    icon: 'expense',
  },
  locations: {
    label: 'Locations',
    eyebrow: 'Business Settings',
    sub: 'Branches, codes & access',
    tintBg: 'rgba(127, 119, 221, 0.14)',
    tintFg: '#AFA9EC',
  },
  team: {
    label: 'Team & access',
    eyebrow: 'Business Settings',
    sub: 'Staff roles & permissions',
    tintBg: 'rgba(29, 158, 117, 0.14)',
    tintFg: '#5DCAA5',
  },
  activity: {
    label: 'Employee activity',
    eyebrow: 'Business Settings',
    sub: 'Audit log of staff actions',
    tintBg: 'rgba(186, 117, 23, 0.14)',
    tintFg: '#EF9F27',
  },
  support: {
    label: 'Support',
    eyebrow: 'Help Center',
    sub: 'Tickets, FAQ & contact',
    tintBg: 'rgba(29, 158, 117, 0.14)',
    tintFg: '#5DCAA5',
    icon: 'support',
  },
  'support-inbox': {
    label: 'Support inbox',
    eyebrow: 'Support Operations',
    sub: 'Customer tickets, replies & status',
    tintBg: 'rgba(127, 119, 221, 0.14)',
    tintFg: '#AFA9EC',
    icon: 'support',
  },
}

// Order shown in the Home "More" grid (and More-style lists).
// Stats (merged into Insights), Transactions (now the History tab) and
// Profile & Security (under Settings) are intentionally removed from Home
// but kept in FEATURE_META so existing deep links still resolve.
export const FEATURE_ORDER: FeatureKey[] = [
  'vtu',
  'ledger',
  'inventory',
  'credit',
  'shield',
  'insights',
  'goals',
]