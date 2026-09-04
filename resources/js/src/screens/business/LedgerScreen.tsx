import React, { useEffect, useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { businessApi, type LedgerEntry, type LedgerSummary, type InventoryItem } from '../../services/api'
import { useAuthStore, useBusinessStore, useUIStore } from '../../store'
import { FeaturePage } from '../../components/layout/FeaturePage'
import { FeatureGlyph } from '../../components/FeatureGlyph'
import { formatNaira, formatNairaFull, koboToNaira } from '../../utils/format'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

type EntryType = 'sale' | 'expense' | 'withdrawal'

const TYPE_META: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  sale:    { label: 'Sale',    color: '#1D9E75', bg: '#1D9E75', icon: '▲' },
  expense: { label: 'Expense', color: '#D85A30', bg: '#D85A30', icon: '▼' },
  withdrawal: { label: 'Withdraw', color: '#8A2BE2', bg: '#7A5CF0', icon: '↙' },
  stock:   { label: 'Stock',   color: '#BA7517', bg: '#BA7517', icon: '▣' },
}

const ACTIVE_TYPES: EntryType[] = ['sale', 'expense', 'withdrawal']
const TYPE_FILTERS: { key: string; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'sale', label: 'Sales' },
  { key: 'expense', label: 'Expenses' },
  { key: 'withdrawal', label: 'Withdrawn' },
]

