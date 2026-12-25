// ============================================================
// src/components/SavingsSheet.tsx
// Savings money-movement sheet: SAVE (wallet → savings),
// WITHDRAW (savings/goal → main wallet) and SEND (P2P to another
// Daili user via phone/email). Goal withdrawals carry the lock fee
// (standard 1% / soft 1.5% / hard 5% early) and general savings outflows
// carry the standard 1% fee, shown as a live preview.
// ============================================================
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { X, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react'
import { autoSaveApi, goalsApi, walletApi, type ResolvedUser, type SavingsGoal, type Wallet } from '../services/api'
import { useDashboardStore } from '../store'
import { useKycStore } from './KycGate'
import { formatNaira } from '../utils/format'
import toast from 'react-hot-toast'
import KeypadInput from './ui/KeypadInput'

export type SavingsSheetTab = 'save' | 'withdraw' | 'send'
type MoneySource = 'wallet' | 'saved' | 'goal'

interface Props {
  initialTab?: SavingsSheetTab
  initialGoalId?: string
  onClose: () => void
}

const TABS: { key: SavingsSheetTab; label: string }[] = [
  { key: 'save', label: 'Save' },
  { key: 'withdraw', label: 'Withdraw' },
  { key: 'send', label: 'Send' },
]

const inputCls =
  'w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none'
const labelCls = 'text-secondary text-xs mb-1.5 block'

export default function SavingsSheet({ initialTab = 'save', initialGoalId, onClose }: Props) {
  const updateWallet = useDashboardStore((s) => s.updateWallet)

  const [tab, setTab] = useState<SavingsSheetTab>(initialTab)
  const [wallet, setWallet] = useState<Wallet | null>(null)
  const [goals, setGoals] = useState<SavingsGoal[]>([])
  const [source, setSource] = useState<MoneySource>(() =>
    initialGoalId ? 'goal' : initialTab === 'send' ? 'wallet' : 'saved')
  const [goalId, setGoalId] = useState(initialGoalId ?? '')
  const [amount, setAmount] = useState('')
  const [recipient, setRecipient] = useState('')
  const [pin, setPin] = useState('')
  const [loading, setLoading] = useState(false)

  // Recipient auto-resolve (P2P send)
  const [recipientUser, setRecipientUser] = useState<ResolvedUser | null>(null)
  const [recipientState, setRecipientState] = useState<'idle' | 'loading' | 'found' | 'notfound'>('idle')
  const [debouncedRecipient, setDebouncedRecipient] = useState('')

  // Recurring auto-save
  const [autoSaveActive, setAutoSaveActive] = useState(false)
  const [autoSaveFreq, setAutoSaveFreq] = useState<'daily' | 'weekly' | 'monthly'>('daily')
  const [autoSaveAmount, setAutoSaveAmount] = useState('')
  const [autoSaveLoading, setAutoSaveLoading] = useState(false)

  const load = useCallback(() => {
    walletApi.get()
      .then(({ data }) => { setWallet(data.wallet); updateWallet(data.wallet) })
      .catch(() => toast.error('Could not load your wallet'))
    goalsApi.list()
      .then(({ data }) => setGoals(data.goals))
      .catch(() => {})
    autoSaveApi.get()
      .then(({ data }) => {
        if (data.config) {
          setAutoSaveActive(data.config.is_active)
          setAutoSaveFreq(data.config.frequency ?? 'daily')
          setAutoSaveAmount(String(data.config.daily_amount ?? (data.config.daily_amount_kobo ?? 50000) / 100))
          if (data.config.goal_id) setGoalId(data.config.goal_id)
        }
      })
      .catch(() => {})
  }, [updateWallet])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    const t = setTimeout(() => setDebouncedRecipient(recipient.trim()), 500)
    return () => clearTimeout(t)
  }, [recipient])

  useEffect(() => {
    if (tab !== 'send') return
    const key = debouncedRecipient
    if (key.length < 3) { setRecipientState('idle'); setRecipientUser(null); return }
    let cancelled = false
    setRecipientState('loading')
    walletApi.resolveUser(key)
      .then(({ data }) => {
        if (cancelled) return
        setRecipientUser(data.user)
        setRecipientState('found')
      })
      .catch(() => {
        if (cancelled) return
        setRecipientUser(null)
        setRecipientState('notfound')
      })
    return () => { cancelled = true }
  }, [debouncedRecipient, tab])

  useEffect(() => {
    setSource(
      source === 'goal' || source === 'wallet' ? source : tab === 'send' ? 'wallet' : 'saved'
    )
  }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps

  const amtNaira = parseFloat(amount) || 0
  const selectedGoal = useMemo<SavingsGoal | undefined>(
    () => goals.find((g) => g.id === goalId),
    [goals, goalId]
  )

  const sourceBalance = useMemo(() => {
    if (!wallet) return 0
    if (source === 'wallet') return wallet.available_balance
    if (source === 'saved') return wallet.saved_amount
    return selectedGoal?.saved_amount ?? 0
  }, [wallet, source, selectedGoal])

  const feePct = useMemo(
    () => (source === 'goal' ? (selectedGoal?.withdrawal_fee_percent ?? 0) : source === 'saved' ? 1 : 0),
    [source, selectedGoal]
  )
  const feeN = amtNaira * (feePct / 100)
  const netN = amtNaira - feeN
  const hardLockEarly = source === 'goal' && (selectedGoal?.is_hard_locked ?? false) && feePct >= 5

  const switchSource = (s: MoneySource) => {
    setSource(s)
    if (s !== 'goal') setGoalId('')
  }

  const submit = async () => {
    if (!amtNaira || amtNaira <= 0) { toast.error('Enter a valid amount'); return }
    if (amtNaira < 100) { toast.error('Minimum amount is ₦100'); return }
    if (amtNaira > sourceBalance) { toast.error('Amount exceeds your available balance'); return }
    if (pin.length !== 6) { toast.error('Enter your 6-digit PIN'); return }
    if (tab === 'save' && !goalId) { toast.error('Select a goal to save into'); return }
    if (tab === 'send') {
      const r = recipient.trim()
      if (!r || r.length < 3) { toast.error('Enter the recipient\'s phone number or email'); return }
      if (recipientState !== 'found') { toast.error('Recipient not found. Enter a registered phone or email.'); return }
    }

    setLoading(true)
    const opts = { source, goal_id: source === 'goal' ? goalId : undefined } as const
    try {
      if (tab === 'save') {
        const { data } = await walletApi.save(amtNaira, goalId)
        updateWallet(data.wallet)
        toast.success('Saved successfully!')
      } else if (tab === 'withdraw') {
        const { data } = await walletApi.transfer(amtNaira, pin, { source: source === 'goal' ? 'goal' : 'saved', goal_id: source === 'goal' ? goalId : undefined })
        updateWallet(data.wallet)
        toast.success(data.message || 'Withdrawn to your main wallet.')
      } else {
        const { data } = await walletApi.send(amtNaira, pin, { ...opts, recipient: recipient.trim() })
        updateWallet(data.wallet)
        toast.success('Sent successfully!')
      }
      load()
      onClose()
    } catch (e: any) {
      const msg = e.response?.data?.message
      if (e.response?.status === 403 || e.response?.data?.kyc_required) {
        useKycStore.getState().open()
      }
      toast.error(msg || 'Transaction failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const saveAutoSave = async () => {
    const amt = parseFloat(autoSaveAmount)
    if (!amt || amt < 100) { toast.error('Enter a valid auto-save amount (min ₦100)'); return }
    if (!goalId) { toast.error('Select a goal to save into'); return }
    setAutoSaveLoading(true)
    try {
      await autoSaveApi.update({ daily_amount: amt, is_active: autoSaveActive, goal_id: goalId, frequency: autoSaveFreq })
      toast.success(autoSaveActive ? 'Auto-save turned on!' : 'Auto-save paused')
    } catch (e: any) {
      if (e.response?.status === 403 || e.response?.data?.kyc_required) {
        useKycStore.getState().open()
      }
      toast.error(e.response?.data?.message || 'Could not update auto-save')
    } finally {
      setAutoSaveLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-end z-50 lg:items-center lg:p-6" onClick={onClose}>
      <div
        className="bg-surface-card w-full rounded-t-3xl max-w-sm mx-auto max-h-[90vh] overflow-y-auto overflow-x-hidden lg:max-w-md lg:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-surface-card z-10 px-6 pt-3 pb-1">
          <div className="w-10 h-1 bg-surface-border rounded-full mx-auto mb-4" />
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-primary text-lg font-semibold">
              {tab === 'save' ? 'Save money' : tab === 'withdraw' ? 'Withdraw savings' : 'Send money'}
            </h3>
            <button type="button" onClick={onClose} className="text-muted hover:text-secondary p-1">
              <X size={20} />
            </button>
          </div>

          <div className="flex gap-2 mb-1">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`flex-1 py-2 rounded-xl text-sm font-semibold transition ${
                  tab === t.key
                    ? 'bg-purple-400 text-white'
                    : 'bg-surface-elevated text-secondary'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="px-6 pt-4 pb-8 space-y-4">
          {wallet && (
            <div className="grid grid-cols-3 gap-2 text-center">
              <MiniStat label="Available" value={formatNaira(wallet.available_balance)} />
              <MiniStat label="Savings" value={formatNaira(wallet.saved_amount)} />
              <MiniStat label="Total" value={formatNaira(wallet.total_balance)} />
            </div>
          )}

          {tab === 'send' && (
            <div>
              <label className={labelCls}>Recipient (phone or email)</label>
              <input
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                autoCapitalize="none"
                placeholder="08012345678 or name@email.com"
                className={inputCls}
              />

              {recipientState === 'loading' && (
                <div className="mt-2 flex items-center gap-2 text-xs text-muted rounded-xl bg-surface-soft px-3 py-2.5">
                  <Loader2 size={14} className="animate-spin" /> Looking up recipient…
                </div>
              )}

              {recipientState === 'found' && recipientUser && (
                <div className="mt-2 flex items-center gap-3 rounded-xl border border-teal-400/30 bg-teal-400/10 px-3 py-2.5 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-400/20 text-teal-600 dark:text-teal-400 text-xs font-bold">
                    {recipientUser.full_name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-teal-700 dark:text-teal-300 leading-tight">{recipientUser.full_name}</p>
                    <p className="text-[11px] text-teal-600/70 dark:text-teal-400/70 truncate">
                      {recipientUser.email ? recipientUser.email : recipientUser.phone}
                    </p>
                  </div>
                  <span className="ml-auto shrink-0 flex items-center gap-1 text-[10px] font-semibold text-teal-600 dark:text-teal-400">
                    <CheckCircle2 size={13} /> FOUND
                  </span>
                </div>
              )}

              {recipientState === 'notfound' && (
                <div className="mt-2 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2.5">
                  <AlertCircle size={14} className="text-amber-500 mt-0.5 shrink-0" />
                  <p className="text-[11px] text-amber-700 dark:text-amber-400 leading-snug">
                    Recipient not found. They must have a registered Daili account with this phone number or email.
                  </p>
                </div>
              )}
            </div>
          )}

          {tab === 'save' && (
            <div>
              <label className={labelCls}>Save into goal</label>
              {goals.filter((g) => g.status === 'active' || g.status === 'paused').length === 0 ? (
                <p className="text-xs text-muted rounded-xl bg-surface-soft px-3 py-3">
                  Create a savings goal first in the Savings tab, then you can save into it.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {goals.filter((g) => g.status === 'active' || g.status === 'paused').map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGoalId(g.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-medium transition ${
                        goalId === g.id
                          ? 'bg-purple-400/15 border border-purple-400 text-purple-400'
                          : 'bg-surface-elevated text-secondary'
                      }`}
                    >
                      {g.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab !== 'save' && (
            <div>
              <label className={labelCls}>Transfer from</label>
              <div className="grid grid-cols-2 gap-2">
                {tab === 'send' && (
                  <SourceChip
                    label="Main wallet"
                    sub={wallet ? formatNaira(wallet.available_balance) : '—'}
                    active={source === 'wallet'}
                    onClick={() => switchSource('wallet')}
                  />
                )}
                <SourceChip
                  label="Savings (1% fee)"
                  sub={wallet ? formatNaira(wallet.saved_amount) : '—'}
                  active={source === 'saved'}
                  onClick={() => switchSource('saved')}
                />
                <SourceChip
                  label="Savings goal"
                  sub="pick a goal"
                  active={source === 'goal'}
                  onClick={() => switchSource('goal')}
                />
              </div>
              {source === 'goal' && (
                <div className="mt-2 flex gap-2 overflow-x-auto no-scrollbar">
                  {goals.filter((g) => g.saved_amount > 0).length === 0 && (
                    <p className="text-xs text-muted">No goals with funds yet.</p>
                  )}
                  {goals.filter((g) => g.saved_amount > 0).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGoalId(g.id)}
                      className={`flex-shrink-0 px-3 py-2 rounded-xl text-xs font-medium transition ${
                        goalId === g.id
                          ? 'bg-purple-400/15 border border-purple-400 text-purple-400'
                          : 'bg-surface-elevated text-secondary'
                      }`}
                    >
                      {g.name} · {formatNaira(g.saved_amount)}
                      {g.withdrawal_fee_percent ? ` · ${g.withdrawal_fee_percent}% fee` : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <label className={labelCls}>Amount (₦)</label>
            <div className="flex items-center gap-2 rounded-2xl bg-surface-elevated px-4 py-3 min-w-0">
              <span className="text-lg font-semibold text-primary shrink-0">₦</span>
              <KeypadInput
                value={amount}
                onChange={setAmount}
                allowDecimal
                maxLength={9}
                keypadTitle="Amount"
                placeholder="0.00"
                className="flex-1 min-w-0 bg-transparent text-2xl font-bold text-primary outline-none placeholder:text-muted"
              />
              <span className="text-xs text-muted whitespace-nowrap shrink-0">max {formatNaira(sourceBalance)}</span>
            </div>
          </div>

          {tab === 'save' && (
            <div className="rounded-2xl bg-surface-soft p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-primary">Auto-save</p>
                  <p className="text-[10px] text-muted">Auto-deduct from your main wallet balance</p>
                </div>
                <span
                  role="switch"
                  aria-checked={autoSaveActive}
                  tabIndex={0}
                  onClick={() => setAutoSaveActive(!autoSaveActive)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setAutoSaveActive(!autoSaveActive) } }}
                  className={`w-11 h-6 rounded-full relative transition-colors shrink-0 cursor-pointer ${autoSaveActive ? 'bg-teal-400' : 'bg-surface-border'}`}
                >
                  <span className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-all ${autoSaveActive ? 'left-5' : 'left-0.5'}`} />
                </span>
              </div>

              {autoSaveActive && (
                <>
                  <div>
                    <label className={labelCls}>How often?</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['daily', 'weekly', 'monthly'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setAutoSaveFreq(f)}
                          className={`py-2 rounded-xl text-xs font-semibold capitalize transition ${
                            autoSaveFreq === f
                              ? 'bg-purple-400 text-white'
                              : 'bg-surface-elevated text-secondary'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] text-muted mt-1.5">
                      Deducted {autoSaveFreq === 'daily' ? 'every day' : autoSaveFreq === 'weekly' ? 'every week' : 'every month'} at 7:00 AM.
                    </p>
                  </div>
                  <div>
                    <label className={labelCls}>Amount per deduction (₦)</label>
                    <div className="flex items-center gap-2 rounded-xl bg-surface-elevated px-3 py-2.5 min-w-0">
                      <span className="font-semibold text-primary shrink-0">₦</span>
                      <KeypadInput
                        value={autoSaveAmount}
                        onChange={setAutoSaveAmount}
                        allowDecimal
                        maxLength={9}
                        keypadTitle="Auto-save amount"
                        placeholder="500.00"
                        className="flex-1 min-w-0 bg-transparent text-base font-bold text-primary outline-none placeholder:text-muted"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={saveAutoSave}
                    disabled={autoSaveLoading}
                    className="w-full bg-purple-400 disabled:opacity-50 text-white text-xs font-semibold rounded-xl py-3 active:scale-[0.98] transition"
                  >
                    {autoSaveLoading ? 'Saving…' : 'Save auto-save settings'}
                  </button>
                </>
              )}
            </div>
          )}

          {(tab === 'withdraw' || tab === 'send') && (
            <div className="rounded-xl bg-surface-elevated px-4 py-3 text-xs space-y-1">
              <div className="flex justify-between text-secondary">
                <span>Fee (withdrawal)</span>
                <span>{feePct ? `${feePct}%` : '0%'}</span>
              </div>
              <div className="flex justify-between text-secondary">
                <span>Fee amount</span>
                <span>{feeN > 0 ? formatNaira(feeN) : '—'}</span>
              </div>
              <div className="flex justify-between text-primary font-semibold">
                <span>{tab === 'send' ? 'Recipient gets' : 'You receive'}</span>
                <span>{formatNaira(netN)}</span>
              </div>
              {hardLockEarly && (
                <p className="text-amber-600 dark:text-amber-400 pt-1">
                  🔒 Hard-locked goal — 5% early-withdrawal fee applies.
                </p>
              )}
              {source === 'wallet' && (
                <p className="text-muted pt-1">No fee from your main wallet.</p>
              )}
            </div>
          )}

          <div>
            <label className={labelCls}>PIN</label>
            <KeypadInput
              value={pin}
              onChange={setPin}
              maxLength={6}
              keypadTitle="Enter 6-digit PIN"
              type="password"
              placeholder="••••••"
              className={`${inputCls} tracking-widest font-semibold`}
            />
          </div>

          <button
            type="button"
            onClick={submit}
            disabled={loading}
            className="w-full bg-purple-400 disabled:opacity-50 text-white font-semibold rounded-2xl py-4 active:scale-[0.98] transition"
          >
            {loading
              ? 'Processing…'
              : tab === 'save' ? 'Save now'
              : tab === 'withdraw' ? 'Withdraw to wallet'
              : 'Send money'}
          </button>
        </div>
      </div>
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface-elevated rounded-xl py-2 px-1 min-w-0">
      <p className="text-[9px] uppercase tracking-wider text-muted truncate">{label}</p>
      <p className="text-sm font-bold text-primary mt-0.5 truncate">{value}</p>
    </div>
  )
}

function SourceChip({ label, sub, active, onClick }: { label: string; sub: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left px-3 py-2.5 rounded-xl transition ${
        active
          ? 'bg-purple-400/15 border border-purple-400'
          : 'bg-surface-elevated'
      }`}
    >
      <p className={`text-xs font-semibold ${active ? 'text-purple-400' : 'text-primary'}`}>{label}</p>
      <p className={`text-[10px] mt-0.5 ${active ? 'text-purple-400/70' : 'text-muted'}`}>{sub}</p>
    </button>
  )
}