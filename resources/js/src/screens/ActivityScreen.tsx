// ============================================================
// src/screens/ActivityScreen.tsx
// "History" — a unified, filterable + exportable feed blending
// wallet transactions and business ledger entries into one
// chronological timeline. Advanced filters and export live behind
// a modal so the page stays clean.
// ============================================================
import React, { useEffect, useMemo, useState } from 'react'
import { dashboardApi, type ActivityItem } from '../services/api'
import { formatDateTime, formatNaira, koboToNaira } from '../utils/format'
import { FeatureGlyph } from '../components/FeatureGlyph'
import { FeaturePage } from '../components/layout/FeaturePage'
import toast from 'react-hot-toast'

type Direction = 'all' | 'in' | 'out'
type Category = 'all' | 'banking' | 'savings' | 'sale' | 'expense' | 'stock' | 'withdrawal' | 'credit'
type Range = 'all' | 'today' | 'week' | 'month'

interface Row {
  id: string
  at: string
  title: string
  note?: string | null
  kind: Category
  amount_kobo: number
  direction: 'in' | 'out' | 'neutral'
}

export default function ActivityScreen() {
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [showFilter, setShowFilter] = useState(false)

  const [direction, setDirection] = useState<Direction>('all')
  const [category, setCategory] = useState<Category>('all')
  const [range, setRange] = useState<Range>('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const feed = await dashboardApi.recentActivity(100)
        if (cancelled) return
        const merged: Row[] = (feed.data.activities || []).map((a: ActivityItem) => ({
          id: a.id,
          at: a.created_at,
          title: a.title,
          note: a.subtitle || a.origin,
          kind: categoryFor(a),
          amount_kobo: a.amount_kobo,
          direction: a.direction,
        }))
        merged.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
        setRows(merged.slice(0, 300))
      } catch {
        toast.error('Could not load history')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [])

  const shown = useMemo(() => {
    const now = new Date()
    const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
    const fromMs = fromDate ? startOf(new Date(fromDate + 'T00:00:00')) : null
    const toMs = toDate ? startOf(new Date(toDate + 'T00:00:00')) + 86400000 : null
    return rows.filter((r) => {
      if (direction !== 'all' && r.direction !== direction) return false
      if (category !== 'all' && r.kind !== category) return false
      if (range !== 'all') {
        const at = new Date(r.at).getTime()
        if (range === 'today') { if (at < startOf(now)) return false }
        if (range === 'week') { if (at < startOf(now) - 7 * 86400000) return false }
        if (range === 'month') { if (at < startOf(now) - 30 * 86400000) return false }
      }
      const at = new Date(r.at).getTime()
      if (fromMs !== null && at < fromMs) return false
      if (toMs !== null && at >= toMs) return false
      return true
    })
  }, [rows, direction, category, range, fromDate, toDate])

  const totals = useMemo(() => {
    let inSum = 0, outSum = 0
    for (const r of shown) {
      if (r.direction === 'in') inSum += r.amount_kobo
      else if (r.direction === 'out') outSum += r.amount_kobo
    }
    return { inSum, outSum, net: inSum - outSum }
  }, [shown])

  const exportCSV = () => {
    try {
      const header = ['Date', 'Category', 'Activity', 'Details', 'Amount (₦)', 'Direction']
      const lines = shown.map((r) => [
        new Date(r.at).toLocaleString('en-NG'),
        categoryLabel(r.kind),
        r.title || '',
        r.note || '',
        koboToNaira(r.amount_kobo).toFixed(2),
        r.direction === 'neutral' ? 'Transfer' : r.direction,
      ])
      const csv = [header, ...lines].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `daili-history-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('History exported')
    } catch {
      toast.error('Could not export history')
    }
  }

  const activeFilterCount = (direction !== 'all' ? 1 : 0) + (category !== 'all' ? 1 : 0) + (range !== 'all' ? 1 : 0) + (fromDate || toDate ? 1 : 0)

  return (
    <FeaturePage
      feature="history"
      title="History"
      headerRight={
        <div className="flex items-center gap-1.5">
          {shown.length > 0 && (
            <button
              onClick={exportCSV}
              className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-white active:bg-white/20 transition"
            >
              <FeatureGlyph name="export" size={14} />
              Export
            </button>
          )}
          <button
            onClick={() => setShowFilter(true)}
            className={`flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-xl border transition ${activeFilterCount > 0 ? 'bg-white text-purple-700 border-white' : 'bg-white/10 border-white/15 text-white active:bg-white/20'}`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M3 5h18M6 12h12M10 19h4" />
            </svg>
            Filter{activeFilterCount > 0 ? ` · ${activeFilterCount}` : ''}
          </button>
        </div>
      }
    >
      <div className="px-4 pt-4 pb-6 lg:mx-auto lg:max-w-6xl lg:px-8 lg:pt-6 lg:pb-10">
      {/* Balance summary */}
      <div className="grid grid-cols-3 gap-2 mb-4 lg:gap-3 lg:mb-6">
        <div className="surface-card rounded-2xl p-3 lg:rounded-3xl card-soft-sm">
          <p className="text-[10px] text-muted uppercase tracking-wider">Money in</p>
          <p className="text-sm font-bold text-emerald-600">{formatNaira(koboToNaira(totals.inSum))}</p>
        </div>
        <div className="surface-card rounded-2xl p-3 lg:rounded-3xl card-soft-sm">
          <p className="text-[10px] text-muted uppercase tracking-wider">Money out</p>
          <p className="text-sm font-bold text-rose-500">{formatNaira(koboToNaira(totals.outSum))}</p>
        </div>
        <div className="surface-card rounded-2xl p-3 lg:rounded-3xl card-soft-sm">
          <p className="text-[10px] text-muted uppercase tracking-wider">Net</p>
          <p className={`text-sm font-bold ${totals.net >= 0 ? 'text-purple-600' : 'text-rose-500'}`}>{formatNaira(koboToNaira(totals.net))}</p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" /></div>
      ) : shown.length === 0 ? (
        <div className="text-center py-16 text-muted">{rows.length === 0 ? 'No activity yet' : 'No activity matches your filters'}</div>
      ) : (
        <div className="overflow-hidden rounded-2xl surface-card card-soft lg:rounded-3xl">
          <div className="hidden border-b border-surface-border bg-surface-elevated/50 px-5 py-3 text-[10px] font-semibold uppercase tracking-wider text-muted lg:grid lg:grid-cols-[40px_minmax(0,1fr)_130px_140px_18px] lg:items-center lg:gap-3">
            <span />
            <span>Description</span>
            <span>Type</span>
            <span className="text-right">Date</span>
            <span className="text-right">Amount</span>
          </div>
          {shown.map((r) => (
            <div key={r.id} className="flex items-center gap-3 border-b border-surface-border/60 px-4 py-3 last:border-b-0 lg:grid lg:grid-cols-[40px_minmax(0,1fr)_130px_140px_18px] lg:items-center lg:gap-3 lg:px-5 lg:py-3.5">
              <span className={`flex h-9 w-9 items-center justify-center rounded-full text-base ${r.direction === 'out' ? 'bg-rose-400/15' : r.direction === 'in' ? 'bg-emerald-400/15' : 'bg-purple-500/10'}`}>
                {iconFor(r.kind)}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-primary truncate">{r.title}</p>
                {r.note && <p className="text-[10px] text-muted truncate">{r.note}</p>}
                <p className="text-[10px] text-muted lg:hidden">{categoryLabel(r.kind)} · {formatDateTime(r.at)}</p>
              </div>
              <span className="hidden text-xs font-medium text-secondary lg:block">{categoryLabel(r.kind)}</span>
              <p className="hidden text-right text-xs text-muted lg:block">{formatDateTime(r.at)}</p>
              <p className={`text-sm font-bold ${r.direction === 'out' ? 'text-rose-500' : r.direction === 'in' ? 'text-emerald-600' : 'text-secondary'}`}>
                {r.amount_kobo > 0 ? `${r.direction === 'out' ? '−' : r.direction === 'in' ? '+' : ''}${formatNaira(koboToNaira(r.amount_kobo))}` : '—'}
              </p>
            </div>
          ))}
        </div>
      )}

      {showFilter && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50 lg:items-center lg:p-6" onClick={() => setShowFilter(false)}>
          <div
            className="bg-surface-card w-full rounded-t-3xl p-6 max-w-sm mx-auto max-h-[88vh] overflow-y-auto lg:rounded-3xl lg:max-w-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <div className="w-10 h-1 bg-surface-border rounded-full" />
              <button onClick={() => setShowFilter(false)} className="w-8 h-8 -mr-2 flex items-center justify-center rounded-full bg-surface-elevated text-secondary text-sm" aria-label="Close">✕</button>
            </div>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-primary">Filter history</h3>
              {activeFilterCount > 0 && (
                <button
                  onClick={() => { setDirection('all'); setCategory('all'); setRange('all'); setFromDate(''); setToDate('') }}
                  className="text-purple-600 text-xs font-semibold"
                >Reset</button>
              )}
            </div>

            <FilterGroup label="Time period">
              {(['all', 'today', 'week', 'month'] as Range[]).map((r) => (
                <Chip key={r} active={range === r} onClick={() => setRange(r)} label={rangeLabel(r)} />
              ))}
            </FilterGroup>

            <FilterGroup label="Exact date range">
              <div className="flex items-center gap-2 w-full">
                <label className="flex-1">
                  <span className="block text-[10px] text-muted mb-1">From</span>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => { setFromDate(e.target.value); setRange('all') }}
                    className="w-full bg-surface-elevated rounded-xl px-3 py-2.5 text-sm text-primary focus:outline-none"
                  />
                </label>
                <label className="flex-1">
                  <span className="block text-[10px] text-muted mb-1">To</span>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => { setToDate(e.target.value); setRange('all') }}
                    className="w-full bg-surface-elevated rounded-xl px-3 py-2.5 text-sm text-primary focus:outline-none"
                  />
                </label>
              </div>
            </FilterGroup>

            <FilterGroup label="Type">
              {(['all', 'banking', 'savings', 'sale', 'expense', 'stock', 'withdrawal', 'credit'] as Category[]).map((c) => (
                <Chip key={c} active={category === c} onClick={() => setCategory(c)} label={categoryLabel(c)} />
              ))}
            </FilterGroup>

            <FilterGroup label="Direction">
              {(['all', 'in', 'out'] as Direction[]).map((d) => (
                <Chip key={d} active={direction === d} onClick={() => setDirection(d)} label={d === 'in' ? 'Money in' : d === 'out' ? 'Money out' : 'Both'} />
              ))}
            </FilterGroup>

            <button onClick={() => setShowFilter(false)} className="w-full bg-purple-400 text-white font-semibold rounded-2xl py-4">
              Show {shown.length} result{shown.length === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      )}
      </div>
    </FeaturePage>
  )
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <p className="text-secondary text-xs mb-2">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

function Chip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${active ? 'bg-purple-400 text-white border border-purple-400' : 'bg-surface-elevated text-secondary'}`}
    >
      {label}
    </button>
  )
}

