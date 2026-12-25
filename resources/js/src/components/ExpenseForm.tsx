import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { businessApi, type LedgerEntry } from '../services/api'
import { useTenantStore } from '../store'
import { WriteLocationNotice } from './tenancy/WriteLocationNotice'
import { formatNaira } from '../utils/format'
import KeypadInput from './ui/KeypadInput'

export const EXPENSE_CATEGORIES = ['Transport', 'Supplies', 'Rent', 'Wages', 'Fuel', 'Repairs', 'Utilities', 'Other']

export function ExpenseForm({ onSaved }: { onSaved?: (entry: LedgerEntry) => void }) {
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const allLocations = useTenantStore((s) => !!s.context?.all_locations)

  const naira = amount ? parseFloat(amount) : 0

  const reset = () => {
    setLabel('')
    setAmount('')
    setCategory('')
    setNote('')
  }

  const submit = async () => {
    if (allLocations) { toast.error('Select one location to record an expense.'); return }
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
      reset()
      onSaved?.(data.entry)
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not record expense')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <WriteLocationNotice />
      <p className="text-secondary text-xs font-semibold tracking-wider mb-2">What did you spend on?</p>
      <input
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        placeholder="e.g. Market supplies"
        className="w-full surface-elevated rounded-2xl px-4 py-4 text-primary text-base font-semibold placeholder:text-muted focus:outline-none"
        autoFocus
      />

      <p className="mt-5 text-secondary text-xs font-semibold tracking-wider mb-2">Amount (₦)</p>
      <KeypadInput
        value={amount}
        onChange={setAmount}
        allowDecimal
        maxLength={9}
        keypadTitle="Amount (₦)"
        placeholder="0.00"
        className="w-full surface-elevated rounded-2xl px-4 py-4 text-primary text-lg font-bold focus:outline-none"
      />

      <p className="mt-5 text-secondary text-xs font-semibold tracking-wider mb-2">Category</p>
      <div className="flex flex-wrap gap-1.5">
        {EXPENSE_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(category === c ? '' : c)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
              category === c
                ? 'bg-coral-400/10 border-coral-400 text-coral-600'
                : 'surface-card text-muted'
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
        className="mt-5 w-full surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none"
      />

      <div className="mt-4 flex items-center justify-between surface-card rounded-2xl card-soft-sm p-4">
        <span className="text-secondary text-xs font-semibold uppercase tracking-wider">Total</span>
        <span className="text-coral-600 text-xl font-bold">{formatNaira(naira)}</span>
      </div>

      <button
        onClick={submit}
        disabled={saving || allLocations}
        className="mt-6 w-full bg-coral-600 text-white font-semibold py-4 rounded-2xl disabled:opacity-50"
      >
        {saving ? 'Recording…' : `Record expense${naira > 0 ? ` · ${formatNaira(naira)}` : ''}`}
      </button>
    </>
  )
}