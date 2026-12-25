// ============================================================
// src/screens/HomeDashboard.tsx
// Command-center home: Anchor wallet balance, accountant-accurate
// 30-day stats, 4 quick actions, and a unified Recent Activity feed
// covering wallet, sales, inventory, expenses and credit activity.
// ============================================================
import React, { useEffect, useState } from 'react'
import { AlertTriangle, Check, ChevronRight, Clock, Copy, X } from 'lucide-react'
import { dashboardApi, businessApi, walletApi, type ActivityItem } from '../services/api'
import { useAuthStore, useTenantStore, useUIStore, type FeatureKey, type UnifiedTab } from '../store'
import { formatNairaFull, koboToNaira } from '../utils/format'
import { FeatureGlyph, type GlyphName } from '../components/FeatureGlyph'
import { isKycVerified, KycBanner } from '../components/KycGate'
import { AppBanner } from '../components/AppBanner'
import type { Language } from '../i18n/translations'
import toast from 'react-hot-toast'

interface BizSummary {
  revenue?: number
  gross_profit?: number
  net_profit?: number
  gross_margin?: number
  expenses?: number
  cogs?: number
  low_stock?: number
  overdue?: number
  cash_flow?: { label: string; sales: number; expense: number; net: number }[]
}

const MORE_FEATURES: { label: string; sub: string; glyph: GlyphName; go: FeatureKey; tintBg: string; tintFg: string }[] = [
  { label: 'Buy Airtime / Data', sub: 'Airtime & mobile data', glyph: 'phone', go: 'vtu', tintBg: 'rgba(59, 130, 246, 0.14)', tintFg: '#60A5FA' },
  { label: 'Pay Bills', sub: 'Electricity & cable TV', glyph: 'zap', go: 'bills', tintBg: 'rgba(245, 158, 11, 0.14)', tintFg: '#FBBF24' },
  { label: 'Savings Goals', sub: 'Targets & auto-save', glyph: 'goals', go: 'goals', tintBg: 'rgba(29, 158, 117, 0.14)', tintFg: '#5DCAA5' },
  { label: 'Cashbook', sub: 'Income, expenses & balances', glyph: 'ledger', go: 'ledger', tintBg: 'rgba(127, 119, 221, 0.14)', tintFg: '#AFA9EC' },
  { label: 'Credit Book', sub: 'Debtors & repayments', glyph: 'credit', go: 'credit', tintBg: 'rgba(29, 158, 117, 0.14)', tintFg: '#5DCAA5' },
  { label: 'Performance', sub: 'KPIs, margins & reports', glyph: 'insights', go: 'insights', tintBg: 'rgba(127, 119, 221, 0.14)', tintFg: '#AFA9EC' },
]

