// ============================================================
// src/screens/PayScreen.tsx
// "Pay / Send" — outbound money movement via Anchor.
//   pick bank → resolve beneficiary → amount + note → PIN → send.
// Independent from Scan (inbound collection).
// ============================================================
import React, { useEffect, useState } from 'react'
import { walletApi, type Bank, type ResolvedAccount } from '../services/api'
import { formatNaira } from '../utils/format'
import toast from 'react-hot-toast'
import { BankPicker } from '../components/bank/BankPicker'
import SavingsSheet from '../components/SavingsSheet'
import KeypadInput from '../components/ui/KeypadInput'

type Step = 'beneficiary' | 'amount' | 'pin'

interface Beneficiary {
  account_name: string
  account_number: string
  bank_code: string
  bank_name: string
}

export default function PayScreen() {
  const [mode, setMode] = useState<'bank' | 'daili'>('bank')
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
    <div className="pb-6 px-4 lg:mx-auto lg:max-w-6xl lg:px-8 lg:pb-10 lg:pt-8 lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-6">
      <div className="lg:col-span-1">
      <div className="flex items-center justify-between pt-4 lg:pt-0">
        <h1 className="text-xl font-semibold text-primary lg:text-2xl">Pay / Send</h1>
        <button onClick={back} className={`text-sm font-medium text-purple-400 ${step === 'beneficiary' ? 'invisible' : ''}`}>Back</button>
      </div>
      <p className="text-xs text-muted mb-4">Send money out instantly</p>

      {/* Send target toggle: bank or Daili user */}
      <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl surface-card card-soft-sm p-1">
        {(['bank', 'daili'] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`rounded-xl py-2.5 text-xs font-semibold transition ${
              mode === m ? 'bg-purple-400 text-white' : 'text-secondary'
            }`}
          >
            {m === 'bank' ? '🏦 Bank transfer' : '👤 Daili user'}
          </button>
        ))}
      </div>

      {mode === 'bank' ? (
        <BankFlowStep
          step={step}
          banks={banks}
          banksLoading={banksLoading}
          accountNumber={accountNumber}
          setAccountNumber={setAccountNumber}
          bankCode={bankCode}
          setBankCode={setBankCode}
          resolved={resolved}
          amount={amount}
          setAmount={setAmount}
          pin={pin}
          setPin={setPin}
          loading={loading}
          resolve={resolve}
          confirmAmount={confirmAmount}
          send={send}
        />
      ) : (
        <SavingsSheet initialTab="send" onClose={() => setMode('bank')} />
      )}
      </div>

      <aside className="hidden lg:sticky lg:top-6 lg:block lg:space-y-4">
        <div className="rounded-3xl border border-surface-border bg-surface-card p-5 card-soft">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Transfer rails</p>
          <p className="mt-2 text-sm font-semibold text-primary">Instant bank settlement</p>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            Bank transfers are resolved before you confirm, so you always see the beneficiary name prior to authorising with your PIN.
          </p>
        </div>
        <div className="rounded-3xl border border-surface-border bg-surface-card p-5 card-soft">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Before you send</p>
          <ul className="mt-3 space-y-2.5 text-xs text-secondary">
            <li className="flex items-start gap-2"><span className="text-teal-500">✓</span> Verify account number and bank</li>
            <li className="flex items-start gap-2"><span className="text-teal-500">✓</span> Confirm the exact amount</li>
            <li className="flex items-start gap-2"><span className="text-teal-500">✓</span> Keep your 6-digit PIN private</li>
          </ul>
        </div>
      </aside>
    </div>
  )
}

function BankFlowStep({
  step,
  banks,
  banksLoading,
  accountNumber,
  setAccountNumber,
  bankCode,
  setBankCode,
  resolved,
  amount,
  setAmount,
  pin,
  setPin,
  loading,
  resolve,
  confirmAmount,
  send,
}: {
  step: Step
  banks: Bank[]
  banksLoading: boolean
  accountNumber: string
  setAccountNumber: (v: string) => void
  bankCode: string
  setBankCode: (v: string) => void
  resolved: ResolvedAccount | null
  amount: string
  setAmount: (v: string) => void
  pin: string
  setPin: (v: string) => void
  loading: boolean
  resolve: () => void
  confirmAmount: () => void
  send: () => void
}) {
  return (
    <>
      {step === 'beneficiary' && (
        <div className="rounded-2xl surface-card card-soft p-4 space-y-3 lg:p-6">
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
            <KeypadInput
              value={accountNumber}
              onChange={setAccountNumber}
              maxLength={10}
              keypadTitle="Account number"
              placeholder="0123456789"
              className="w-full mt-1 rounded-xl bg-surface-elevated px-3 py-3 text-sm text-primary outline-none placeholder:text-muted"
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
        <div className="rounded-2xl surface-card card-soft p-4 lg:p-6">
          <div className="flex items-center gap-3 pb-3 border-b surface-border mb-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-400/15 text-lg">🏦</span>
            <div>
              <p className="text-sm font-semibold text-primary">{resolved.account_name}</p>
              <p className="text-[11px] text-muted">{resolved.bank_name} · {resolved.account_number}</p>
            </div>
          </div>
          <label className="text-xs uppercase tracking-wider text-muted">Amount (₦)</label>
          <div className="mt-1 flex items-center gap-2 rounded-xl bg-surface-elevated px-3 py-2">
            <span className="font-semibold">₦</span>
            <KeypadInput
              value={amount}
              onChange={setAmount}
              allowDecimal
              maxLength={9}
              keypadTitle="Amount"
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
        <div className="rounded-2xl surface-card card-soft p-5 text-center lg:p-7">
          <p className="text-2xl font-bold text-primary">{formatNaira(parseFloat(amount) || 0)}</p>
          <p className="text-xs text-muted mb-1">to {resolved.account_name}</p>
          <p className="text-sm font-semibold text-primary mb-4">Enter your PIN to confirm</p>
          <KeypadInput
            value={pin}
            onChange={setPin}
            maxLength={6}
            keypadTitle="Enter 6-digit PIN"
            type="password"
            placeholder="••••••"
            className="w-40 rounded-xl bg-surface-elevated px-3 py-3 text-center text-2xl font-bold tracking-widest text-primary outline-none placeholder:text-muted"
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
    </>
  )
}
