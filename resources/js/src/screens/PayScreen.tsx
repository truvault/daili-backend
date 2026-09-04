// ============================================================
// src/screens/PayScreen.tsx
// "Pay / Send" — outbound money movement via Monnify disbursement.
//   pick bank → resolve beneficiary → amount + note → PIN → send.
// Independent from Scan (inbound collection).
// ============================================================
import React, { useEffect, useState } from 'react'
import { walletApi, type Bank, type ResolvedAccount } from '../services/api'
import { formatNaira, sanitizeDecimalInput } from '../utils/format'
import toast from 'react-hot-toast'
import { BankPicker } from '../components/bank/BankPicker'

type Step = 'beneficiary' | 'amount' | 'pin'

interface Beneficiary {
  account_name: string
  account_number: string
  bank_code: string
  bank_name: string
}

export default function PayScreen() {
  const [banks, setBanks] = useState<Bank[]>([])
  const [banksLoading, setBanksLoading] = useState(true)
  const [step, setStep] = useState<Step>('beneficiary')
  const [accountNumber, setAccountNumber] = useState('')
  const [bankCode, setBankCode] = useState('')
  const [resolved, setResolved] = useState<ResolvedAccount | null>(null)
  const [amount, setAmount] = useState('')
  const [pin, setPin] = useState('')
  const [loading, setLoading] = useState(false)

  const loadBanks = () => {
    setBanksLoading(true)
    walletApi.banks()
      .then(({ data }) => setBanks(data.banks || []))
      .catch(() => toast.error('Could not load banks'))
      .finally(() => setBanksLoading(false))
  }

  useEffect(() => {
    loadBanks()
  }, [])

  const resolve = async () => {
    if (accountNumber.trim().length !== 10) { toast.error('Enter a valid 10-digit account number'); return }
    if (!bankCode) { toast.error('Select a bank'); return }
    setLoading(true)
    try {
      const { data } = await walletApi.resolve(accountNumber.trim(), bankCode)
      setResolved(data)
      setStep('amount')
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not verify account')
    } finally { setLoading(false) }
  }

  const confirmAmount = async () => {
    const amt = parseFloat(amount)
    if (!amt || amt <= 0) { toast.error('Enter a valid amount'); return }
    setStep('pin')
  }

  const send = async () => {
    if (pin.length !== 6) { toast.error('Enter your 6-digit PIN'); return }
    if (!resolved) return
    setLoading(true)
    try {
      await walletApi.withdraw(parseFloat(amount), pin, {
        source: 'wallet',
        account_number: resolved.account_number,
        bank_code: resolved.bank_code,
        account_name: resolved.account_name,
        purpose: 'Bank transfer',
        terms_accepted: true,
      })
      toast.success('Transfer successful!')
      // reset
      setStep('beneficiary'); setAccountNumber(''); setPin(''); setAmount(''); setResolved(null)
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Transfer failed')
    } finally { setLoading(false) }
  }

  const back = () => {
    if (step === 'amount') { setStep('beneficiary'); setResolved(null) }
    else if (step === 'pin') setStep('amount')
    else setStep('beneficiary')
  }

  return (
    <div className="pb-6 px-4">
      <div className="flex items-center justify-between pt-4">
        <h1 className="text-xl font-semibold text-primary">Pay / Send</h1>
        <button onClick={back} className={`text-sm font-medium text-purple-400 ${step === 'beneficiary' ? 'invisible' : ''}`}>Back</button>
      </div>
      <p className="text-xs text-muted mb-5">Send money out instantly</p>

      {step === 'beneficiary' && (
        <div className="rounded-2xl border surface-border surface-card p-4 space-y-3">
          <div>
            <label className="text-xs uppercase tracking-wider text-muted">Beneficiary bank</label>
            <div className="mt-1">
              <BankPicker
                banks={banks}
                loading={banksLoading}
                selectedCode={bankCode}
                onSelect={(b) => setBankCode(b.code)}
                placeholder="Select bank"
              />
            </div>
          </div>
          <div>
            <label className="text-xs uppercase tracking-wider text-muted">Account number</label>
            <input
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
              inputMode="numeric"
              placeholder="0123456789"
              className="w-full mt-1 rounded-xl border surface-border bg-transparent px-3 py-3 text-sm text-primary outline-none placeholder:text-muted"
            />
          </div>
          <button
            onClick={resolve}
            disabled={loading}
            className="w-full rounded-xl bg-purple-400 py-3.5 text-sm font-semibold text-white disabled:opacity-50 active:scale-[0.98] transition"
          >
            {loading ? 'Verifying...' : 'Verify account'}
          </button>
        </div>
      )}

      {step === 'amount' && resolved && (
        <div className="rounded-2xl border surface-border surface-card p-4">
          <div className="flex items-center gap-3 pb-3 border-b surface-border mb-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-lg">🏦</span>
            <div>
              <p className="text-sm font-semibold text-primary">{resolved.account_name}</p>
              <p className="text-[11px] text-muted">{resolved.bank_name} · {resolved.account_number}</p>
            </div>
          </div>
          <label className="text-xs uppercase tracking-wider text-muted">Amount (₦)</label>
          <div className="mt-1 flex items-center gap-2 rounded-xl border surface-border px-3 py-2">
            <span className="font-semibold">₦</span>
            <input
              value={amount}
              onChange={(e) => setAmount(sanitizeDecimalInput(e.target.value))}
              inputMode="decimal"
              autoFocus
              placeholder="0.00"
              className="flex-1 bg-transparent text-xl font-bold text-primary outline-none placeholder:text-muted"
            />
          </div>
          <button
            onClick={confirmAmount}
            className="mt-4 w-full rounded-xl bg-purple-400 py-3.5 text-sm font-semibold text-white active:scale-[0.98] transition"
          >
            Continue
          </button>
        </div>
      )}

      {step === 'pin' && resolved && (
        <div className="rounded-2xl border surface-border surface-card p-5 text-center">
          <p className="text-2xl font-bold text-primary">{formatNaira(parseFloat(amount) || 0)}</p>
          <p className="text-xs text-muted mb-1">to {resolved.account_name}</p>
          <p className="text-sm font-semibold text-primary mb-4">Enter your PIN to confirm</p>
          <input
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
            inputMode="numeric"
            autoFocus
            type="password"
            placeholder="••••••"
            className="w-40 rounded-xl border surface-border bg-transparent px-3 py-3 text-center text-2xl font-bold tracking-widest text-primary outline-none placeholder:text-muted"
          />
          <button
            onClick={send}
            disabled={loading || pin.length !== 6}
            className="mt-4 w-full rounded-xl bg-purple-400 py-3.5 text-sm font-semibold text-white disabled:opacity-50 active:scale-[0.98] transition"
          >
            {loading ? 'Sending...' : 'Send money'}
          </button>
        </div>
      )}
    </div>
  )
}
