import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from 'recharts'
import { businessApi, type Insights } from '../../services/api'
import { formatNaira, formatNairaFull, koboToNaira } from '../../utils/format'
import { FeaturePage } from '../../components/layout/FeaturePage'
import { FeatureGlyph } from '../../components/FeatureGlyph'
import { useDashboardStore, useAuthStore } from '../../store'
import { goalsApi } from '../../services/api'
import toast from 'react-hot-toast'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

type Tab = 'business' | 'savings'

const PIE_COLORS = ['#7F77DD', '#1D9E75', '#BA7517', '#D85A30']

export default function InsightsScreen() {
  const [tab, setTab] = useState<Tab>('business')
  const [insights, setInsights] = useState<Insights | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [goals, setGoals] = useState<any[]>([])
  const [savingsLoading, setSavingsLoading] = useState(true)
  const { wallet, streak } = useDashboardStore()
  const { user } = useAuthStore()

  useEffect(() => {
    businessApi.insights()
      .then(({ data }) => setInsights(data.insights))
      .catch(() => { setFailed(true); toast.error('Could not load insights') })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    goalsApi.list().then(({ data }) => {
      setGoals(data.goals)
      setSavingsLoading(false)
    }).catch(() => setSavingsLoading(false))
  }, [])

  useEffect(() => {
    businessApi.insights()
      .then(({ data }) => setInsights(data.insights))
      .catch(() => { setFailed(true); toast.error('Could not load insights') })
      .finally(() => setLoading(false))
  }, [])

  const handleExport = async () => {
    if (!insights) return
    try {
      const { data } = await businessApi.ledger.list({ all: true })
      const rows: string[][] = []
      rows.push(['DAILI Business Report', ''])
      rows.push([])
      rows.push(['Metric', 'Value'])
      rows.push(['Revenue (30d)', formatNaira(koboToNaira(insights.revenue))])
      rows.push(['Cost of goods (30d)', formatNaira(koboToNaira(insights.cogs ?? 0))])
      rows.push(['Gross profit (30d)', formatNaira(koboToNaira(insights.gross_profit ?? 0))])
      rows.push(['Gross margin', `${insights.gross_margin ?? 0}%`])
      rows.push(['Expenses (30d)', formatNaira(koboToNaira(insights.expenses))])
      rows.push(['Withdrawals (30d)', formatNaira(koboToNaira(insights.withdrawals ?? 0))])
      rows.push(['Profit (retained, 30d)', formatNaira(koboToNaira(insights.net_profit ?? insights.profit))])
      rows.push(['Stock value on hand', formatNaira(koboToNaira(insights.inventory?.value_kobo ?? 0))])
      rows.push(['Stock items turning', `${insights.inventory?.turning_count ?? 0}/${insights.inventory?.items ?? 0}`])
      rows.push(['Receivables', formatNaira(koboToNaira(insights.receivables_kobo))])
      rows.push(['Active debtors', String(insights.active_debtors)])
      rows.push([])
      rows.push(['Week', 'Sales (₦)', 'Expenses (₦)', 'Net (₦)'])
      for (const w of insights.cash_flow) rows.push([w.label, (w.sales / 100).toFixed(2), (w.expense / 100).toFixed(2), (w.net / 100).toFixed(2)])
      rows.push([])
      rows.push(['Ledger entry', 'Type', 'Amount (₦)', 'Date', 'Note'])
      for (const e of data.entries) rows.push([e.label, e.type, (e.amount_kobo / 100).toFixed(2), e.entry_date, e.note || ''])
      const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
      const blob = new Blob([csv], { type: 'text/csv' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `daili-report-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Report exported')
    } catch {
      toast.error('Could not export report')
    }
  }

  const handleExportPDF = () => {
    if (!insights) return
    const doc = new jsPDF()
    doc.setFontSize(16)
    doc.setFont('helvetica', 'bold')
    doc.text('DAILI Business Report', 14, 20)
    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(90, 90, 90)
    doc.text(`Generated ${new Date().toLocaleDateString('en-GB')}`, 14, 27)
    doc.setTextColor(0, 0, 0)

    const metrics: string[][] = [
      ['Metric', 'Value'],
      ['Revenue (30d)', formatNairaFull(koboToNaira(insights.revenue))],
      ['Cost of goods (30d)', formatNairaFull(koboToNaira(insights.cogs ?? 0))],
      ['Gross profit (30d)', formatNairaFull(koboToNaira(insights.gross_profit ?? 0))],
      ['Gross margin', `${insights.gross_margin ?? 0}%`],
      ['Expenses (30d)', formatNairaFull(koboToNaira(insights.expenses))],
      ['Withdrawals (30d)', formatNairaFull(koboToNaira(insights.withdrawals ?? 0))],
      ['Profit (retained, 30d)', formatNairaFull(koboToNaira(insights.net_profit ?? insights.profit))],
      ['Stock value on hand', formatNairaFull(koboToNaira(insights.inventory?.value_kobo ?? 0))],
      ['Receivables', formatNairaFull(koboToNaira(insights.receivables_kobo))],
      ['Active debtors', String(insights.active_debtors)],
    ]
    autoTable(doc, {
      startY: 33,
      head: [metrics[0]],
      body: metrics.slice(1),
      theme: 'grid',
      headStyles: { fillColor: [38, 33, 92], fontSize: 9 },
      bodyStyles: { fontSize: 9 },
      columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
      margin: { left: 14, right: 14 },
    })

    const flowRows = insights.cash_flow.map((w) => [
      w.label,
      formatNairaFull(koboToNaira(w.sales)),
      formatNairaFull(koboToNaira(w.expense)),
      formatNairaFull(koboToNaira(w.net)),
    ])
    autoTable(doc, {
      startY: (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 10 : 48,
      head: [['Week', 'Sales', 'Expenses', 'Net']],
      body: flowRows,
      theme: 'striped',
      headStyles: { fillColor: [127, 119, 221], fontSize: 9 },
      bodyStyles: { fontSize: 9 },
      margin: { left: 14, right: 14 },
    })

    doc.save(`daili-insights-${new Date().toISOString().split('T')[0]}.pdf`)
    toast.success('Insights PDF exported!')
  }

  if (loading) return <div className="text-center py-16 text-muted">Loading insights...</div>
  if (failed) return (
    <div className="text-center py-16 px-6">
      <p className="text-3xl mb-3">📊</p>
      <p className="text-sm font-semibold text-primary">Couldn't load insights</p>
      <p className="text-xs text-muted mt-1 mb-4">Check your connection and try again.</p>
      <button onClick={() => window.location.reload()} className="bg-purple-600 text-white text-sm font-semibold px-6 py-3 rounded-2xl">Retry</button>
    </div>
  )
  if (!insights) return <div className="text-center py-16 text-muted">No insights yet.</div>

  const chartData = insights.cash_flow.map((b) => ({
    name: b.label,
    Sales: koboToNaira(b.sales),
    Expenses: koboToNaira(b.expense),
  }))

  const inv = insights.inventory
  const quickStats = [
    { label: 'Revenue', value: formatNairaFull(koboToNaira(insights.revenue)), color: '#1D9E75' },
    { label: 'Gross margin', value: `${insights.gross_margin ?? 0}%`, color: '#7F77DD' },
    { label: 'Gross profit', value: formatNairaFull(koboToNaira(insights.gross_profit ?? 0)), color: '#7F77DD' },
    { label: 'Expenses', value: formatNairaFull(koboToNaira(insights.expenses)), color: '#D85A30' },
    { label: 'Retained (net)', value: formatNairaFull(koboToNaira(insights.net_profit ?? insights.profit)), color: '#18181b' },
    { label: 'Withdrawn', value: formatNairaFull(koboToNaira(insights.withdrawals ?? 0)), color: '#8A2BE2' },
    { label: 'Stock value', value: formatNairaFull(koboToNaira(inv?.value_kobo ?? 0)), color: '#BA7517' },
    { label: 'Debtors', value: `${insights.active_debtors} (${formatNairaFull(koboToNaira(insights.receivables_kobo))})`, color: '#BA7517' },
  ]

  return (
    <FeaturePage
      feature="insights"
      actions={
        tab === 'business' ? (
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleExportPDF}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-white/10 text-white active:bg-white/20 transition"
            >
              PDF
            </button>
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-white/10 text-white active:bg-white/20 transition"
            >
              <FeatureGlyph name="export" size={13} />
              CSV
            </button>
          </div>
        ) : undefined
      }
    >
      {/* Tab switcher */}
      <div className="pt-4 px-4">
        <div className="flex gap-1 rounded-2xl p-1 border surface-border surface-card mb-4">
          {(['business', 'savings'] as Tab[]).map((tb) => (
            <button
              key={tb}
              onClick={() => setTab(tb)}
              className={`flex-1 rounded-xl py-2 text-sm font-medium capitalize transition ${tab === tb ? 'bg-purple-400 text-white shadow-sm' : 'text-muted'}`}
            >
              {tb === 'business' ? 'Business' : 'My savings'}
            </button>
          ))}
        </div>
      </div>

      {tab === 'business' ? (
      <div className="pb-6 px-4 pt-0">

      {/* Cash flow */}
      <div className="surface-card rounded-2xl p-4 border border-surface-border mb-4">
        <p className="text-secondary text-xs font-semibold tracking-wider mb-3">CASH FLOW — LAST 6 WEEKS</p>
        <div className="h-44">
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
      </div>

      {/* Inventory health */}
      {inv && (
        <div className="surface-card rounded-2xl p-4 border border-surface-border mb-4">
          <p className="text-secondary text-xs font-semibold tracking-wider mb-3">INVENTORY HEALTH</p>
          <div className="grid grid-cols-3 gap-2 mb-3">
            <div className="surface-elevated rounded-xl px-3 py-2.5">
              <p className="text-muted text-[10px] uppercase tracking-wider">Value on hand</p>
              <p className="text-sm font-bold text-primary">{formatNairaFull(koboToNaira(inv.value_kobo))}</p>
            </div>
            <div className="surface-elevated rounded-xl px-3 py-2.5">
              <p className="text-muted text-[10px] uppercase tracking-wider">Turnover</p>
              <p className="text-sm font-bold" style={{ color: inv.turnover_pct >= 60 ? '#1D9E75' : '#D85A30' }}>{inv.turnover_pct}%</p>
            </div>
            <div className="surface-elevated rounded-xl px-3 py-2.5">
              <p className="text-muted text-[10px] uppercase tracking-wider">Items moving</p>
              <p className="text-sm font-bold text-primary">{inv.turning_count}/{inv.items}</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="mt-0.5 text-xs">💡</span>
            <p className="text-muted text-xs leading-relaxed">
              {inv.dead_count > 0
                ? `${inv.dead_count} item${inv.dead_count > 1 ? 's' : ''} on hand haven't sold in 30 days — capital is sitting idle. Consider a promotion.`
                : inv.items === 0
                  ? 'Record stock with a cost and item name to see turnover here.'
                  : 'All your stocked items are selling — keep your best sellers well-stocked.'}
            </p>
          </div>
        </div>
      )}

      {/* Top margin sales */}
      {insights.top_margins && insights.top_margins.length > 0 && (
        <div className="surface-card rounded-2xl p-4 border border-surface-border mb-4">
          <p className="text-secondary text-xs font-semibold tracking-wider mb-3">HIGHEST-MARGIN SALES</p>
          <div className="space-y-2">
            {insights.top_margins.map((m, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-purple-100 text-purple-700 text-xs font-bold flex items-center justify-center">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-primary text-sm font-medium truncate">{m.label}</p>
                  <p className="text-muted text-[10px]">sold {formatNairaFull(koboToNaira(m.amount_kobo))} · cost {formatNairaFull(koboToNaira(m.cost_kobo))}</p>
                </div>
                <p className="text-sm font-bold text-[#1D9E75]">+{formatNairaFull(koboToNaira(m.margin_kobo))}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick stats */}
      <div className="grid grid-cols-2 gap-3">
        {quickStats.map((s, i) => (
          <div key={i} className="surface-card rounded-2xl p-4 border border-surface-border">
            <p className="text-muted text-xs mb-1">{s.label}</p>
            <p className="text-lg font-bold" style={{ color: s.color }}>{s.value}</p>
          </div>
        ))}
      </div>
      </div>
      ) : (
        <SavingsTab
          wallet={wallet}
          streak={streak}
          goals={goals}
          loading={savingsLoading}
          userPreferredLang={user?.preferred_language}
        />
      )}
    </FeaturePage>
  )
}

function SavingsTab({
  wallet,
  streak,
  goals,
  loading,
}: {
  wallet: { saved_amount: number } | null
  streak: any
  goals: any[]
  loading: boolean
  userPreferredLang?: string
}) {
  const completed = goals.filter((g) => g.status === 'completed').length
  const inProgress = goals.filter((g) => g.status !== 'completed').length

  const pieData = [
    { name: 'Saved', value: Math.max(0, Math.round(wallet?.saved_amount ?? 0)) },
    { name: 'In goals', value: Math.max(0, inProgress * 10) },
    { name: 'Completed goals', value: Math.max(0, completed * 5) },
  ].filter((d) => d.value > 0)

  const summary = [
    { label: 'Total saved', value: wallet ? formatNaira(koboToNaira(wallet.saved_amount)) : '—', color: '#7F77DD' },
    { label: 'Current streak', value: streak ? `${streak.current_streak}d` : '—', color: '#1D9E75' },
    { label: 'Longest streak', value: streak ? `${streak.longest_streak}d` : '—', color: '#BA7517' },
    { label: 'Goals completed', value: String(completed), color: '#D85A30' },
  ]

  return (
    <div className="pb-6 px-4 pt-0">
      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        {summary.map((s) => (
          <div key={s.label} className="bg-gradient-to-br from-purple-500/15 via-purple-500/10 to-transparent border border-purple-400/20 rounded-2xl p-4">
            <p className="text-secondary text-xs mb-1">{s.label}</p>
            <p className="text-xl font-bold" style={{ color: s.color }}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Pie: savings breakdown */}
      {pieData.length > 0 ? (
        <div className="surface-card rounded-2xl p-4 border border-surface-border mb-4">
          <p className="text-secondary text-xs font-semibold tracking-wider mb-2">SAVINGS BREAKDOWN</p>
          <div className="flex items-center gap-4">
            <div className="h-40 w-40 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={46} outerRadius={66} paddingAngle={3} stroke="none">
                    {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: 'var(--surface-elevated)', border: '1px solid var(--surface-border)', borderRadius: 8, color: 'var(--text-primary)' }}
                    formatter={(v: number) => formatNaira(koboToNaira(v))}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-2">
              {pieData.map((d, i) => (
                <div key={d.name} className="flex items-center gap-2 text-xs">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                  <span className="text-secondary flex-1">{d.name}</span>
                  <span className="text-primary font-semibold">{formatNaira(koboToNaira(d.value))}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        !loading && (
          <div className="surface-card rounded-2xl p-4 border border-surface-border mb-4 text-sm text-muted text-center py-6">
            Save or create a goal to see your savings breakdown.
          </div>
        )
      )}

      {/* Streak calendar */}
      {streak && (
        <div className="bg-gradient-to-br from-purple-500/15 via-purple-500/10 to-transparent border border-purple-400/20 rounded-2xl p-4 mb-2">
          <p className="text-muted text-xs font-semibold mb-3 tracking-wider uppercase">Streak calendar</p>
          <div className="grid grid-cols-7 gap-1.5 mb-2">
            {(() => {
              const today = new Date()
              const startDate = new Date(today)
              startDate.setDate(today.getDate() - 27)
              const startDay = startDate.getDay()
              const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
              return days.map((d, i) => <p key={i} className="text-center text-[9px] text-muted">{days[(startDay + i) % 7]}</p>)
            })()}
            {Array.from({ length: 28 }, (_, i) => {
              const daysAgo = 27 - i
              const date = new Date()
              date.setDate(date.getDate() - daysAgo)
              const isToday = daysAgo === 0
              const lastSaved = streak.last_saved_date ? new Date(streak.last_saved_date) : null
              const isSaved = lastSaved && date.toDateString() === lastSaved.toDateString()
              return (
                <div key={i} className="h-6 rounded text-[8px] flex items-center justify-center" style={{
                  background: isToday ? '#7F77DD' : isSaved ? '#1D9E75' : 'var(--surface-bg)',
                  color: isToday || isSaved ? '#fff' : 'var(--text-muted)',
                }}>
                  {date.getDate()}
                </div>
              )
            })}
          </div>
          <div className="flex gap-3 text-[10px] text-muted">
            <span><span className="inline-block w-2 h-2 bg-teal-400 rounded-sm mr-1 opacity-85" />Saved</span>
            <span><span className="inline-block w-2 h-2 bg-purple-400 rounded-sm mr-1" />Today</span>
          </div>
        </div>
      )}

      {loading && <div className="text-center py-10 text-muted text-xs">Loading savings...</div>}
    </div>
  )
}
