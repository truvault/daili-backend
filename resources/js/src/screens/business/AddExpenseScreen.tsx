// ============================================================
// src/screens/business/AddExpenseScreen.tsx
// Full-page "Add expense" entry point (deep link `expense`).
// Shares the same ExpenseForm used by the Expenses list sheet.
// ============================================================
import React, { useState } from 'react'
import { motion } from 'framer-motion'
import type { LedgerEntry } from '../../services/api'
import { useUIStore } from '../../store'
import { FeaturePage } from '../../components/layout/FeaturePage'
import { ExpenseForm } from '../../components/ExpenseForm'
import { formatNaira, koboToNaira } from '../../utils/format'

export default function AddExpenseScreen() {
  const { goHome, openFeature } = useUIStore()
  const [lastEntry, setLastEntry] = useState<LedgerEntry | null>(null)

  return (
    <FeaturePage feature="expense">
      <div className="px-4 pt-4 pb-6 lg:mx-auto lg:max-w-5xl lg:px-8 lg:pt-8 lg:pb-10">
        {lastEntry ? (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="text-center py-10 lg:mx-auto lg:max-w-md lg:py-16">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-coral-400/15 text-coral-400">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 12.5l5 5L20 6.5" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-primary">Expense recorded</h2>
            <p className="text-muted text-sm mt-1">
              {lastEntry.label} · {formatNaira(koboToNaira(lastEntry.amount_kobo))}
            </p>
            <div className="mt-8 space-y-2">
              <button onClick={() => setLastEntry(null)} className="w-full bg-teal-600 text-white font-semibold py-3.5 rounded-2xl">
                Add another expense
              </button>
              <button onClick={goHome} className="w-full surface-elevated text-secondary font-semibold py-3.5 rounded-2xl">
                Done
              </button>
            </div>
          </motion.div>
        ) : (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-6">
            <div className="rounded-3xl border border-surface-border bg-surface-card p-4 card-soft lg:p-6">
              <ExpenseForm onSaved={setLastEntry} />
            </div>
            <aside className="hidden lg:sticky lg:top-6 lg:block lg:space-y-4">
              <div className="rounded-3xl border border-surface-border bg-surface-card p-5 card-soft">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Accounting note</p>
                <p className="mt-2 text-sm font-semibold text-primary">Every naira accounted for</p>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  Business expenses reduce net profit and cash flow. Owner withdrawals are tracked separately as equity distributions.
                </p>
              </div>
              <div className="rounded-3xl border border-surface-border bg-surface-card p-5 card-soft">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Quick checklist</p>
                <ul className="mt-3 space-y-2.5 text-xs text-secondary">
                  <li className="flex items-start gap-2"><span className="text-teal-500">✓</span> Pick the right expense category</li>
                  <li className="flex items-start gap-2"><span className="text-teal-500">✓</span> Add a short, searchable description</li>
                  <li className="flex items-start gap-2"><span className="text-teal-500">✓</span> Record the exact amount paid</li>
                </ul>
                <button
                  type="button"
                  onClick={() => openFeature('expenses')}
                  className="mt-4 w-full rounded-xl surface-elevated py-2.5 text-xs font-semibold text-secondary transition hover:bg-surface-hover"
                >
                  View all expenses
                </button>
              </div>
            </aside>
          </div>
        )}
      </div>
    </FeaturePage>
  )
}