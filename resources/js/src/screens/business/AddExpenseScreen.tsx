// ============================================================
// src/screens/business/AddExpenseScreen.tsx
// Clean, focused "Add expense" entry point reached from the Home
// quick action. No stats, no ledger list, no extra buttons — just
// describe the expense, set the amount and record it.
// Records a single business expense via the ledger.
// ============================================================
import React, { useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { businessApi, type LedgerEntry } from '../../services/api'
import { useUIStore } from '../../store'
import { FeaturePage } from '../../components/layout/FeaturePage'
import { formatNaira, koboToNaira } from '../../utils/format'

const QUICK_CATEGORIES = ['Transport', 'Supplies', 'Rent', 'Wages', 'Fuel', 'Repairs', 'Utilities', 'Other']

export default function AddExpenseScreen() {
  const { goHome } = useUIStore()
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [lastEntry, setLastEntry] = useState<LedgerEntry | null>(null)

  const naira = amount ? parseFloat(amount) : 0

  const submit = async () => {
    if (!label.trim()) { toast.error('Describe the expense'); return }
    if (!naira || naira <= 0) { toast.error('Enter a valid amount'); return }
    setSaving(true)
    try {
      const { data } = await businessApi.ledger.add({
        type: 'expense',
        entry_type: 'expense',
        label: label.trim(),
        amount: naira,
        category: category || undefined,
        note: note.trim() || undefined,
      })
      setLastEntry(data.entry)
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not record expense')
    } finally {
      setSaving(false)
    }
  }

  const reset = () => {
    setLabel('')
    setAmount('')
    setCategory('')
    setNote('')
    setLastEntry(null)
  }

  return (
    <FeaturePage feature="expense">
      <div className="px-4 pt-4 pb-6">
        {lastEntry ? (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="text-center py-10">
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
              <button onClick={reset} className="w-full bg-teal-600 text-white font-semibold py-3.5 rounded-2xl">
                Add another expense
              </button>
              <button onClick={goHome} className="w-full surface-elevated text-secondary font-semibold py-3.5 rounded-2xl">
                Done
              </button>
            </div>
          </motion.div>
        ) : (
          <>
            <p className="text-secondary text-xs font-semibold tracking-wider mb-2">What did you spend on?</p>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Market supplies"
              className="w-full surface-card border border-surface-border rounded-2xl px-4 py-4 text-primary text-base font-semibold placeholder:text-muted focus:border-coral-400 focus:outline-none"
              autoFocus
            />

            <p className="mt-5 text-secondary text-xs font-semibold tracking-wider mb-2">Amount (₦)</p>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              type="number"
              inputMode="decimal"
              placeholder="0.00"
              className="w-full surface-card border border-surface-border rounded-2xl px-4 py-4 text-primary text-lg font-bold focus:border-coral-400 focus:outline-none"
            />

            <p className="mt-5 text-secondary text-xs font-semibold tracking-wider mb-2">Category</p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_CATEGORIES.map((c) => (
                <button
                  key={c}
                  onClick={() => setCategory(category === c ? '' : c)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                    category === c
                      ? 'bg-coral-400/10 border-coral-400 text-coral-600'
                      : 'surface-card border-surface-border text-muted'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note (optional)"
              className="mt-5 w-full surface-card border border-surface-border rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:border-coral-400 focus:outline-none"
            />

            <div className="mt-4 flex items-center justify-between surface-card rounded-2xl border border-surface-border p-4">
              <span className="text-secondary text-xs font-semibold uppercase tracking-wider">Total</span>
              <span className="text-coral-600 text-xl font-bold">{formatNaira(naira)}</span>
            </div>

            <button
              onClick={submit}
              disabled={saving}
              className="mt-6 w-full bg-coral-600 text-white font-semibold py-4 rounded-2xl disabled:opacity-50"
            >
              {saving ? 'Recording…' : `Record expense${naira > 0 ? ` · ${formatNaira(naira)}` : ''}`}
            </button>
          </>
        )}
      </div>
    </FeaturePage>
  )
}
