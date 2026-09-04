import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { businessApi, walletApi, type Debtor, type VirtualAccount } from '../../services/api'
import { formatNaira, koboToNaira, formatDate } from '../../utils/format'
import { buildWhatsAppLink } from '../../utils/whatsapp'
import { useAuthStore, useBusinessStore } from '../../store'
import { FeaturePage } from '../../components/layout/FeaturePage'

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
    const statusColor = isSettled ? '#1D9E75' : isOverdue ? '#D85A30' : '#7F77DD'
    const statusLabel = isSettled ? 'Settled' : isOverdue ? 'Overdue' : 'Active'

    return (
      <div key={d.id} className="surface-card rounded-xl p-3 border border-surface-border">
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-primary text-sm font-semibold">{d.name}</p>
          <span className="text-[10px] px-2 py-0.5 rounded-full font-medium" style={{ background: statusColor + '22', color: statusColor }}>
            {statusLabel}
          </span>
        </div>
        {d.items && <p className="text-muted text-xs mb-1">{d.items}</p>}
        <div className="grid grid-cols-3 gap-2 mt-2">
          <div>
            <p className="text-muted text-[10px]">Owes</p>
            <p className="text-sm font-bold text-primary">{formatNaira(koboToNaira(d.balance_kobo))}</p>
          </div>
          <div className="text-center">
            <p className="text-muted text-[10px]">Due</p>
            {d.due_date ? (
              <p className={`text-xs font-medium ${isOverdue ? 'text-red-500' : 'text-muted'}`}>
                {formatDate(d.due_date)}
                {isOverdue && <span className="ml-1">⚠️ Overdue</span>}
              </p>
            ) : (
              <p className="text-xs text-muted">No due date</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-muted text-[10px]">Status</p>
            <p className="text-xs font-medium" style={{ color: statusColor }}>{statusLabel}</p>
          </div>
        </div>
        {!isSettled && (
          <div className="flex gap-1.5 flex-wrap justify-end mt-3 pt-2 border-t border-surface-border">
            <button onClick={() => fetchPayIn(d)} className="surface-elevated text-teal-600 text-xs font-semibold rounded-lg px-2.5 py-2">
              Pay-in
            </button>
            <button onClick={() => sendRemind(d)} className="surface-elevated text-secondary text-xs font-semibold rounded-lg px-2.5 py-2">
              Remind
            </button>
            <button onClick={() => setShowPay(d)} className="bg-purple-400 text-white text-xs font-semibold rounded-lg px-3 py-2">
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
        <div className="px-4 pt-4">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative bg-gradient-to-br from-emerald-600 via-emerald-700 to-emerald-900 rounded-2xl p-5 overflow-hidden shadow-lg"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/4" />
            <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/4" />
            <div className="relative z-10">
              <p className="text-emerald-200 text-[10px] tracking-wider uppercase mb-1">Owed to you</p>
              <p className="text-white text-3xl font-bold tracking-tight">{formatNaira(totalOwed)}</p>
              <div className="flex gap-3 mt-4">
                <div className="flex-1 bg-white/10 rounded-xl px-3 py-2.5">
                  <p className="text-emerald-100 text-[10px]">Customers owing</p>
                  <p className="text-white text-sm font-bold">{summary?.active_count ?? 0}</p>
                </div>
                {summary && summary.overdue_count > 0 ? (
                  <div className="flex-1 bg-white/10 rounded-xl px-3 py-2.5">
                    <p className="text-amber-200 text-[10px]">Overdue</p>
                    <p className="text-amber-100 text-sm font-bold">{summary.overdue_count}</p>
                  </div>
                ) : (
                  <div className="flex-1 bg-white/10 rounded-xl px-3 py-2.5">
                    <p className="text-emerald-100 text-[10px]">Status</p>
                    <p className="text-white text-sm font-bold">Healthy</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>

          <div className="mt-3">
            <motion.button whileTap={{ scale: 0.97 }} onClick={() => setShowAdd(true)} className="w-full bg-purple-400 hover:bg-purple-600 text-white font-semibold rounded-2xl py-3 text-sm transition-colors">
              + Add credit / customer
            </motion.button>
          </div>

          <div className="mt-5">
            <p className="text-secondary text-xs font-semibold tracking-wider mb-2">Who owes you</p>
            {loading ? (
              <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" /></div>
            ) : debtors.length === 0 ? (
              <div className="surface-card rounded-2xl p-6 text-center border border-surface-border">
                <p className="text-primary text-sm font-medium mb-1">No customers yet</p>
                <p className="text-muted text-xs">Add customers to start tracking money owed to you.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {debtors.map(d => renderDebtorCard(d))}
              </div>
            )}
          </div>
        </div>
      </FeaturePage>

      {/* Add modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50" onClick={() => setShowAdd(false)}>
          <motion.div initial={{ y: 100 }} animate={{ y: 0 }} className="bg-white w-full rounded-t-3xl p-6 max-w-sm mx-auto"
            onClick={(e) => e.stopPropagation()}>
            <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-5" />
            <h3 className="text-lg font-semibold text-neutral-900 mb-4">Sell on credit</h3>
            <div className="space-y-3 mb-5">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Customer name"
                className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl px-4 py-3.5 text-neutral-900 placeholder:text-neutral-400 focus:border-purple-400 focus:outline-none" />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" placeholder="Phone number (for WhatsApp reminders)"
                className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl px-4 py-3.5 text-neutral-900 placeholder:text-neutral-400 focus:border-purple-400 focus:outline-none" />
              <input value={items} onChange={(e) => setItems(e.target.value)} placeholder="Items / goods given"
                className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl px-4 py-3.5 text-neutral-900 placeholder:text-neutral-400 focus:border-purple-400 focus:outline-none" />
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400">₦</span>
                <input value={amount} onChange={(e) => setAmount(e.target.value)} type="number" placeholder="Amount"
                  className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl px-9 py-3.5 text-neutral-900 placeholder:text-neutral-400 focus:border-purple-400 focus:outline-none" />
              </div>
              <input value={dueDate} onChange={(e) => setDueDate(e.target.value)} type="date"
                className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl px-4 py-3.5 text-neutral-900 [color-scheme:light] focus:border-purple-400 focus:outline-none" />
            </div>
            <button onClick={addDebtor} disabled={saving} className="w-full bg-purple-400 text-white font-semibold rounded-2xl py-4 disabled:opacity-50">
              Add to credit book
            </button>
          </motion.div>
        </div>
      )}

      {/* Payment modal */}
      {showPay && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50" onClick={() => setShowPay(null)}>
          <motion.div initial={{ y: 100 }} animate={{ y: 0 }} className="bg-white w-full rounded-t-3xl p-6 max-w-sm mx-auto"
            onClick={(e) => e.stopPropagation()}>
            <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-5" />
            <h3 className="text-lg font-semibold text-neutral-900 mb-1">Record payment</h3>
            <p className="text-neutral-600 text-sm mb-1">{showPay.name}</p>
            <p className="text-neutral-500 text-xs mb-4">Outstanding: {formatNaira(koboToNaira(showPay.balance_kobo))}</p>
            <div className="relative mb-5">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400">₦</span>
              <input value={payAmount} onChange={(e) => setPayAmount(e.target.value)} type="number" placeholder="Amount received"
                className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl px-9 py-4 text-neutral-900 text-lg font-bold placeholder:text-neutral-400 focus:border-purple-400 focus:outline-none" />
            </div>
            <button onClick={recordPayment} disabled={saving} className="w-full bg-teal-400 text-white font-semibold rounded-2xl py-4 disabled:opacity-50">
              Confirm payment
            </button>
          </motion.div>
        </div>
      )}

      {/* Remind modal */}
      {showRemind && remindFor && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50" onClick={() => setShowRemind(false)}>
          <motion.div initial={{ y: 100 }} animate={{ y: 0 }} className="bg-white w-full rounded-t-3xl p-6 max-w-sm mx-auto"
            onClick={(e) => e.stopPropagation()}>
            <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-5" />
            <h3 className="text-lg font-semibold text-neutral-900 mb-1">Remind {remindFor.name}</h3>
            <p className="text-neutral-500 text-xs mb-3">Reminder #{remindFor.reminder_count + 1} — ready to send</p>
            <div className="bg-neutral-100 rounded-xl p-3 text-neutral-700 text-sm mb-4">{reminderTemplate}</div>
            <div className="space-y-2">
              <button onClick={openWhatsApp}
                className="w-full bg-teal-400 text-white font-semibold rounded-2xl py-3.5">
                Send via WhatsApp
              </button>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(reminderTemplate)
                    toast.success('Message copied!')
                  } catch { toast.error('Could not copy message') }
                }}
                className="w-full bg-neutral-100 text-neutral-700 font-semibold rounded-2xl py-3.5"
              >
                Copy message to SMS
              </button>
            </div>
          </motion.div>
        </div>
      )}
      {/* Pay-in modal */}
      {showPayIn && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50" onClick={() => setShowPayIn(null)}>
          <motion.div initial={{ y: 100 }} animate={{ y: 0 }} className="bg-white w-full rounded-t-3xl p-6 max-w-sm mx-auto"
            onClick={(e) => e.stopPropagation()}>
            <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-5" />
            <h3 className="text-lg font-semibold text-neutral-900 mb-1">Get paid by {showPayIn.name}</h3>
            <p className="text-neutral-500 text-xs mb-4">Outstanding: {formatNaira(koboToNaira(showPayIn.balance_kobo))}</p>

            {payInLoading ? (
              <p className="text-center text-neutral-400 text-sm py-6">Loading your DAILI account...</p>
            ) : payInVa ? (
              <div className="bg-neutral-100 rounded-2xl p-4 mb-4">
                <p className="text-[11px] text-neutral-500 mb-1">Transfer into your DAILI account</p>
                <p className="text-neutral-900 text-lg font-bold tracking-wide">{payInVa.account_number}</p>
                <p className="text-neutral-600 text-sm">{payInVa.bank_name}</p>
                <p className="text-neutral-500 text-xs">{payInVa.account_name}</p>
              </div>
            ) : (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-amber-700 text-sm mb-4">
                You don't have an active DAILI account yet. Add one to receive payments, or use "Record payment".
              </div>
            )}

            {payInVa && (
              <div className="bg-purple-50 border border-purple-200 rounded-2xl p-4 mb-4">
                <p className="text-[11px] text-purple-500 mb-1">Put this code in the transfer narration</p>
                <p className="text-purple-800 text-2xl font-black tracking-widest text-center mb-2">
                  {showPayIn.reference_code || 'DR-XXXXXX'}
                </p>
                <p className="text-purple-500 text-[11px] text-center">We'll match it to this credit automatically</p>
              </div>
            )}

            <div className="space-y-2">
              {payInVa && (
                <>
                  <button onClick={() => sharePayIn(showPayIn, payInVa)}
                    className="w-full bg-teal-400 text-white font-semibold rounded-2xl py-3.5">
                    Share pay-in details
                  </button>
                  <button onClick={() => copyPayIn(showPayIn)}
                    className="w-full bg-neutral-100 text-neutral-700 font-semibold rounded-2xl py-3.5">
                    Copy details
                  </button>
                </>
              )}
              <button onClick={() => { if (showPayIn.reference_code) { navigator.clipboard.writeText(showPayIn.reference_code); toast.success('Code copied!') } }}
                className="w-full bg-neutral-100 text-neutral-700 font-semibold rounded-2xl py-3.5">
                Copy narration code
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  )
}