import type { FeatureKey } from '../store'

export interface FeatureMeta {
  label: string
  eyebrow: string
  sub: string
  tintBg: string
  tintFg: string
}

// Single source of truth for how every feature is labelled, shown in the home
// grid, the shared FeaturePage hero and the notification bell deep links.
export const FEATURE_META: Record<FeatureKey, FeatureMeta> = {
  ledger: {
    label: 'Ledger',
    eyebrow: 'Business Health',
    sub: 'Income, expenses & withdrawals',
    tintBg: 'rgba(127, 119, 221, 0.14)',
    tintFg: '#AFA9EC',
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
    label: 'Insights',
    eyebrow: 'Business Health',
    sub: 'Reports, KPIs & export',
    tintBg: 'rgba(127, 119, 221, 0.14)',
    tintFg: '#AFA9EC',
  },
  goals: {
    label: 'Savings Goals',
    eyebrow: 'Savings',
    sub: 'Targets & auto-save',
    tintBg: 'rgba(29, 158, 117, 0.14)',
    tintFg: '#5DCAA5',
  },
  stats: {
    label: 'Stats',
    eyebrow: 'Savings',
    sub: 'Streaks & history',
    tintBg: 'rgba(186, 117, 23, 0.16)',
    tintFg: '#EF9F27',
  },
  history: {
    label: 'Transactions',
    eyebrow: 'Savings',
    sub: 'Deposits, saves & more',
    tintBg: 'rgba(127, 119, 221, 0.14)',
    tintFg: '#AFA9EC',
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
}

// Order shown in the Home "More" grid (and More-style lists).
// Stats (merged into Insights), Transactions (now the History tab) and
// Profile & Security (under Settings) are intentionally removed from Home
// but kept in FEATURE_META so existing deep links still resolve.
export const FEATURE_ORDER: FeatureKey[] = [
  'ledger',
  'inventory',
  'credit',
  'shield',
  'insights',
  'goals',
]