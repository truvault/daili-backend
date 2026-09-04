// ============================================================
// src/screens/HomeDashboard.tsx
// Blended command-center home: wallet + business KPIs in one
// place, a stats band with 5 quick actions attached directly below
// it, and a 3-column "More" feature grid. Every feature is reached
// from here via deep link — features are never nav tabs.
// ============================================================
import React, { useEffect, useState } from 'react'
import { dashboardApi, businessApi } from '../services/api'
import { useAuthStore, useUIStore, type FeatureKey, type UnifiedTab } from '../store'
import { formatNairaFull, koboToNaira } from '../utils/format'
import { FEATURE_META, FEATURE_ORDER } from '../lib/features'
import { FeatureGlyph, type GlyphName } from '../components/FeatureGlyph'
import type { Language } from '../i18n/translations'
import toast from 'react-hot-toast'

interface BizSummary {
  revenue?: number
  gross_profit?: number
  net_profit?: number
  gross_margin?: number
  low_stock?: number
  overdue?: number
}

export default function HomeDashboard() {
  const { user } = useAuthStore()
  const { openFeature, setActiveTab } = useUIStore()
  const lang = ((user?.preferred_language as Language) || 'english') as Language

  const [wallet, setWallet] = useState<{ total_balance: number; saved_amount: number; available_balance: number } | null>(null)
  const [virtualAccount, setVirtualAccount] = useState<{ account_number: string; bank_name: string } | null>(null)
  const [biz, setBiz] = useState<BizSummary>({})
  const [lowStock, setLowStock] = useState(0)
  const [streak, setStreak] = useState(0)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setFailed(false)
    ;(async () => {
      try {
        const [dash, insights, inv, credit] = await Promise.allSettled([
          dashboardApi.get(),
          businessApi.insights(),
          businessApi.inventory.list(),
          businessApi.credit.list(),
        ])
        if (cancelled) return
        if (dash.status === 'fulfilled') {
          const data = dash.value.data
          setWallet(data.wallet)
          setVirtualAccount(data.virtual_account)
          setStreak(data.streak?.current_streak ?? 0)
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
            overdue: i.overdue_debtors,
          })
        }
        if (inv.status === 'fulfilled') setLowStock(inv.value.data.low_stock_count)
        if (credit.status === 'fulfilled') setBiz((p) => ({ ...p, overdue: credit.value.data.summary.overdue_count }))
      } catch {
        toast.error('Could not load your dashboard')
        setFailed(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [reload])

  const greeting = getGreeting(lang)
  const firstName = user?.full_name?.split(' ')[0] || ''

  // 5 quick actions, attached to the stats band below.
  const quickActions: { label: string; glyph: GlyphName; go?: FeatureKey; tab?: UnifiedTab; tint: string }[] = [
    { label: 'Add sale', glyph: 'sale', go: 'sale', tint: 'rgba(29, 158, 117, 0.16)' },
    { label: 'Expense', glyph: 'expense', go: 'expense', tint: 'rgba(216, 90, 48, 0.16)' },
    { label: 'Add funds', glyph: 'funds', tab: 'scan', tint: 'rgba(127, 119, 221, 0.16)' },
    { label: 'Transfer', glyph: 'transfer', tab: 'pay', tint: 'rgba(83, 74, 183, 0.16)' },
    { label: 'Savings', glyph: 'save', go: 'goals', tint: 'rgba(186, 117, 23, 0.18)' },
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
    <div className="pb-6 px-4">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-purple-500 via-purple-600 to-indigo-700 p-5">
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/4" />
        <div className="relative z-10">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              {user?.avatar_url && (
                <img src={user.avatar_url} alt="" className="h-6 w-6 rounded-full object-cover ring-2 ring-white/30" />
              )}
              <p className="text-purple-200 text-[10px] tracking-wider uppercase">{greeting},</p>
            </div>
            <span className="bg-white/20 backdrop-blur-sm rounded-full px-3 py-1 text-[10px] font-semibold text-white">
              {streak > 0 ? `🔥 ${streak} streak` : 'DAILI'}
            </span>
          </div>
          <p className="text-white text-xl font-semibold mb-4">{firstName} 👋</p>
          <p className="text-purple-200 text-[10px] uppercase tracking-wider">Total balance</p>
          <p className="text-white text-3xl font-bold tracking-tight">{formatNairaFull(wallet?.total_balance ?? 0)}</p>
          {virtualAccount && (
            <div className="mt-3 bg-black/20 rounded-xl p-3">
              <p className="text-purple-200 text-[10px]">Virtual Account · {virtualAccount.bank_name}</p>
              <p className="text-white font-mono tracking-wider text-sm">{virtualAccount.account_number}</p>
            </div>
          )}
        </div>
      </div>

      {/* Today's stats + quick actions — one attached block */}
      <div className="mt-4 overflow-hidden rounded-2xl border surface-border surface-card">
        <div className="grid grid-cols-3 divide-x divide-surface-border">
          <Stat label="Revenue" value={formatNairaFull(koboToNaira(biz.revenue ?? 0))} color="text-emerald-600" />
          <Stat label="Gross profit" value={formatNairaFull(koboToNaira(biz.gross_profit ?? 0))} color="text-purple-600" />
          <Stat label="Margin" value={`${biz.gross_margin ?? 0}%`} color="text-indigo-600" />
        </div>

        <div className="grid grid-cols-5 divide-x divide-surface-border border-t surface-border">
          {quickActions.map((a) => (
            <button
              key={a.label}
              onClick={() => a.tab ? setActiveTab(a.tab) : a.go && openFeature(a.go)}
              className="flex flex-col items-center gap-1.5 py-3 px-1 active:bg-surface-hover transition"
            >
              <span
                className="flex h-9 w-9 items-center justify-center rounded-xl"
                style={{ background: a.tint, color: '#7F77DD' }}
              >
                <FeatureGlyph name={a.glyph} size={17} />
              </span>
              <span className="text-[9px] font-semibold text-secondary text-center leading-tight">{a.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Alerts */}
      {(lowStock > 0 || (biz.overdue ?? 0) > 0) && (
        <div className="mt-4 space-y-2">
          {lowStock > 0 && (
            <button onClick={() => openFeature('inventory')} className="w-full flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-left">
              <span className="text-lg">⚠️</span>
              <span className="text-xs text-amber-800 font-medium">{lowStock} item(s) low on stock — restock soon</span>
              <span className="ml-auto text-amber-600">›</span>
            </button>
          )}
          {(biz.overdue ?? 0) > 0 && (
            <button onClick={() => openFeature('credit')} className="w-full flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-left">
              <span className="text-lg">⏰</span>
              <span className="text-xs text-rose-800 font-medium">{biz.overdue} debtor(s) overdue</span>
              <span className="ml-auto text-rose-600">›</span>
            </button>
          )}
        </div>
      )}

      {/* More — 3 per row */}
      <h2 className="mt-6 text-sm font-semibold text-secondary">More</h2>
      <div className="mt-2 grid grid-cols-3 gap-2.5">
        {FEATURE_ORDER.map((key) => {
          const meta = FEATURE_META[key]
          return (
            <button
              key={key}
              onClick={() => openFeature(key)}
              className="flex flex-col items-center rounded-2xl border surface-border surface-card px-2 py-3.5 text-center active:scale-95 active:bg-surface-hover transition"
            >
              <span
                className="flex h-10 w-10 items-center justify-center rounded-xl mb-2"
                style={{ background: meta.tintBg, color: meta.tintFg }}
              >
                <FeatureGlyph name={key} size={18} />
              </span>
              <span className="text-[11px] font-semibold text-primary leading-tight">{meta.label}</span>
              <span className="mt-0.5 text-[9px] text-muted leading-tight">{meta.sub}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="px-2 py-3.5 text-center">
      <p className="text-[10px] uppercase tracking-wider text-muted">{label}</p>
      <p className={`mt-1 text-sm font-bold ${color}`}>{value}</p>
    </div>
  )
}

function getGreeting(lang: string): string {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}