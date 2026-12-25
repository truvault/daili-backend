import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { businessApi, walletApi, type Debtor, type VirtualAccount } from '../../services/api'
import { formatNaira, koboToNaira, formatDate } from '../../utils/format'
import { buildWhatsAppLink } from '../../utils/whatsapp'
import { useAuthStore, useBusinessStore, useTenantStore } from '../../store'
import { FeaturePage } from '../../components/layout/FeaturePage'
import { WriteLocationNotice } from '../../components/tenancy/WriteLocationNotice'
import KeypadInput from '../../components/ui/KeypadInput'

export default function CreditScreen() {
  const [debtors, setDebtors] = useState<Debtor[]>([])
  const [summary, setSummary] = useState<{ total_owed_kobo: number; active_count: number; overdue_count: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [showPay, setShowPay] = useState<Debtor | null>(null)
  const { user } = useAuthStore()
  const [showPayIn, setShowPayIn] = useState<Debtor | null>(null)
  const [payInVa, setPayInVa] = useState<VirtualAccount | null>(null)
  const [payInLoading, setPayInLoading] = useState(false)

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [items, setItems] = useState('')
  const [amount, setAmount] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [payAmount, setPayAmount] = useState('')
  const [showRemind, setShowRemind] = useState(false)
  const [remindFor, setRemindFor] = useState<Debtor | null>(null)
  const [reminderTemplate, setReminderTemplate] = useState('')

  const { profile } = useBusinessStore()
  const allLocations = useTenantStore((s) => !!s.context?.all_locations)
  const firstName = profile?.business_name || user?.full_name?.split(' ')[0] || ''

  const load = async () => {
    try {
      const { data } = await businessApi.credit.list()
      setDebtors(data.debtors)
      setSummary(data.summary)
    } catch {
      toast.error('Could not load credit book')
    } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const addDebtor = async () => {
    if (allLocations) { toast.error('Select one location to add credit.'); return }
    const amt = parseFloat(amount)
    if (!name.trim()) { toast.error('Enter customer name'); return }
    if (!amt || amt <= 0) { toast.error('Enter a valid amount'); return }
    setSaving(true)
    try {
      const { data } = await businessApi.credit.add({
        name: name.trim(),
        phone: phone.trim() || undefined,
        items: items.trim() || undefined,
        amount: amt,
        due_date: dueDate || undefined,
      })
      setDebtors(prev => [data.debtor, ...prev])
      setShowAdd(false); setName(''); setPhone(''); setItems(''); setAmount(''); setDueDate('')
      toast.success('Credit recorded!')
      load()
    } catch { toast.error('Could not add credit') } finally { setSaving(false) }
  }

  const sendRemind = async (d: Debtor) => {
    try {
      const { data } = await businessApi.credit.remind(d.id)
      setRemindFor(data.debtor)
      setReminderTemplate(data.template)
      setShowRemind(true)
      setDebtors(prev => prev.map(p => p.id === data.debtor.id ? data.debtor : p))
    } catch {
      toast.error('Could not prepare reminder')
    }
  }

  const openWhatsApp = () => {
    if (!remindFor?.phone) { toast.error('No phone number saved for this customer'); return }
    const { url, error } = buildWhatsAppLink(remindFor.phone, reminderTemplate)
    if (error || !url) { toast.error(error || 'Could not open WhatsApp'); return }
    window.open(url, '_blank')
    setShowRemind(false)
  }

  const recordPayment = async () => {
    if (!showPay) return
    if (allLocations) { toast.error('Select one location to record a payment.'); return }
    const amt = parseFloat(payAmount)
    if (!amt || amt <= 0) { toast.error('Enter a valid amount'); return }
    setSaving(true)
    try {
      await businessApi.credit.payment(showPay.id, { amount: amt })
      setShowPay(null); setPayAmount('')
      toast.success('Payment recorded!')
      load()
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not record payment')
    } finally { setSaving(false) }
  }

  const totalOwed = summary ? koboToNaira(summary.total_owed_kobo) : 0

  const fetchPayIn = async (d: Debtor) => {
    setShowPayIn(d)
    setPayInVa(null)
    setPayInLoading(true)
    try {
      const { data } = await walletApi.ensureVirtualAccount()
      setPayInVa(data.virtual_account)
    } catch {
      toast.error('Could not load your DAILI account')
    } finally { setPayInLoading(false) }
  }

  const sharePayIn = async (d: Debtor, va: VirtualAccount) => {
    const ref = d.reference_code || 'DR-XXXXXX'
    const text = `Hi ${d.name}, please settle your outstanding of ${formatNaira(koboToNaira(d.balance_kobo))} for ${d.items || 'your purchase'} by transferring into:\n\n${va.bank_name} · ${va.account_number} (${va.account_name})\n\nPut this code in the transfer narration: ${ref}\nIt will be matched automatically. Thank you!`
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: 'Pay your DAILI credit', text })
      } else {
        await navigator.clipboard.writeText(text)
        toast.success('Pay-in details copied!')
      }
    } catch (e: any) {
      if (e?.name !== 'AbortError') toast.error('Could not share')
    }
  }

  const copyPayIn = async (d: Debtor) => {
    if (!payInVa) { toast.error('No account loaded'); return }
    const text = `${payInVa.bank_name} · ${payInVa.account_number} (${payInVa.account_name})\nNarration code: ${d.reference_code || 'DR-XXXXXX'}`
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Account details copied!')
    } catch {
      toast.error('Could not copy')
    }
  }

  function renderDebtorCard(d: Debtor) {
    const isSettled = d.status === 'settled'
    const isOverdue = d.is_overdue
    const statusLabel = isSettled ? 'Settled' : isOverdue ? 'Overdue' : 'Active'
    const statusClass = isSettled
      ? 'bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300'
      : isOverdue
        ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
        : 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300'

    return (
      <div key={d.id} className="surface-card border border-surface-border rounded-2xl p-4 card-soft-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-primary text-sm font-semibold truncate">{d.name}</p>
            {d.items && <p className="text-muted text-xs mt-0.5 truncate">{d.items}</p>}
          </div>
          <span className={`shrink-0 text-[10px] px-2.5 py-1 rounded-full font-semibold ${statusClass}`}>
            {statusLabel}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-surface-border">
          <div>
            <p className="text-muted text-[10px] uppercase tracking-wider">Balance owed</p>
            <p className="text-base font-bold text-primary mt-0.5">{formatNaira(koboToNaira(d.balance_kobo))}</p>
          </div>
          <div className="text-right">
            <p className="text-muted text-[10px] uppercase tracking-wider">Due date</p>
            {d.due_date ? (
              <p className={`text-xs font-medium mt-1 ${isOverdue ? 'text-rose-600 dark:text-rose-400' : 'text-secondary'}`}>
                {formatDate(d.due_date)}{isOverdue ? ' · Overdue' : ''}
              </p>
            ) : (
              <p className="text-xs text-muted mt-1">No due date</p>
            )}
          </div>
        </div>
        {!isSettled && (
          <div className="flex gap-2 flex-wrap mt-3 pt-3 border-t border-surface-border">
            <button onClick={() => fetchPayIn(d)} className="surface-elevated text-teal-600 dark:text-teal-300 text-xs font-semibold rounded-xl px-3 py-2">
              Pay-in
            </button>
            <button onClick={() => sendRemind(d)} className="surface-elevated text-secondary text-xs font-semibold rounded-xl px-3 py-2">
              Remind
            </button>
            <button onClick={() => { if (allLocations) { toast.error('Select one location to record a payment.'); return } setShowPay(d) }} disabled={allLocations} className="ml-auto bg-purple-600 text-white text-xs font-semibold rounded-xl px-3 py-2 disabled:opacity-40">
              Record payment
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="pb-6">
      <FeaturePage feature="credit" eyebrow="Credit Book" subtitle={firstName || undefined}>
        <div className="px-4 pt-4 lg:mx-auto lg:max-w-6xl lg:px-8 lg:pt-6 lg:pb-10">
          <WriteLocationNotice />
          <div className="surface-card border border-surface-border rounded-2xl p-5 card-soft lg:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Outstanding receivables</p>
            <p className="text-primary text-3xl font-bold tracking-tight mt-1">{formatNaira(totalOwed)}</p>
            <div className="grid grid-cols-2 gap-3 mt-4">
              <div className="surface-elevated rounded-xl px-3 py-2.5">
                <p className="text-muted text-[10px] uppercase tracking-wider">Customers owing</p>
                <p className="text-primary text-sm font-bold mt-0.5">{summary?.active_count ?? 0}</p>
              </div>
              <div className="surface-elevated rounded-xl px-3 py-2.5">
                <p className="text-muted text-[10px] uppercase tracking-wider">Overdue</p>
                <p className={`text-sm font-bold mt-0.5 ${summary && summary.overdue_count > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-primary'}`}>
                  {summary?.overdue_count ?? 0}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3">
            <button onClick={() => { if (allLocations) { toast.error('Select one location to add credit.'); return } setShowAdd(true) }} disabled={allLocations} className="w-full bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded-2xl py-3.5 text-sm transition-colors disabled:opacity-40">
              Add credit / customer
            </button>
          </div>

          <div className="mt-5">
            <p className="text-secondary text-xs font-semibold uppercase tracking-wider mb-2">Who owes you</p>
            {loading ? (
              <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" /></div>
            ) : debtors.length === 0 ? (
              <div className="surface-card border border-surface-border rounded-2xl p-6 text-center card-soft">
                <p className="text-primary text-sm font-semibold mb-1">No customers yet</p>
                <p className="text-muted text-xs">Add customers to start tracking money owed to you.</p>
              </div>
            ) : (
              <div className="space-y-3 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-3 lg:space-y-0">
                {debtors.map(d => renderDebtorCard(d))}
              </div>
            )}
          </div>
        </div>
      </FeaturePage>

      {showAdd && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50 lg:items-center lg:p-6" onClick={() => setShowAdd(false)}>
          <motion.div initial={{ y: 100 }} animate={{ y: 0 }} className="bg-surface-card w-full rounded-t-3xl p-6 max-w-sm mx-auto max-h-[88vh] overflow-y-auto lg:rounded-3xl lg:w-full lg:max-w-lg"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div className="w-10 h-1 bg-surface-border rounded-full" />
              <button onClick={() => setShowAdd(false)} className="w-8 h-8 -mr-2 flex items-center justify-center rounded-full bg-surface-elevated text-secondary text-sm" aria-label="Close">✕</button>
            </div>
            <h3 className="text-lg font-semibold text-primary mb-4">Sell on credit</h3>
            <div className="space-y-3 mb-5">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Customer name"
                className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none" />
              <KeypadInput value={phone} onChange={setPhone} keypadTitle="Phone number" maxLength={15}
                placeholder="Phone number (for WhatsApp reminders)"
                className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none" />
              <input value={items} onChange={(e) => setItems(e.target.value)} placeholder="Items / goods given"
                className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none" />
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted">₦</span>
                <KeypadInput value={amount} onChange={setAmount} allowDecimal maxLength={9} keypadTitle="Amount"
                  placeholder="Amount"
                  className="w-full bg-surface-elevated rounded-2xl px-9 py-3.5 text-primary placeholder:text-muted focus:outline-none" />
              </div>
              <input value={dueDate} onChange={(e) => setDueDate(e.target.value)} type="date"
                className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary [color-scheme:light] dark:[color-scheme:dark] focus:outline-none" />
            </div>
            <button onClick={addDebtor} disabled={saving} className="w-full bg-purple-600 text-white font-semibold rounded-2xl py-4 disabled:opacity-50">
              Add to credit book
            </button>
          </motion.div>
        </div>
      )}

      {showPay && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50 lg:items-center lg:p-6" onClick={() => setShowPay(null)}>
          <motion.div initial={{ y: 100 }} animate={{ y: 0 }} className="bg-surface-card w-full rounded-t-3xl p-6 max-w-sm mx-auto max-h-[88vh] overflow-y-auto lg:rounded-3xl lg:w-full lg:max-w-lg"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div className="w-10 h-1 bg-surface-border rounded-full" />
              <button onClick={() => setShowPay(null)} className="w-8 h-8 -mr-2 flex items-center justify-center rounded-full bg-surface-elevated text-secondary text-sm" aria-label="Close">✕</button>
            </div>
            <h3 className="text-lg font-semibold text-primary mb-1">Record payment</h3>
            <p className="text-secondary text-sm mb-1">{showPay.name}</p>
            <p className="text-secondary text-xs mb-4">Outstanding: {formatNaira(koboToNaira(showPay.balance_kobo))}</p>
            <div className="relative mb-5">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted">₦</span>
              <KeypadInput value={payAmount} onChange={setPayAmount} allowDecimal maxLength={9} keypadTitle="Amount received"
                placeholder="Amount received"
                className="w-full bg-surface-elevated rounded-2xl px-9 py-4 text-primary text-lg font-bold placeholder:text-muted focus:outline-none" />
            </div>
            <button onClick={recordPayment} disabled={saving} className="w-full bg-teal-600 text-white font-semibold rounded-2xl py-4 disabled:opacity-50">
              Confirm payment
            </button>
          </motion.div>
        </div>
      )}

      {showRemind && remindFor && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50 lg:items-center lg:p-6" onClick={() => setShowRemind(false)}>
          <motion.div initial={{ y: 100 }} animate={{ y: 0 }} className="bg-surface-card w-full rounded-t-3xl p-6 max-w-sm mx-auto max-h-[88vh] overflow-y-auto lg:rounded-3xl lg:w-full lg:max-w-lg"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div className="w-10 h-1 bg-surface-border rounded-full" />
              <button onClick={() => setShowRemind(false)} className="w-8 h-8 -mr-2 flex items-center justify-center rounded-full bg-surface-elevated text-secondary text-sm" aria-label="Close">✕</button>
            </div>
            <h3 className="text-lg font-semibold text-primary mb-1">Remind {remindFor.name}</h3>
            <p className="text-secondary text-xs mb-3">Reminder #{remindFor.reminder_count + 1} — ready to send</p>
            <div className="bg-surface-elevated rounded-xl p-3 text-primary text-sm mb-4">{reminderTemplate}</div>
            <div className="space-y-2">
              <button onClick={openWhatsApp}
                className="w-full bg-teal-600 text-white font-semibold rounded-2xl py-3.5">
                Send via WhatsApp
              </button>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(reminderTemplate)
                    toast.success('Message copied!')
                  } catch { toast.error('Could not copy message') }
                }}
                className="w-full bg-surface-elevated text-secondary font-semibold rounded-2xl py-3.5"
              >
                Copy message to SMS
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {showPayIn && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50 lg:items-center lg:p-6" onClick={() => setShowPayIn(null)}>
          <motion.div initial={{ y: 100 }} animate={{ y: 0 }} className="bg-surface-card w-full rounded-t-3xl p-6 max-w-sm mx-auto max-h-[88vh] overflow-y-auto lg:rounded-3xl lg:w-full lg:max-w-lg"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div className="w-10 h-1 bg-surface-border rounded-full" />
              <button onClick={() => setShowPayIn(null)} className="w-8 h-8 -mr-2 flex items-center justify-center rounded-full bg-surface-elevated text-secondary text-sm" aria-label="Close">✕</button>
            </div>
            <h3 className="text-lg font-semibold text-primary mb-1">Get paid by {showPayIn.name}</h3>
            <p className="text-secondary text-xs mb-4">Outstanding: {formatNaira(koboToNaira(showPayIn.balance_kobo))}</p>

            {payInLoading ? (
              <p className="text-center text-muted text-sm py-6">Loading your DAILI account...</p>
            ) : payInVa ? (
              <div className="bg-surface-elevated rounded-2xl p-4 mb-4">
                <p className="text-[11px] text-secondary mb-1">Transfer into your DAILI account</p>
                <p className="text-primary text-lg font-bold tracking-wide">{payInVa.account_number}</p>
                <p className="text-secondary text-sm">{payInVa.bank_name}</p>
                <p className="text-secondary text-xs">{payInVa.account_name}</p>
              </div>
            ) : (
              <div className="bg-amber-400/10 border border-amber-400/30 rounded-2xl p-4 text-amber-700 dark:text-amber-400 text-sm mb-4">
                You don't have an active DAILI account yet. Add one to receive payments, or use "Record payment".
              </div>
            )}

            {payInVa && (
              <div className="bg-purple-400/10 border border-purple-400/30 rounded-2xl p-4 mb-4">
                <p className="text-[11px] text-purple-600 dark:text-purple-300 mb-1">Put this code in the transfer narration</p>
                <p className="text-purple-700 dark:text-purple-200 text-2xl font-black tracking-widest text-center mb-2">
                  {showPayIn.reference_code || 'DR-XXXXXX'}
                </p>
                <p className="text-purple-600 dark:text-purple-300 text-[11px] text-center">We'll match it to this credit automatically</p>
              </div>
            )}

            <div className="space-y-2">
              {payInVa && (
                <>
                  <button onClick={() => sharePayIn(showPayIn, payInVa)}
                    className="w-full bg-teal-600 text-white font-semibold rounded-2xl py-3.5">
                    Share pay-in details
                  </button>
                  <button onClick={() => copyPayIn(showPayIn)}
                    className="w-full bg-surface-elevated text-secondary font-semibold rounded-2xl py-3.5">
                    Copy details
                  </button>
                </>
              )}
              <button onClick={() => { if (showPayIn.reference_code) { navigator.clipboard.writeText(showPayIn.reference_code); toast.success('Code copied!') } }}
                className="w-full bg-surface-elevated text-secondary font-semibold rounded-2xl py-3.5">
                Copy narration code
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  )
}
