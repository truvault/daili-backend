import React, { useEffect, useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { businessApi, type LedgerEntry } from '../../services/api'
import { useAuthStore, useBusinessStore } from '../../store'
import { FeaturePage } from '../../components/layout/FeaturePage'
import { FeatureGlyph } from '../../components/FeatureGlyph'
import { ExpenseForm, EXPENSE_CATEGORIES } from '../../components/ExpenseForm'
import { formatNaira, formatNairaFull, koboToNaira } from '../../utils/format'
import SelectField from '../../components/ui/SelectField'

type RangeKey = 'today' | 'week' | 'month' | 'all'

const RANGE_LABEL: Record<RangeKey, string> = {
  today: 'Today',
  week: 'This Week',
  month: 'This Month',
  all: 'All Time',
}

export default function ExpensesScreen() {
  const { user } = useAuthStore()
  const { profile } = useBusinessStore()
  const [entries, setEntries] = useState<LedgerEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [range, setRange] = useState<RangeKey>('month')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')

  const firstName = user?.full_name?.split(' ')[0] || ''

  const load = async () => {
    try {
      const { data } = await businessApi.ledger.list({ type: 'expense', all: true })
      setEntries(data.entries.filter((e) => e.entry_type !== 'withdrawal'))
    } catch {
      toast.error('Could not load expenses')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const inRange = useMemo(() => {
    const now = new Date()
    return entries.filter((e) => {
      const d = new Date(e.entry_date)
      if (range === 'today') return d.toDateString() === now.toDateString()
      if (range === 'week') return d >= new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      if (range === 'month') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
      return true
    })
  }, [entries, range])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return inRange
      .filter((e) => {
        if (categoryFilter !== 'all' && e.category !== categoryFilter) return false
        if (q) {
          const hay = `${e.label || ''} ${e.category || ''} ${e.note || ''}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => new Date(b.entry_date).getTime() - new Date(a.entry_date).getTime())
  }, [inRange, search, categoryFilter])

  const categoryOptions = useMemo(() => {
    const seen = Array.from(new Set(entries.map((e) => e.category).filter(Boolean))) as string[]
    return Array.from(new Set([...EXPENSE_CATEGORIES, ...seen]))
  }, [entries])

  const totalKobo = filtered.reduce((sum, e) => sum + e.amount_kobo, 0)
  const biggest = filtered.reduce<LedgerEntry | null>((max, e) => (!max || e.amount_kobo > max.amount_kobo ? e : max), null)

  const onSaved = () => {
    setShowAdd(false)
    load()
    toast.success('Expense recorded!')
  }

  return (
    <div className="pb-6 lg:mx-auto lg:max-w-6xl lg:pt-6 lg:pb-10">
      <FeaturePage
        feature="expenses"
        eyebrow="Business Health"
        title={`${profile?.business_name || `${firstName}'s`} Expenses`}
        subtitle="Previous expenses, filtered your way"
      >
        <></>
      </FeaturePage>

      {/* KPI strip */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="px-4 pt-4 lg:mx-auto lg:max-w-6xl lg:px-8 lg:pt-6">
        <div className="surface-card border border-surface-border rounded-2xl p-5 lg:rounded-3xl card-soft">
          <p className="text-secondary text-[10px] font-semibold tracking-wider uppercase mb-1">Total {RANGE_LABEL[range].toLowerCase()} expenses</p>
          <p className="text-3xl font-bold tracking-tight text-coral-600 dark:text-coral-400">{formatNairaFull(koboToNaira(totalKobo))}</p>
          <div className="flex gap-2 mt-4">
            <div className="flex-1 surface-elevated rounded-xl px-3 py-2.5">
              <p className="text-muted text-[10px]">Entries</p>
              <p className="text-primary text-sm font-bold">{filtered.length}</p>
            </div>
            <div className="flex-1 surface-elevated rounded-xl px-3 py-2.5">
              <p className="text-muted text-[10px]">Biggest</p>
              <p className="text-primary text-sm font-bold truncate">{biggest ? formatNairaFull(koboToNaira(biggest.amount_kobo)) : '—'}</p>
            </div>
            <div className="flex-1 surface-elevated rounded-xl px-3 py-2.5">
              <p className="text-muted text-[10px]">Average</p>
              <p className="text-primary text-sm font-bold">{filtered.length ? formatNaira(koboToNaira(Math.round(totalKobo / filtered.length))) : '—'}</p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Filters */}
      <div className="px-4 mt-4 space-y-3 lg:mx-auto lg:max-w-6xl lg:px-8 lg:mt-6 lg:flex lg:flex-wrap lg:items-center lg:gap-3 lg:space-y-0">
        <div className="flex items-center gap-2 lg:flex-1">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted text-sm">🔍</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search expenses"
              className="w-full surface-card rounded-xl pl-9 pr-3 py-2.5 text-sm text-primary placeholder:text-muted focus:ring-2 focus:ring-coral-400/40 focus:outline-none card-soft-sm"
            />
          </div>
          <SelectField
            value={range}
            onChange={(next) => setRange(next as RangeKey)}
            title="Date range"
            options={[
              { value: 'today', label: 'Today' },
              { value: 'week', label: 'This Week' },
              { value: 'month', label: 'This Month' },
              { value: 'all', label: 'All Time' },
            ]}
            className="surface-card rounded-xl px-3 py-2.5 text-sm text-primary focus:outline-none card-soft-sm"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-wrap lg:overflow-x-visible lg:pb-0">
          <button
            onClick={() => setCategoryFilter('all')}
            className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-medium transition ${categoryFilter === 'all' ? 'bg-coral-400 text-white' : 'surface-card text-muted card-soft-sm'}`}
          >
            All
          </button>
          {categoryOptions.map((c) => (
            <button
              key={c}
              onClick={() => setCategoryFilter(categoryFilter === c ? 'all' : c)}
              className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-medium transition ${categoryFilter === c ? 'bg-coral-400 text-white' : 'surface-card text-muted card-soft-sm'}`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="px-4 mt-4 lg:mx-auto lg:max-w-6xl lg:px-8 lg:mt-6">
        <div className="flex items-center justify-between mb-3">
          <p className="text-secondary text-xs font-semibold tracking-wider">
            {loading ? 'Loading...' : RANGE_LABEL[range] + ' expenses'}
          </p>
          {filtered.length > 0 && !loading && (
            <span className="text-muted text-[10px]">{filtered.length} {filtered.length === 1 ? 'expense' : 'expenses'}</span>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-32">
            <div className="w-6 h-6 border-2 border-coral-400 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : entries.length === 0 ? (
          <div className="surface-card rounded-2xl p-6 text-center card-soft">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-coral-400/10 text-coral-500">
              <FeatureGlyph name="expense" size={22} />
            </span>
            <p className="mt-3 text-primary text-sm font-medium mb-1">No expenses yet</p>
            <p className="text-muted text-xs mb-4">Tap the + button to record your first expense.</p>
            <button
              onClick={() => setShowAdd(true)}
              className="inline-flex items-center gap-1.5 bg-coral-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl active:scale-95 transition"
            >
              <FeatureGlyph name="plus" size={15} /> Add expense
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="surface-card rounded-2xl p-6 text-center card-soft">
            <p className="text-primary text-sm font-medium mb-1">No matching expenses</p>
            <p className="text-muted text-xs">Try a different filter or search.</p>
          </div>
        ) : (
          <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
            {filtered.map((e) => (
              <div key={e.id} className="surface-card rounded-xl p-3 flex items-center gap-3 card-soft-sm">
                <span className="w-9 h-9 rounded-full flex items-center justify-center text-xs text-white" style={{ background: '#D85A30' }}>
                  ▼
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-primary text-sm font-medium truncate">{e.label}</p>
                  <p className="text-muted text-[10px] capitalize">
                    {e.category || 'expense'} · {new Date(e.entry_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                </div>
                <p className="text-sm font-semibold text-coral-600">-{formatNairaFull(koboToNaira(e.amount_kobo))}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Floating add button */}
      {!showAdd && (
        <button
          onClick={() => setShowAdd(true)}
          aria-label="Add expense"
          className="fixed right-5 bottom-24 z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-coral-600 text-white shadow-lg active:scale-95 transition lg:right-8 lg:bottom-8"
        >
          <FeatureGlyph name="plus" size={24} />
        </button>
      )}

      {/* Add expense sheet */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50 lg:items-center lg:p-6" onClick={() => setShowAdd(false)}>
          <motion.div
            initial={{ y: 100 }}
            animate={{ y: 0 }}
            className="bg-surface-card w-full rounded-t-3xl p-6 pb-10 max-h-[88vh] overflow-y-auto max-w-sm mx-auto lg:rounded-3xl lg:max-w-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <div className="w-10 h-1 bg-surface-border rounded-full" />
              <button onClick={() => setShowAdd(false)} className="w-8 h-8 -mr-2 flex items-center justify-center rounded-full bg-surface-elevated text-secondary text-sm" aria-label="Close">✕</button>
            </div>
            <div className="flex items-center gap-3 mb-5">
              <span className="w-11 h-11 rounded-full flex items-center justify-center text-white text-lg" style={{ background: '#D85A30' }}>
                ▼
              </span>
              <div>
                <h3 className="text-primary text-lg font-semibold">New expense</h3>
                <p className="text-secondary text-xs">Record a business expense for today</p>
              </div>
            </div>
            <ExpenseForm onSaved={onSaved} />
          </motion.div>
        </div>
      )}
    </div>
  )
}