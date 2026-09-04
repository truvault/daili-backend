// ============================================================
// src/screens/ScanScreen.tsx
// "Scan / Receive" — inbound collection via the user's Monnify
// virtual account. Request any amount; share your account number
// or QR-equivalent so customers can pay you. Credits arrive via
// Monnify webhook. Independent from Pay (outbound transfers).
// ============================================================
import React, { useEffect, useState } from 'react'
import { walletApi } from '../services/api'
import { useAuthStore } from '../store'
import { formatNaira, sanitizeDecimalInput } from '../utils/format'
import toast from 'react-hot-toast'

export default function ScanScreen() {
  const { user } = useAuthStore()
  const [virtualAccount, setVirtualAccount] = useState<{ account_number: string; account_name: string; bank_name: string } | null>(null)
  const [amount, setAmount] = useState('')
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  const load = () => {
    setLoading(true); setFailed(false)
    walletApi.get()
      .then(({ data }) => setVirtualAccount(data.virtual_account))
      .catch(() => { setFailed(true); toast.error('Could not load your account') })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const requested = amount && parseFloat(amount) > 0 ? parseFloat(amount) : 0

  const copy = async () => {
    if (!virtualAccount) return
    try {
      await navigator.clipboard.writeText(virtualAccount.account_number)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
      toast.success('Account number copied')
    } catch {
      toast.error('Could not copy')
    }
  }

  return (
    <div className="pb-6 px-4">
      <h1 className="pt-4 text-xl font-semibold text-primary">Scan / Receive</h1>
      <p className="text-xs text-muted mb-5">Get paid into your Daili account</p>

      {/* Amount request */}
      <div className="rounded-2xl border surface-border surface-card p-4">
        <p className="text-xs uppercase tracking-wider text-muted mb-2">Request amount (₦)</p>
        <div className="flex items-center gap-2 border surface-border rounded-2xl px-4 py-3">
          <span className="text-lg font-semibold text-primary">₦</span>
          <input
            value={amount}
            onChange={(e) => setAmount(sanitizeDecimalInput(e.target.value))}
            inputMode="decimal"
            aria-label="Request amount"
            placeholder="0.00"
            className="flex-1 bg-transparent text-2xl font-bold text-primary outline-none placeholder:text-muted"
          />
        </div>
        {requested > 0 && (
          <p className="mt-3 text-xs text-emerald-600 font-medium">
            Customer should pay {formatNaira(requested)} to the account below.
          </p>
        )}
      </div>

      {/* Account display */}
      <div className="mt-4 rounded-2xl overflow-hidden bg-gradient-to-br from-purple-500 via-purple-600 to-indigo-700 p-5 text-white relative">
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full" />
        <div className="relative">
          <p className="text-purple-200 text-[10px] uppercase tracking-wider">Deposit to · {virtualAccount?.bank_name || '—'}</p>
          <p className="text-2xl font-mono tracking-wider mt-1">{loading ? '·····' : virtualAccount?.account_number || '—'}</p>
          <p className="text-sm font-medium mt-1">{virtualAccount?.account_name || user?.full_name || ''}</p>
          {failed ? (
            <button
              onClick={load}
              className="mt-4 w-full rounded-xl bg-white/20 backdrop-blur px-4 py-3 text-sm font-semibold active:scale-[0.98] transition"
            >
              Retry loading account
            </button>
          ) : (
            <button
              onClick={copy}
              disabled={!virtualAccount}
              className="mt-4 w-full rounded-xl bg-white/20 backdrop-blur px-4 py-3 text-sm font-semibold disabled:opacity-40 active:scale-[0.98] transition"
            >
              {copied ? 'Copied ✓' : 'Copy account number'}
            </button>
          )}
        </div>
      </div>

      {/* How it works */}
      <div className="mt-5 rounded-2xl border surface-border surface-card p-4">
        <p className="text-sm font-semibold text-primary mb-2">How receiving works</p>
        <ul className="space-y-1.5 text-[12px] text-secondary">
          <li>1. Share your account number (or the requested amount).</li>
          <li>2. Customer transfers from any bank to your Daili wallet.</li>
          <li>3. Money credits your Daili wallet automatically.</li>
          <li>4. See it instantly in Activity and your balance.</li>
        </ul>
      </div>
    </div>
  )
}
