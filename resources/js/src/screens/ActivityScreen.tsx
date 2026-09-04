// ============================================================
// src/screens/ActivityScreen.tsx
// "History" — a unified, filterable + exportable feed blending
// wallet transactions and business ledger entries into one
// chronological timeline. Advanced filters and export live behind
// a modal so the page stays clean.
// ============================================================
import React, { useEffect, useMemo, useState } from 'react'
import { transactionsApi, businessApi, type LedgerEntry, type Transaction } from '../services/api'
import { formatNaira, koboToNaira, timeAgo } from '../utils/format'
import { FeatureGlyph } from '../components/FeatureGlyph'
import toast from 'react-hot-toast'

type Direction = 'all' | 'in' | 'out'
type Category = 'all' | 'savings' | 'sale' | 'expense' | 'stock' | 'withdrawal'
type Range = 'all' | 'today' | 'week' | 'month'

interface Row {
  id: string
  at: string
  title: string
  note?: string | null
  kind: 'savings' | 'sale' | 'expense' | 'stock' | 'withdrawal'
  amount_kobo: number
  direction: 'in' | 'out'
}

export default function ActivityScreen() {
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [showFilter, setShowFilter] = useState(false)

  const [direction, setDirection] = useState<Direction>('all')
  const [category, setCategory] = useState<Category>('all')
  const [range, setRange] = useState<Range>('all')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [tx, ledger] = await Promise.allSettled([
          transactionsApi.list(),
          businessApi.ledger.list({ all: true }),
        ])
        if (cancelled) return
        const merged: Row[] = []
        if (tx.status === 'fulfilled') {
          ;(tx.value.data.transactions || []).forEach((t: Transaction) => {
            const isOut = t.type === 'withdrawal'
            merged.push({
              id: t.id,
              at: t.created_at,
              title: t.description || labelForSavings(t.type),
              note: t.reference,
              kind: isOut ? 'withdrawal' : 'savings',
              amount_kobo: t.amount_kobo,
              direction: isOut ? 'out' : 'in',
            })
          })
        }
        if (ledger.status === 'fulfilled') {
          ;(ledger.value.data.entries || []).forEach((e: LedgerEntry) => {
            const dir = e.type === 'expense' ? 'out' : 'in'
            merged.push({
              id: e.id,
              at: e.entry_date,
              title: e.label,
              note: e.note,
              kind: e.type,
              amount_kobo: e.amount_kobo,
              direction: dir,
            })
          })
        }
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
    return rows.filter((r) => {
      if (direction !== 'all' && r.direction !== direction) return false
      if (category !== 'all' && r.kind !== category) return false
      if (range !== 'all') {
        const at = new Date(r.at).getTime()
        if (range === 'today') { if (at < startOf(now)) return false }
        if (range === 'week') { if (at < startOf(now) - 7 * 86400000) return false }
        if (range === 'month') { if (at < startOf(now) - 30 * 86400000) return false }
      }
      return true
    })
  }, [rows, direction, category, range])

  const totals = useMemo(() => {
    let inSum = 0, outSum = 0
    for (const r of shown) { if (r.direction === 'in') inSum += r.amount_kobo; else outSum += r.amount_kobo }
    return { inSum, outSum, net: inSum - outSum }
  }, [shown])

  const exportCSV = () => {
    try {
      const header = ['Date', 'Type', 'Description', 'Amount (₦)', 'Direction']
      const lines = shown.map((r) => [
        new Date(r.at).toLocaleString('en-NG'),
        r.kind,
        (r.title || '') + (r.note ? ` (${r.note})` : ''),
        koboToNaira(r.amount_kobo).toFixed(2),
        r.direction,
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

  const activeFilterCount = (direction !== 'all' ? 1 : 0) + (category !== 'all' ? 1 : 0) + (range !== 'all' ? 1 : 0)

  return (
    <div className="pb-6 px-4">
      <div className="flex items-center justify-between pt-4 mb-1">
        <h1 className="text-xl font-semibold text-primary">History</h1>
        <div className="flex items-center gap-2">
          {shown.length > 0 && (
            <button
              onClick={exportCSV}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl surface-card border surface-border text-secondary active:bg-surface-hover transition"
            >
              <FeatureGlyph name="export" size={14} />
              Export
            </button>
          )}
          <button
            onClick={() => setShowFilter(true)}
            className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border transition ${activeFilterCount > 0 ? 'bg-purple-400 text-white border-purple-400' : 'surface-card text-secondary border-surface-border'}`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M3 5h18M6 12h12M10 19h4" />
            </svg>
            Filter{activeFilterCount > 0 ? ` · ${activeFilterCount}` : ''}
          </button>
        </div>
      </div>
      <p className="text-xs text-muted mb-4">All your money & business movements in one place</p>

      {/* Balance summary */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="surface-card rounded-2xl p-3 border surface-border">
          <p className="text-[10px] text-muted uppercase tracking-wider">Money in</p>
          <p className="text-sm font-bold text-emerald-600">{formatNaira(koboToNaira(totals.inSum))}</p>
        </div>
        <div className="surface-card rounded-2xl p-3 border surface-border">
          <p className="text-[10px] text-muted uppercase tracking-wider">Money out</p>
          <p className="text-sm font-bold text-rose-500">{formatNaira(koboToNaira(totals.outSum))}</p>
        </div>
        <div className="surface-card rounded-2xl p-3 border surface-border">
          <p className="text-[10px] text-muted uppercase tracking-wider">Net</p>
          <p className={`text-sm font-bold ${totals.net >= 0 ? 'text-purple-600' : 'text-rose-500'}`}>{formatNaira(koboToNaira(totals.net))}</p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" /></div>
      ) : shown.length === 0 ? (
        <div className="text-center py-16 text-muted">{rows.length === 0 ? 'No activity yet' : 'No activity matches your filters'}</div>
      ) : (
        <div className="overflow-hidden rounded-2xl border surface-border surface-card divide-y surface-border">
          {shown.map((r) => (
            <div key={r.id} className="flex items-center gap-3 px-4 py-3">
              <span className={`flex h-9 w-9 items-center justify-center rounded-full text-base ${r.kind === 'expense' || r.kind === 'withdrawal' ? 'bg-rose-50' : 'bg-emerald-50'}`}>
                {iconFor(r.kind)}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-primary truncate">{r.title}</p>
                <p className="text-[10px] text-muted capitalize">{r.kind} · {timeAgo(r.at)}</p>
              </div>
              <p className={`text-sm font-bold ${r.direction === 'out' ? 'text-rose-500' : 'text-emerald-600'}`}>
                {r.direction === 'out' ? '−' : '+'}{formatNaira(koboToNaira(r.amount_kobo))}
              </p>
            </div>
          ))}
        </div>
      )}

      {showFilter && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50" onClick={() => setShowFilter(false)}>
          <div
            className="bg-white w-full rounded-t-3xl p-6 max-w-sm mx-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-5" />
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-neutral-900">Filter history</h3>
              {activeFilterCount > 0 && (
                <button
                  onClick={() => { setDirection('all'); setCategory('all'); setRange('all') }}
                  className="text-purple-600 text-xs font-semibold"
                >Reset</button>
              )}
            </div>

            <FilterGroup label="Time period">
              {(['all', 'today', 'week', 'month'] as Range[]).map((r) => (
                <Chip key={r} active={range === r} onClick={() => setRange(r)} label={rangeLabel(r)} />
              ))}
            </FilterGroup>

            <FilterGroup label="Type">
              {(['all', 'savings', 'sale', 'expense', 'stock', 'withdrawal'] as Category[]).map((c) => (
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
  )
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <p className="text-neutral-500 text-xs mb-2">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

function Chip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${active ? 'bg-purple-400 text-white border-purple-400' : 'bg-neutral-100 text-neutral-600 border-neutral-200'}`}
    >
      {label}
    </button>
  )
}

function rangeLabel(r: Range): string {
  return r === 'all' ? 'All time' : r === 'today' ? 'Today' : r === 'week' ? 'This week' : 'This month'
}

function categoryLabel(c: Category): string {
  const map: Record<Category, string> = { all: 'All', savings: 'Savings', sale: 'Sales', expense: 'Expenses', stock: 'Stock', withdrawal: 'Withdrawals' }
  return map[c]
}

function labelForSavings(t: Transaction['type']): string {
  return t.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')
}

function iconFor(kind: Row['kind']): string {
  switch (kind) {
    case 'sale': return '🛒'
    case 'expense': return '🧾'
    case 'stock': return '📦'
    case 'withdrawal': return '💸'
    default: return '💰'
  }
}