function rangeLabel(r: Range): string {
  return r === 'all' ? 'All time' : r === 'today' ? 'Today' : r === 'week' ? 'This week' : 'This month'
}

function categoryFor(a: ActivityItem): Exclude<Category, 'all'> {
  if (a.stream === 'credit') return 'credit'
  if (a.stream === 'inventory') return 'stock'
  if (a.stream === 'ledger') {
    if (a.type === 'sale') return 'sale'
    if (a.type === 'expense') return 'expense'
    if (a.type === 'owner_withdrawal') return 'withdrawal'
    return 'stock'
  }
  if (a.type === 'withdrawal') return 'withdrawal'
  if (a.type === 'save' || a.type === 'auto_save' || a.type === 'unsave') return 'savings'
  return 'banking'
}

function categoryLabel(c: Category): string {
  const map: Record<Category, string> = {
    all: 'All',
    banking: 'Banking',
    savings: 'Savings',
    sale: 'Sales',
    expense: 'Expenses',
    stock: 'Stock',
    withdrawal: 'Withdrawals',
    credit: 'Credit',
  }
  return map[c]
}

function iconFor(kind: Row['kind']): string {
  switch (kind) {
    case 'sale': return '🛒'
    case 'expense': return '🧾'
    case 'stock': return '📦'
    case 'withdrawal': return '💸'
    case 'credit': return '🤝'
    case 'savings': return '🪙'
    default: return '🏦'
  }
}