export default function LedgerScreen() {
  const { user } = useAuthStore()
  const { profile, setProfile } = useBusinessStore()
  const { openFeature } = useUIStore()
  const [entries, setEntries] = useState<LedgerEntry[]>([])
  const [summary, setSummary] = useState<LedgerSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [showSetup, setShowSetup] = useState(false)
  const [bizName, setBizName] = useState('')
  const [bizType, setBizType] = useState('')
  const [saving, setSaving] = useState(false)
  const [activeType, setActiveType] = useState<EntryType | null>(null)
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState('')
  const [cost, setCost] = useState('')
  const [qty, setQty] = useState('')
  const [unitPrice, setUnitPrice] = useState('')
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([])
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null)
  const [quickQty, setQuickQty] = useState<Record<string, number>>({})
  const [manualMode, setManualMode] = useState(false)
  const [sellingId, setSellingId] = useState<string | null>(null)
  const [receiptFor, setReceiptFor] = useState<{ entry: LedgerEntry; business: string } | null>(null)

  // Filters
  const [dateFilter, setDateFilter] = useState<'today' | 'week' | 'month' | 'all'>('week')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [search, setSearch] = useState('')

  const firstName = user?.full_name?.split(' ')[0] || ''

  const load = async () => {
    try {
      const [{ data: prof }, { data: ledger }, { data: inv }] = await Promise.all([
        businessApi.getProfile(),
        businessApi.ledger.list(),
        businessApi.inventory.list(),
      ])
      setProfile(prof.profile)
      if (!prof.profile) {
        setShowSetup(true)
      }
      setEntries(ledger.entries)
      setSummary(ledger.summary)
      setInventoryItems(inv.items)
    } catch (e) {
      toast.error('Could not load business data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const saveSetup = async () => {
    if (!bizName.trim()) { toast.error('Enter your business name'); return }
    setSaving(true)
    try {
      const { data } = await businessApi.saveProfile({
        business_name: bizName.trim(),
        business_type: bizType || undefined,
      })
      setProfile(data.profile)
      setShowSetup(false)
      toast.success('Business profile saved!')
    } catch {
      toast.error('Could not save profile')
    } finally { setSaving(false) }
  }

  const qtyTotal = ((): number | null => {
    const q = parseFloat(qty)
    const u = parseFloat(unitPrice)
    if (!q || q <= 0 || !u || u <= 0) return null
    return q * u
  })()

  const saleAmt = qtyTotal !== null ? qtyTotal : (parseFloat(amount) || 0)

  const addEntry = async () => {
    if (!activeType) return
    if (activeType === 'sale' && selectedItem) {
      const q = parseInt(qty)
      if (!q || q <= 0) { toast.error('Enter how many you sold'); return }
      const price = unitPrice ? parseFloat(unitPrice) : parseFloat(String(selectedItem.sale_price))
      if (!price || price <= 0) { toast.error('Enter a valid unit price'); return }
      setSaving(true)
      try {
        const { data } = await businessApi.inventory.sell(selectedItem.id, { quantity: q, unit_price: price })
        const entry = data.entry
        setEntries((prev) => [entry, ...prev])
        setSummary((await businessApi.ledger.list()).data.summary)
        setInventoryItems((prev) => prev.map((i) => i.id === selectedItem.id ? { ...i, quantity: i.quantity - q, is_low_stock: i.quantity - q <= i.low_stock_threshold } : i))
        setLabel('')
        setQty('')
        setUnitPrice('')
        setSelectedItem(null)
        setActiveType(null)
        setReceiptFor({ entry, business: profile?.business_name || '' })
        toast.success('Inventory sale recorded!')
      } catch (e: any) {
        toast.error(e?.response?.data?.message || 'Could not record sale')
      } finally { setSaving(false) }
      return
    }
    if (activeType === 'withdrawal') {
      const amt = parseFloat(amount)
      if (!amt || amt <= 0) { toast.error('Enter how much you withdrew'); return }
      setSaving(true)
      try {
        const payload: any = { type: 'expense', entry_type: 'withdrawal', label: label.trim() || undefined, amount: amt, category: 'withdrawal' }
        const { data } = await businessApi.ledger.add(payload)
        setEntries((prev) => [data.entry, ...prev])
        setSummary(data.summary)
        setLabel('')
        setAmount('')
        setActiveType(null)
        toast.success('Withdrawal recorded!')
      } catch {
        toast.error('Could not record withdrawal')
      } finally { setSaving(false) }
      return
    }

    const cst = cost.trim() ? parseFloat(cost) : 0
    if (!label.trim()) { toast.error('Describe the item'); return }
    const amt = qtyTotal ?? (parseFloat(amount))
    if (!amt || amt <= 0) { toast.error('Enter a valid amount (or quantity and unit price)'); return }
    setSaving(true)
    try {
      const payload: any = { type: activeType, label: label.trim(), category: activeType, stock_ref: label.trim() }
      if (qtyTotal) {
        payload.qty = parseInt(qty, 10)
        payload.unit_price = parseFloat(unitPrice)
      } else {
        payload.amount = amt
      }
      if (activeType === 'sale' && cst > 0) payload.cost = cst
      const { data } = await businessApi.ledger.add(payload)
      setEntries((prev) => [data.entry, ...prev])
      setSummary(data.summary)
      setLabel('')
      setAmount('')
      setCost('')
      setQty('')
      setUnitPrice('')
      setActiveType(null)
      if (activeType === 'sale') setReceiptFor({ entry: data.entry, business: profile?.business_name || '' })
      toast.success(`${TYPE_META[activeType].label} recorded!`)
    } catch {
      toast.error('Could not add entry')
    } finally { setSaving(false) }
  }

  const quickSell = async (item: InventoryItem) => {
    const q = quickQty[item.id] || 1
    if (q <= 0) { toast.error('Enter how many you sold'); return }
    if (q > item.quantity) { toast.error(`Only ${item.quantity} in stock`); return }
    const price = item.sale_price || 0
    if (!price || price <= 0) { toast.error('This item has no sale price'); return }
    setSellingId(item.id)
    try {
      const { data } = await businessApi.inventory.sell(item.id, { quantity: q, unit_price: price })
      const entry = data.entry
      setEntries((prev) => [entry, ...prev])
      setSummary((await businessApi.ledger.list()).data.summary)
      setInventoryItems((prev) => prev.map((i) => i.id === item.id ? { ...i, quantity: i.quantity - q, is_low_stock: i.quantity - q <= i.low_stock_threshold } : i))
      setQuickQty((prev) => ({ ...prev, [item.id]: 1 }))
      setReceiptFor({ entry, business: profile?.business_name || '' })
      toast.success(`Sold ${q} × ${item.name}`)
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not record sale')
    } finally { setSellingId(null) }
  }

  const buildReceiptText = (entry: LedgerEntry, business: string) => {
    const when = entry.entry_date ? new Date(entry.entry_date).toLocaleString() : '—'
    const qty = entry.quantity ?? 1
    const unit = entry.unit_price_kobo != null ? koboToNaira(entry.unit_price_kobo) : null
    const lines = [
      'DAILI · Sale Receipt',
      business ? `${business}` : '',
      '────────────────────',
      `Item:      ${entry.label}`,
      qty ? `Qty:       ${qty}` : '',
      unit !== null ? `Unit:      ${formatNairaFull(unit)}` : '',
      `Total:     ${formatNairaFull(koboToNaira(entry.amount_kobo))}`,
      `Reference: ${entry.id.slice(0, 8).toUpperCase()}`,
      `Date:      ${when}`,
      '────────────────────',
      'Thank you for your patronage!',
    ].filter(Boolean)
    return lines.join('\n')
  }

  const shareReceipt = async () => {
    if (!receiptFor) return
    const text = buildReceiptText(receiptFor.entry, receiptFor.business)
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: 'Sale receipt', text })
        setReceiptFor(null)
      } else {
        await navigator.clipboard.writeText(text)
        toast.success('Receipt copied!')
      }
    } catch (e: any) {
      if (e?.name !== 'AbortError') toast.error('Could not share receipt')
    }
  }

  const todayNet = summary ? koboToNaira(summary.net_kobo) : 0
  const todaySales = summary ? koboToNaira(summary.sales_kobo) : 0
  const todayExpense = summary ? koboToNaira(summary.expense_kobo) : 0
  const todayWithdrawals = summary ? koboToNaira(summary.withdrawals_kobo || 0) : 0

  // In-range entries (date) — used for stats, chart and the list.
  const inRangeEntries = useMemo(() => {
    const now = new Date()
    return entries.filter((e) => {
      const entryDate = new Date(e.entry_date)
      if (dateFilter === 'today') { return entryDate.toDateString() === now.toDateString() }
      if (dateFilter === 'week') { return entryDate >= new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) }
      if (dateFilter === 'month') { return entryDate.getMonth() === now.getMonth() && entryDate.getFullYear() === now.getFullYear() }
      return true
    })
  }, [entries, dateFilter])

  // Range KPIs
  const rangeStats = useMemo(() => {
    let sales = 0, expense = 0, withdrawal = 0
    for (const e of inRangeEntries) {
      const isWith = e.entry_type === 'withdrawal'
      if (isWith) withdrawal += e.amount_kobo
      else if (e.type === 'sale') sales += e.amount_kobo
      else if (e.type === 'expense') expense += e.amount_kobo
    }
    return { sales, expense, withdrawal, net: sales - expense - withdrawal }
  }, [inRangeEntries])

  // Income vs expense chart — last 7 days (including today).
  const chartData = useMemo(() => {
    const days: { key: string; label: string; Sales: number; Expenses: number }[] = []
    const today = new Date()
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)
      days.push({ key: d.toDateString(), label: d.toLocaleDateString('en-GB', { weekday: 'short' }), Sales: 0, Expenses: 0 })
    }
    const byKey = new Map(days.map((d) => [d.key, d]))
    for (const e of entries) {
      const d = byKey.get(new Date(e.entry_date).toDateString())
      if (!d) continue
      if (e.entry_type === 'withdrawal') continue
      if (e.type === 'sale') d.Sales += e.amount_kobo
      else if (e.type === 'expense') d.Expenses += e.amount_kobo
    }
    return days.map((d) => ({
      name: d.label,
      Sales: +(koboToNaira(d.Sales).toFixed(0)),
      Expenses: +(koboToNaira(d.Expenses).toFixed(0)),
    }))
  }, [entries])

  // Combined filters for the list.
  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase()
    return inRangeEntries.filter((e) => {
      if (typeFilter !== 'all') {
        const key = e.entry_type === 'withdrawal' ? 'withdrawal' : e.type
        if (key !== typeFilter) return false
      }
      if (q && !(e.label || '').toLowerCase().includes(q) && !(e.category || '').toLowerCase().includes(q)) return false
      return true
    })
  }, [inRangeEntries, typeFilter, search])

  // Export to CSV
  const exportToCSV = () => {
    const headers = ['Date', 'Type', 'Label', 'Amount (₦)', 'Category', 'Qty', 'Unit Price (₦)']
    const rows = filteredEntries.map((e) => {
      const meta = e.entry_type === 'withdrawal' ? TYPE_META.withdrawal : TYPE_META[e.type]
      const date = new Date(e.entry_date).toLocaleDateString('en-NG')
      const type = meta.label
      const label = e.label || ''
      const amount = koboToNaira(e.amount_kobo).toFixed(2)
      const category = e.category || ''
      const qty = e.quantity ?? ''
      const unitPrice = e.unit_price_kobo != null ? koboToNaira(e.unit_price_kobo).toFixed(2) : ''
      return [date, type, label, amount, category, qty, unitPrice]
    })
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${v}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `ledger-${dateFilter}-${new Date().toISOString().split('T')[0]}.csv`
    link.click()
    toast.success('Ledger exported!')
  }

  // Export the currently filtered entries to a PDF file.
  const exportToPDF = () => {
    const doc = new jsPDF()
    const title = profile?.business_name || `${firstName}'s Business`
    doc.setFontSize(16)
    doc.setFont('helvetica', 'bold')
    doc.text(title, 14, 20)
    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(90, 90, 90)
    doc.text(`Ledger · ${rangePrefix.toLowerCase()} · generated ${new Date().toLocaleDateString('en-GB')}`, 14, 27)
    doc.setTextColor(0, 0, 0)

    const kpis = [
      ['Net', 'Sales', 'Expenses', 'Withdrawn'],
      [
        formatNaira(koboToNaira(rangeStats.net)),
        formatNaira(koboToNaira(rangeStats.sales)),
        formatNaira(koboToNaira(rangeStats.expense)),
        formatNaira(koboToNaira(rangeStats.withdrawal)),
      ],
    ]
    autoTable(doc, {
      startY: 33,
      head: [kpis[0]],
      body: [kpis[1]],
      theme: 'grid',
      headStyles: { fillColor: [15, 110, 86], fontSize: 9 },
      bodyStyles: { fontSize: 10, fontStyle: 'bold' },
      margin: { left: 14, right: 14 },
    })

    const rows = filteredEntries.map((e) => {
      const meta = e.entry_type === 'withdrawal' ? TYPE_META.withdrawal : TYPE_META[e.type]
      const date = new Date(e.entry_date).toLocaleDateString('en-GB')
      const type = meta.label
      const label = e.label || '—'
      const amount = (e.entry_type === 'withdrawal' || e.type === 'expense' ? '-' : '+') + formatNaira(koboToNaira(e.amount_kobo))
      const qty = e.quantity ?? ''
      return [date, type, label, qty === '' ? '' : String(qty), amount]
    })

    autoTable(doc, {
      startY: (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 10 : 48,
      head: [['Date', 'Type', 'Label', 'Qty', 'Amount']],
      body: rows,
      theme: 'striped',
      headStyles: { fillColor: [127, 119, 221], fontSize: 9 },
      bodyStyles: { fontSize: 9 },
      columnStyles: { 4: { halign: 'right', fontStyle: 'bold', cellWidth: 34 } },
      margin: { left: 14, right: 14 },
    })

    doc.save(`ledger-${dateFilter}-${new Date().toISOString().split('T')[0]}.pdf`)
    toast.success('Ledger PDF exported!')
  }

  const rangePrefix = dateFilter === 'today' ? 'Today' : dateFilter === 'week' ? 'This week' : dateFilter === 'month' ? 'This month' : 'All time'

  return (
    <div className="pb-6">
      {/* Setup modal */}
      {showSetup && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50" onClick={() => setShowSetup(false)}>
          <motion.div initial={{ y: 100 }} animate={{ y: 0 }} className="bg-white w-full rounded-t-3xl p-6 max-w-sm mx-auto"
            onClick={(e) => e.stopPropagation()}>
            <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-5" />
            <h3 className="text-xl font-semibold text-neutral-900 mb-1">Set up your business</h3>
            <p className="text-neutral-500 text-sm mb-5">Start tracking sales, expenses and stock in under a minute.</p>
            <div className="space-y-3 mb-5">
              <input value={bizName} onChange={(e) => setBizName(e.target.value)} placeholder="Business name (e.g. Chidi's Store)"
                className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl px-4 py-3.5 text-neutral-900 placeholder:text-neutral-400 focus:border-purple-400 focus:outline-none" />
              <select value={bizType} onChange={(e) => setBizType(e.target.value)}
                className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl px-4 py-3.5 text-neutral-900 focus:border-purple-400 focus:outline-none">
                <option value="">Select business type</option>
                {['Store', 'Market Trader', 'Kiosk', 'Restaurant', 'Agriculture', 'Services', 'Other'].map((x) => (
                  <option key={x} value={x.toLowerCase()}>{x}</option>
                ))}
              </select>
            </div>
            <button onClick={saveSetup} disabled={saving}
              className="w-full bg-purple-400 disabled:opacity-50 text-white font-semibold rounded-2xl py-4">
              {saving ? 'Saving...' : 'Start tracking'}
            </button>
          </motion.div>
        </div>
      )}

      {/* Shared page hero */}
      <FeaturePage
        feature="ledger"
        eyebrow="Good day,"
        title={`${profile?.business_name || firstName}'s Business${profile?.business_type ? ` · ${profile.business_type}` : ''}`}
        subtitle="Income, expenses & withdrawals"
        actions={
          filteredEntries.length > 0 && !loading ? (
            <div className="flex items-center gap-1.5">
              <button
                onClick={exportToPDF}
                className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-white/10 text-white active:bg-white/20 transition"
              >
                PDF
              </button>
              <button
                onClick={exportToCSV}
                className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-white/10 text-white active:bg-white/20 transition"
              >
                <FeatureGlyph name="export" size={13} />
                CSV
              </button>
            </div>
          ) : undefined
        }
      >
        {/* KPI hero band */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="px-4 pt-4"
        >
          <div className="relative bg-gradient-to-br from-teal-500 via-emerald-600 to-emerald-800 rounded-2xl p-5 overflow-hidden shadow-lg">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/4" />
            <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/4" />

            <div className="relative z-10">
              <p className="text-emerald-100 text-[10px] tracking-wider uppercase mb-1">Net {rangePrefix.toLowerCase()} (retained)</p>
              <p className="text-3xl font-bold tracking-tight text-white">{formatNairaFull(koboToNaira(rangeStats.net))}</p>

              <div className="flex gap-2 mt-4">
                <div className="flex-1 bg-white/10 rounded-xl px-3 py-2.5">
                  <p className="text-emerald-100 text-[10px]">Sales</p>
                  <p className="text-white text-sm font-bold">{formatNairaFull(koboToNaira(rangeStats.sales))}</p>
                </div>
                <div className="flex-1 bg-white/10 rounded-xl px-3 py-2.5">
                  <p className="text-emerald-100 text-[10px]">Expenses</p>
                  <p className="text-white text-sm font-bold">{formatNairaFull(koboToNaira(rangeStats.expense))}</p>
                </div>
                <div className="flex-1 bg-white/10 rounded-xl px-3 py-2.5">
                  <p className="text-emerald-100 text-[10px]">Withdrawn</p>
                  <p className="text-amber-200 text-sm font-bold">{formatNairaFull(koboToNaira(rangeStats.withdrawal))}</p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </FeaturePage>

      {/* Income vs expense chart */}
      <div className="px-4 mt-4">
        <div className="surface-card rounded-2xl p-4 border border-surface-border">
          <p className="text-secondary text-xs font-semibold tracking-wider mb-3">INCOME VS EXPENSES — LAST 7 DAYS</p>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barGap={2}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-border)" vertical={false} />
                <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis hide />
                <Tooltip
                  contentStyle={{ background: 'var(--surface-elevated)', border: '1px solid var(--surface-border)', borderRadius: 8, color: 'var(--text-primary)' }}
                  labelStyle={{ color: 'var(--text-muted)' }}
                />
                <Bar dataKey="Sales" radius={[6, 6, 0, 0]} fill="#1D9E75" />
                <Bar dataKey="Expenses" radius={[6, 6, 0, 0]} fill="#D85A30" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center gap-4 mt-2 text-[11px] text-muted">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: '#1D9E75' }} /> Sales</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: '#D85A30' }} /> Expenses</span>
          </div>
        </div>
      </div>

      {/* Record entry — action cards */}
      <div className="px-4 mt-4">
        <p className="text-secondary text-xs font-semibold tracking-wider mb-2">Record today</p>
        <div className="grid grid-cols-4 gap-2">
          {ACTIVE_TYPES.map((t) => (
            <motion.button
              key={t}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                if (t === 'sale') { openFeature('sale'); return }
                if (t === 'expense') { openFeature('expense'); return }
                setActiveType(t); setLabel(''); setAmount(''); setCost(''); setQty(''); setUnitPrice(''); setSelectedItem(null); setManualMode(false)
              }}
              className="relative bg-gradient-to-br rounded-2xl p-3 text-center overflow-hidden shadow-lg"
              style={{
                background: t === 'sale' ? 'linear-gradient(135deg,#1D9E75,#147A58)' :
                             t === 'expense' ? 'linear-gradient(135deg,#D85A30,#A8431F)' :
                             'linear-gradient(135deg,#7A5CF0,#5A3FD6)',
              }}
            >
              <div className="absolute top-0 right-0 w-16 h-16 bg-white/10 rounded-full -translate-y-1/3 translate-x-1/3" />
              <div className="relative z-10">
                <span className="block w-8 h-8 mx-auto mb-1.5 rounded-full bg-white/20 flex items-center justify-center text-white text-sm">
                  {TYPE_META[t].icon}
                </span>
                <p className="text-white text-[11px] font-semibold capitalize">{TYPE_META[t].label}</p>
              </div>
            </motion.button>
          ))}
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={() => openFeature('inventory')}
            className="relative bg-gradient-to-br rounded-2xl p-3 text-center overflow-hidden shadow-lg"
            style={{ background: 'linear-gradient(135deg,#BA7517,#8A5210)' }}
          >
            <div className="absolute top-0 right-0 w-16 h-16 bg-white/10 rounded-full -translate-y-1/3 translate-x-1/3" />
            <div className="relative z-10">
              <span className="block w-8 h-8 mx-auto mb-1.5 rounded-full bg-white/20 flex items-center justify-center text-white text-sm">▣</span>
              <p className="text-white text-[11px] font-semibold capitalize">Inventory</p>
            </div>
          </motion.button>
        </div>
      </div>

      {/* Add entry modal */}
      {activeType && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50" onClick={() => setActiveType(null)}>
          <motion.div initial={{ y: 100 }} animate={{ y: 0 }} className="bg-white w-full rounded-t-3xl p-6 max-w-sm mx-auto"
            onClick={(e) => e.stopPropagation()}>
            <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-5" />
            <div className="flex items-center gap-3 mb-5">
              <span className="w-11 h-11 rounded-full flex items-center justify-center text-white text-lg" style={{ background: TYPE_META[activeType].bg }}>
                {TYPE_META[activeType].icon}
              </span>
              <div>
                <h3 className="text-neutral-900 text-lg font-semibold">{activeType === 'withdrawal' ? 'Owner withdrawal' : `New ${TYPE_META[activeType].label}`}</h3>
                <p className="text-neutral-500 text-xs">{activeType === 'withdrawal' ? 'Cash taken out for yourself' : `Record a ${TYPE_META[activeType].label.toLowerCase()} for today`}</p>
              </div>
            </div>
            {activeType === 'sale' && !manualMode && inventoryItems.length > 0 && (
              <div className="space-y-2 mb-5">
                <p className="text-[11px] text-neutral-500 font-medium">Tap Sell to record a sale instantly</p>
                {inventoryItems.map((it) => {
                  const q = quickQty[it.id] || 1
                  return (
                    <div key={it.id} className={`flex items-center gap-3 rounded-2xl border border-neutral-200 p-3 ${it.quantity <= 0 ? 'opacity-50' : ''}`}>
                      <div className="flex-1 min-w-0">
                        <p className="text-neutral-900 text-sm font-semibold truncate">{it.name}</p>
                        <p className="text-neutral-500 text-[11px]">{it.quantity} in stock · {formatNairaFull(it.sale_price || 0)}/unit</p>
                      </div>
                      {it.quantity > 0 && (
                        <div className="flex items-center gap-2">
                          <button onClick={() => setQuickQty((p) => ({ ...p, [it.id]: Math.max(1, q - 1) }))} className="w-8 h-8 rounded-full bg-neutral-100 text-neutral-600 font-bold">−</button>
                          <span className="w-6 text-center text-sm font-bold text-neutral-900">{q}</span>
                          <button onClick={() => setQuickQty((p) => ({ ...p, [it.id]: Math.min(it.quantity, q + 1) }))} className="w-8 h-8 rounded-full bg-neutral-100 text-neutral-600 font-bold">+</button>
                        </div>
                      )}
                      <button
                        onClick={() => quickSell(it)}
                        disabled={it.quantity <= 0 || sellingId === it.id}
                        className="shrink-0 bg-teal-500 text-white text-sm font-semibold rounded-xl px-4 py-2.5 disabled:opacity-50"
                      >
                        {sellingId === it.id ? '…' : 'Sell'}
                      </button>
                    </div>
                  )
                })}
                <button onClick={() => setManualMode(true)} className="w-full text-purple-600 text-[11px] font-semibold py-1">Record a manual sale instead</button>
              </div>
            )}
            {!(activeType === 'sale' && !manualMode && inventoryItems.length > 0) && (
            <div className="space-y-3 mb-5">
              {activeType !== 'withdrawal' && (
                <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={`Item / ${activeType} description`}
                  className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl px-4 py-3.5 text-neutral-900 placeholder:text-neutral-400 focus:border-purple-400 focus:outline-none" />
              )}
              {activeType === 'withdrawal' && (
                <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Note (optional)"
                  className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl px-4 py-3.5 text-neutral-900 placeholder:text-neutral-400 focus:border-purple-400 focus:outline-none" />
              )}

              {activeType === 'sale' && (
                <div>
                  <p className="text-[11px] text-neutral-500 font-medium mb-1.5">Sell from inventory (optional)</p>
                  {inventoryItems.length === 0 ? (
                    <p className="text-xs text-neutral-400">No inventory items yet — this will be recorded as a manual sale.</p>
                  ) : (
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      <button
                        onClick={() => { setSelectedItem(null); setQty(''); setUnitPrice('') }}
                        className={`shrink-0 px-3 py-2 rounded-xl text-xs font-medium border ${selectedItem === null ? 'bg-purple-50 border-purple-300 text-purple-700' : 'bg-white border-neutral-200 text-neutral-600'}`}
                      >
                        Manual
                      </button>
                      {inventoryItems.map((it) => (
                        <button
                          key={it.id}
                          onClick={() => { setSelectedItem(it); setQty(''); setUnitPrice(it.sale_price ? String(it.sale_price) : '') }}
                          disabled={it.quantity <= 0}
                          className={`shrink-0 px-3 py-2 rounded-xl text-xs font-medium border disabled:opacity-40 ${selectedItem?.id === it.id ? 'bg-purple-50 border-purple-300 text-purple-700' : 'bg-white border-neutral-200 text-neutral-600'}`}
                        >
                          {it.name}{it.quantity <= 0 ? ' (out)' : ''}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeType === 'sale' && (
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 text-xs">Qty</span>
                    <input value={qty} onChange={(e) => setQty(e.target.value)} type="number" min="1" placeholder="0"
                      className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl pl-11 pr-3 py-3.5 text-neutral-900 placeholder:text-neutral-400 focus:border-purple-400 focus:outline-none" />
                  </div>
                  <div className="flex-1 relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 text-xs">₦/unit</span>
                    <input value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} type="number" placeholder="0"
                      className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl pl-12 pr-3 py-3.5 text-neutral-900 placeholder:text-neutral-400 focus:border-purple-400 focus:outline-none" />
                  </div>
                </div>
              )}

              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400">₦</span>
                <input
                  value={qtyTotal !== null ? String(qtyTotal) : amount}
                  onChange={(e) => { if (qtyTotal === null) setAmount(e.target.value) }}
                  type="number"
                  readOnly={qtyTotal !== null}
                  placeholder={activeType === 'withdrawal' ? 'Amount withdrawn' : activeType === 'sale' ? 'Total from qty × unit price' : 'Amount'}
                  className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl pl-9 pr-4 py-3.5 text-neutral-900 placeholder:text-neutral-400 focus:border-purple-400 focus:outline-none disabled:opacity-60" autoFocus
                />
              </div>

              {activeType === 'sale' && (
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400">₦</span>
                  <input value={cost} onChange={(e) => setCost(e.target.value)} type="number"
                    placeholder="Cost of goods sold (for profit)"
                    className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl pl-9 pr-4 py-3.5 text-neutral-900 placeholder:text-neutral-400 focus:border-purple-400 focus:outline-none" />
                </div>
              )}

              {activeType === 'sale' && cost.trim() !== '' && parseFloat(cost) > 0 && saleAmt > 0 && (
                <p className="text-[11px] text-neutral-500 -mt-1">
                  Profit on this sale: <span className="font-semibold text-teal-700">{formatNairaFull(saleAmt - parseFloat(cost))}</span>
                </p>
              )}
            </div>
            )}
            {!(activeType === 'sale' && !manualMode && inventoryItems.length > 0) && (
            <div className="flex gap-3">
              <button onClick={() => { setActiveType(null); setCost(''); setQty(''); setUnitPrice('') }}
                className="flex-1 bg-neutral-100 text-neutral-600 font-medium rounded-2xl py-4">Cancel</button>
              <button onClick={addEntry} disabled={saving}
                className="flex-1 text-white font-semibold rounded-2xl py-4 disabled:opacity-50"
                style={{ background: TYPE_META[activeType].color }}>
                {saving ? 'Saving...' : activeType === 'withdrawal' ? 'Withdraw' : `Add ${TYPE_META[activeType].label}`}
              </button>
            </div>
            )}
          </motion.div>
        </div>
      )}

      {/* Entries — filter bar + list */}
      <div className="px-4 mt-5">
        <div className="flex items-center justify-between mb-3">
          <p className="text-secondary text-xs font-semibold tracking-wider">
            {loading ? 'Loading...' : rangePrefix + ' entries'}
          </p>
          {filteredEntries.length > 0 && !loading && (
            <span className="text-muted text-[10px]">{filteredEntries.length} {filteredEntries.length === 1 ? 'entry' : 'entries'}</span>
          )}
        </div>

        {/* Type filter chips */}
        <div className="flex gap-1.5 overflow-x-auto pb-2 mb-3">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setTypeFilter(f.key)}
              className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-medium border transition ${typeFilter === f.key ? 'bg-purple-400 text-white border-purple-400' : 'surface-card border-surface-border text-muted'}`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Search + date range */}
        <div className="flex items-center gap-2 mb-4">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted text-sm">🔍</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search entries"
              className="w-full surface-card border border-surface-border rounded-xl pl-9 pr-3 py-2.5 text-sm text-primary placeholder:text-muted focus:border-purple-400 focus:outline-none"
            />
          </div>
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as any)}
            className="surface-card border border-surface-border rounded-xl px-3 py-2.5 text-sm text-primary focus:border-purple-400 focus:outline-none"
          >
            <option value="today">Today</option>
            <option value="week">This Week</option>
            <option value="month">This Month</option>
            <option value="all">All Time</option>
          </select>
        </div>

        {filteredEntries.length === 0 && !loading ? (
          <div className="surface-card rounded-2xl p-6 text-center border border-surface-border">
            <p className="text-primary text-sm font-medium mb-1">No entries yet</p>
            <p className="text-muted text-xs">Tap a record button above to log your first sale, expense or withdrawal.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredEntries.map((e) => {
              const meta = e.entry_type === 'withdrawal' ? TYPE_META.withdrawal : TYPE_META[e.type]
              const isWithdrawal = e.entry_type === 'withdrawal'
              const margin = e.type === 'sale' && e.cost_kobo != null ? e.amount_kobo - e.cost_kobo : null
              return (
                <div key={e.id} className="surface-card rounded-xl p-3 flex items-center gap-3 border border-surface-border">
                  <span className="w-9 h-9 rounded-full flex items-center justify-center text-xs text-white" style={{ background: meta.bg }}>
                    {meta.icon}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-primary text-sm font-medium truncate">{e.label}</p>
                    <p className="text-muted text-[10px] capitalize">{isWithdrawal ? 'withdrawal' : e.type} · {new Date(e.entry_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
                    {margin !== null && margin > 0 && (
                      <p className="text-[10px] text-teal-700 font-medium">+{formatNairaFull(koboToNaira(margin))} profit</p>
                    )}
                  </div>
                  <p className={"text-sm font-semibold " + (isWithdrawal || e.type === 'expense' ? 'text-coral-600' : 'text-teal-600')}>
                    {isWithdrawal || e.type === 'expense' ? '-' : '+'}{formatNairaFull(koboToNaira(e.amount_kobo))}
                  </p>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Receipt share modal */}
      {receiptFor && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50" onClick={() => setReceiptFor(null)}>
          <motion.div initial={{ y: 100 }} animate={{ y: 0 }} className="bg-white w-full rounded-t-3xl p-6 max-w-sm mx-auto"
            onClick={(e) => e.stopPropagation()}>
            <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-5" />
            <h3 className="text-lg font-semibold text-neutral-900 mb-1">Sale receipt</h3>
            <p className="text-neutral-500 text-xs mb-4">Share it with your customer</p>
            <pre className="bg-neutral-100 rounded-2xl p-4 text-neutral-800 text-xs leading-relaxed whitespace-pre-wrap mb-4">{buildReceiptText(receiptFor.entry, receiptFor.business)}</pre>
            <div className="space-y-2">
              <button onClick={shareReceipt} className="w-full bg-teal-400 text-white font-semibold rounded-2xl py-3.5">
                Share receipt
              </button>
              <button onClick={() => setReceiptFor(null)} className="w-full bg-neutral-100 text-neutral-700 font-semibold rounded-2xl py-3.5">
                Done
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  )
}