export default function HomeDashboard() {
  const { user } = useAuthStore()
  const { openFeature, setActiveTab } = useUIStore()
  const { context } = useTenantStore()
  const lang = ((user?.preferred_language as Language) || 'english') as Language
  const greeting = getGreeting(lang)
  const firstName = user?.full_name?.split(' ')[0] || ''

  const [wallet, setWallet] = useState<{ total_balance: number; saved_amount: number; available_balance: number } | null>(null)
  const [virtualAccount, setVirtualAccount] = useState<{ account_number: string; bank_name: string } | null>(null)
  const [biz, setBiz] = useState<BizSummary>({})
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [lowStock, setLowStock] = useState(0)
  const [streak, setStreak] = useState(0)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [reload, setReload] = useState(0)
  const [copied, setCopied] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)

  const copyAccount = async () => {
    if (!virtualAccount?.account_number) return
    try {
      await navigator.clipboard.writeText(virtualAccount.account_number)
      setCopied(true)
      toast.success('Account number copied')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Could not copy account number')
    }
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setFailed(false)
    ;(async () => {
      try {
        const [dash, insights, inv, credit, feed] = await Promise.allSettled([
          dashboardApi.get(),
          businessApi.insights(),
          businessApi.inventory.list(),
          businessApi.credit.list(),
          dashboardApi.recentActivity(12),
        ])
        if (cancelled) return
        if (dash.status === 'fulfilled') {
          const data = dash.value.data
          setWallet(data.wallet)
          setVirtualAccount(data.virtual_account)
          setStreak(data.streak?.current_streak ?? 0)

          if (!data.virtual_account && isKycVerified(user?.kyc_status)) {
            try {
              const { data: ensured } = await walletApi.ensureVirtualAccount()
              if (!cancelled) setVirtualAccount(ensured.virtual_account)
            } catch (err: any) {
              if (!cancelled) {
                toast.error(err.response?.data?.message || 'Could not create your deposit account')
              }
            }
          }
        } else {
          setFailed(true)
        }
        if (insights.status === 'fulfilled') {
          const i = insights.value.data.insights
          setBiz({
            revenue: i.revenue,
            gross_profit: i.gross_profit ?? i.profit,
            net_profit: i.net_profit ?? i.profit,
            gross_margin: i.gross_margin,
            expenses: i.expenses,
            cogs: i.cogs,
            overdue: i.overdue_debtors,
            cash_flow: i.cash_flow,
          })
        }
        if (inv.status === 'fulfilled') setLowStock(inv.value.data.low_stock_count)
        if (credit.status === 'fulfilled') setBiz((p) => ({ ...p, overdue: credit.value.data.summary.overdue_count }))
        if (feed.status === 'fulfilled') setActivities(feed.value.data.activities ?? [])
      } catch {
        toast.error('Could not load your dashboard')
        setFailed(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [reload, user?.kyc_status, context?.business?.id, context?.location?.id, context?.all_locations])

  const cashFlow = biz.cash_flow ?? []
  const salesSeries = cashFlow.map((w) => w.sales)
  const profitSeries = cashFlow.map((w) => w.net)

  const quickActions: {
    label: string
    glyph: GlyphName
    go?: FeatureKey
    tab?: UnifiedTab
    primary?: boolean
    more?: boolean
  }[] = [
    { label: 'Add sale', glyph: 'sale', go: 'sale', primary: true },
    { label: 'Inventory', glyph: 'inventory', go: 'inventory' },
    { label: 'Expenses', glyph: 'expense', go: 'expenses' },
    { label: 'More', glyph: 'plus', more: true },
  ]

  if (loading) {
    return <div className="flex items-center justify-center h-40"><div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" /></div>
  }

  if (failed && !wallet) {
    return (
      <div className="flex flex-col items-center justify-center h-64 px-6 text-center">
        <p className="text-3xl mb-3">📡</p>
        <p className="text-sm font-semibold text-primary">Couldn't load your dashboard</p>
        <p className="text-xs text-muted mt-1 mb-4">Check your connection and try again.</p>
        <button
          onClick={() => { setReload(r => r + 1) }}
          className="bg-purple-600 text-white text-sm font-semibold px-6 py-3 rounded-2xl"
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className="pb-6 px-4 lg:grid lg:grid-cols-3 lg:items-start lg:gap-x-6 lg:gap-y-5 lg:px-8 lg:pb-10 lg:pt-2">
      {/* Hero — Anchor wallet balance */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-purple-500 via-purple-600 to-indigo-700 p-5 lg:col-span-2 lg:row-start-1 lg:rounded-3xl lg:p-7">
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/4" />
        <div className="relative z-10">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              {user?.avatar_url ? (
                <img src={user.avatar_url} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-white/30" />
              ) : (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20 text-sm font-bold text-white ring-2 ring-white/20">
                  {(firstName || 'D').charAt(0).toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <p className="text-purple-200 text-[10px] uppercase tracking-wider">{greeting},</p>
                <p className="truncate text-lg font-semibold text-white leading-tight">{firstName || 'There'} 👋</p>
              </div>
            </div>
            {streak > 0 && (
              <span className="shrink-0 bg-white/20 backdrop-blur-sm rounded-full px-3 py-1 text-[10px] font-semibold text-white">
                🔥 {streak} streak
              </span>
            )}
          </div>
          <p className="mb-1 text-purple-200 text-[10px] uppercase tracking-wider">Wallet balance</p>
          <p className="text-white text-3xl font-bold tracking-tight lg:text-4xl">{formatNairaFull(wallet?.total_balance ?? 0)}</p>
          {virtualAccount && (
            <div className="mt-3 bg-black/20 rounded-xl p-3 lg:mt-5 lg:max-w-sm">
              <p className="text-purple-200 text-[10px]">Deposit account · {virtualAccount.bank_name.replace(/\s*\([^)]*\)/g, '').trim()}</p>
              <div className="flex items-center justify-between gap-2 mt-1">
                <p className="text-white font-mono tracking-wider text-sm truncate">{virtualAccount.account_number}</p>
                <button
                  type="button"
                  onClick={copyAccount}
                  aria-label="Copy account number"
                  className="shrink-0 flex items-center gap-1 rounded-lg bg-white/15 border border-white/20 text-white text-[10px] font-semibold px-2 py-1 active:bg-white/25 transition"
                >
                  {copied ? <Check size={12} className="text-teal-300" /> : <Copy size={12} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 30-day accountant stats */}
      <div className="relative mt-4 overflow-hidden rounded-2xl bg-purple-600 border border-white/15 dark:border-white/10 shadow-[0_10px_28px_rgba(127,119,221,0.3)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.35)] lg:col-span-2 lg:row-start-2 lg:mt-0 lg:rounded-3xl">
        <div className="pointer-events-none absolute inset-y-0 right-0 w-2/5 bg-gradient-to-l from-white/12 via-white/5 to-transparent" />
        <div className="grid grid-cols-3 divide-x divide-white/15 dark:divide-white/10">
          <Stat
            label="Revenue"
            value={formatNairaFull(koboToNaira(biz.revenue ?? 0))}
            spark={salesSeries}
            sparkColor="#6EE7B7"
            sparkId="stat-rev"
          />
          <Stat
            label="Gross profit"
            value={formatNairaFull(koboToNaira(biz.gross_profit ?? 0))}
            spark={salesSeries}
            sparkColor="#C4B5FD"
            sparkId="stat-profit"
          />
          <Stat
            label="Net profit"
            value={formatNairaFull(koboToNaira(biz.net_profit ?? 0))}
            spark={profitSeries}
            sparkColor="#A5B4FC"
            sparkId="stat-net"
          />
        </div>
      </div>

      {/* Quick actions */}
      <div className="mt-7 lg:col-span-1 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:self-start lg:rounded-2xl lg:border lg:border-surface-border lg:bg-surface-card lg:p-4">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted lg:px-2">Quick Actions</h2>
        <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-3 lg:mt-2 lg:grid-cols-1 lg:gap-1">
          {quickActions.map((a) => (
            <button
              key={a.label}
              onClick={() => a.more ? setMoreOpen(true) : a.tab ? setActiveTab(a.tab) : a.go && openFeature(a.go)}
              className="group flex flex-col items-center gap-2 active:scale-95 transition-transform duration-200 lg:flex-row lg:gap-3 lg:rounded-xl lg:px-2 lg:py-2 lg:hover:bg-surface-hover lg:active:scale-100"
            >
              <span
                className={`flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-[22px] border border-white/30 text-white backdrop-blur-xl transition lg:h-11 lg:w-11 lg:rounded-2xl ${
                  a.primary
                    ? 'bg-purple-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.35)]'
                    : 'bg-purple-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] dark:bg-white/[0.08] dark:text-purple-200 dark:border-white/20 dark:shadow-[0_8px_24px_rgba(0,0,0,0.35)] dark:group-hover:shadow-[0_10px_30px_rgba(0,0,0,0.5)]'
                }`}
              >
                <FeatureGlyph name={a.glyph} size={a.primary ? 26 : 23} strokeWidth={a.primary ? 2 : 1.7} />
              </span>
              <span className="text-[10px] sm:text-[11px] font-medium text-primary leading-tight text-center lg:text-left lg:text-sm">{a.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 lg:col-span-3 lg:row-start-3 lg:mt-0">
        <AppBanner />
      </div>

      <div className="lg:col-span-2 lg:row-start-4">
        <KycBanner />
      </div>

      {/* Alerts */}
      {(lowStock > 0 || (biz.overdue ?? 0) > 0) && (
        <div className="mt-4 space-y-2 lg:col-span-1 lg:col-start-3 lg:row-start-4 lg:mt-0">
          {lowStock > 0 && (
            <button onClick={() => openFeature('inventory')} className="w-full flex items-center gap-3 rounded-2xl border border-amber-200/70 dark:border-amber-400/20 bg-amber-50/80 dark:bg-amber-400/10 backdrop-blur-xl p-3 text-left shadow-[0_6px_18px_rgba(186,117,23,0.06),inset_0_1px_0_rgba(255,255,255,0.5)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-500 dark:text-amber-400">
                <AlertTriangle size={18} />
              </span>
              <span className="text-xs text-amber-900 dark:text-amber-200 font-medium">{lowStock} item(s) low on stock — restock soon</span>
              <span className="ml-auto flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400/15 text-amber-500 dark:text-amber-400">
                <ChevronRight size={14} />
              </span>
            </button>
          )}
          {(biz.overdue ?? 0) > 0 && (
            <button onClick={() => openFeature('credit')} className="w-full flex items-center gap-3 rounded-2xl border border-rose-200/70 dark:border-rose-400/20 bg-rose-50/80 dark:bg-rose-400/10 backdrop-blur-xl p-3 text-left shadow-[0_6px_18px_rgba(225,64,99,0.06),inset_0_1px_0_rgba(255,255,255,0.5)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-400/15 text-rose-500 dark:text-rose-400">
                <Clock size={18} />
              </span>
              <span className="text-xs text-rose-900 dark:text-rose-200 font-medium">{biz.overdue} debtor(s) overdue</span>
              <span className="ml-auto flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rose-400/15 text-rose-500 dark:text-rose-400">
                <ChevronRight size={14} />
              </span>
            </button>
          )}
        </div>
      )}

      {/* Recent Activity — replaces the old feature grid */}
      <section className="mt-7 lg:col-span-3 lg:row-start-5 lg:mt-0">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Recent Activity</h2>
          <button onClick={() => setActiveTab('history')} className="text-xs font-semibold text-purple-600 dark:text-purple-300 flex items-center gap-1">
            View all <ChevronRight size={13} />
          </button>
        </div>

        <div className="mt-3 overflow-hidden rounded-2xl border border-surface-border bg-surface-card">
          {activities.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-2xl mb-1">🧾</p>
              <p className="text-sm font-medium text-primary">No activity yet</p>
              <p className="text-xs text-muted mt-1">Your wallet, sales, expenses and stock movements will appear here.</p>
            </div>
          ) : (
            <div className="divide-y divide-surface-border">
              <div className="hidden bg-surface-elevated/50 px-5 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted lg:grid lg:grid-cols-[40px_minmax(0,1fr)_130px_120px_110px] lg:items-center lg:gap-3">
                <span />
                <span>Activity</span>
                <span>Origin</span>
                <span>When</span>
                <span className="text-right">Amount</span>
              </div>
              {activities.map((a) => (
                <ActivityRow key={a.id} item={a} onOpen={() => {
                  if (['sale', 'ledger'].includes(a.feature)) openFeature('ledger')
                  else if (['expenses'].includes(a.feature)) openFeature('expenses')
                  else if (['inventory'].includes(a.feature)) openFeature('inventory')
                  else if (['credit'].includes(a.feature)) openFeature('credit')
                  else if (['vtu', 'bills'].includes(a.feature)) openFeature(a.feature === 'bills' ? 'bills' : 'vtu')
                  else if (['goals'].includes(a.feature)) openFeature('goals')
                  else setActiveTab('history')
                }} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* More quick-action drawer */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm lg:items-center" onClick={() => setMoreOpen(false)}>
          <div className="w-full max-w-md rounded-t-3xl border border-surface-border bg-surface-card p-5 shadow-2xl lg:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted">Explore</p>
                <h3 className="text-lg font-semibold text-primary">More tools</h3>
              </div>
              <button onClick={() => setMoreOpen(false)} aria-label="Close" className="flex h-8 w-8 items-center justify-center rounded-xl bg-surface-hover text-muted">
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {MORE_FEATURES.map((item) => (
                <button
                  key={item.go}
                  onClick={() => { setMoreOpen(false); openFeature(item.go) }}
                  className="flex items-center gap-3 rounded-2xl border border-surface-border bg-surface-hover/60 p-3.5 text-left transition hover:border-purple-400/40"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: item.tintBg, color: item.tintFg }}>
                    <FeatureGlyph name={item.glyph} size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-primary">{item.label}</span>
                    <span className="block text-[11px] text-muted">{item.sub}</span>
                  </span>
                  <ChevronRight size={16} className="text-muted" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ActivityRow({ item, onOpen }: { item: ActivityItem; onOpen: () => void }) {
  const glyph: GlyphName = item.stream === 'wallet'
    ? (item.direction === 'in' ? 'funds' : item.type === 'vtu' ? 'phone' : 'transfer')
    : item.stream === 'inventory' ? 'inventory'
    : item.stream === 'credit' ? 'credit'
    : item.type === 'expense' ? 'expense' : 'ledger'

  const amount = koboToNaira(item.amount_kobo)
  const tone = item.direction === 'in' ? 'text-teal-600 dark:text-teal-400' : item.direction === 'out' ? 'text-primary' : 'text-muted'
  const prefix = item.direction === 'in' ? '+' : item.direction === 'out' && amount > 0 ? '−' : ''

  return (
    <button onClick={onOpen} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-surface-hover/70 lg:grid lg:grid-cols-[40px_minmax(0,1fr)_130px_120px_110px] lg:items-center lg:gap-3 lg:px-5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-300">
        <FeatureGlyph name={glyph} size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-xs font-semibold text-primary">{item.title}</span>
          {item.origin && (
            <span className="shrink-0 rounded-full bg-purple-500/10 px-2 py-0.5 text-[9px] font-semibold text-purple-600 dark:text-purple-300 lg:hidden">
              {item.origin}
            </span>
          )}
        </span>
        <span className="mt-0.5 block truncate text-[11px] text-muted">{item.subtitle || timeAgo(item.created_at)}</span>
      </span>
      <span className="hidden truncate text-xs text-secondary lg:block">{item.origin || '—'}</span>
      <span className="hidden text-xs text-muted lg:block">{timeAgo(item.created_at)}</span>
      <span className="shrink-0 text-right">
        {amount > 0 && <span className={`block text-xs font-semibold ${tone}`}>{prefix}{formatNairaFull(amount)}</span>}
        <span className="block text-[10px] text-muted lg:hidden">{timeAgo(item.created_at)}</span>
      </span>
    </button>
  )
}

function Stat({
  label,
  value,
  spark,
  sparkColor,
  sparkId,
}: {
  label: string
  value: string
  spark: number[]
  sparkColor: string
  sparkId: string
}) {
  const showTrend = spark.length >= 2
  return (
    <div className="px-1.5 py-3.5 text-center lg:px-4 lg:py-6">
      <p className="text-[10px] uppercase tracking-wider text-purple-100/90 lg:text-[11px]">{label}</p>
      <p className="mt-1 text-sm font-bold tracking-tight text-white lg:text-lg">{value}</p>
      {showTrend && (
        <div className="mt-1 flex items-center justify-center">
          <Sparkline data={spark} color={sparkColor} id={sparkId} />
        </div>
      )}
    </div>
  )
}

function Sparkline({ data, color, id }: { data: number[]; color: string; id: string }) {
  const w = 64
  const h = 18
  const pad = 2
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * (w - pad * 2) + pad
    const y = h - pad - ((v - min) / range) * (h - pad * 2)
    return [x, y] as const
  })
  const line = pts.map((p) => p.join(',')).join(' ')
  const area = `${pad},${h - pad} ${line} ${w - pad},${h - pad}`
  const last = pts[pts.length - 1]
  const gid = `spark-${id}`
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="block" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill={`url(#${gid})`} />
      <polyline
        points={line}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last[0]} cy={last[1]} r="2" fill={color} />
    </svg>
  )
}

function timeAgo(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime())
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(iso).toLocaleDateString()
}

function getGreeting(lang: string): string {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}
