import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from 'recharts'
import { FileText, FileSpreadsheet } from 'lucide-react'
import { businessApi, goalsApi, type ConsolidatedReport, type Insights, type LedgerEntry } from '../../services/api'
import { formatNaira, formatNairaFull, formatNairaCompact, koboToNaira, pdfText } from '../../utils/format'
import { FeaturePage } from '../../components/layout/FeaturePage'
import { useDashboardStore, useAuthStore, useTenantStore } from '../../store'
import toast from 'react-hot-toast'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

type Tab = 'business' | 'locations' | 'savings'

const PIE_COLORS = ['#7F77DD', '#1D9E75', '#BA7517', '#D85A30']

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function pdfTableEnd(doc: jsPDF): number {
  return (doc as any).lastAutoTable?.finalY ?? 40
}

export default function InsightsScreen() {
  const [tab, setTab] = useState<Tab>('business')
  const [insights, setInsights] = useState<Insights | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [goals, setGoals] = useState<any[]>([])
  const [savingsLoading, setSavingsLoading] = useState(true)
  const { wallet, streak } = useDashboardStore()
  const { user } = useAuthStore()
  const canViewConsolidated = useTenantStore((s) => !!s.context?.can_view_consolidated)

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

  const handleExportExcel = async () => {
    if (!insights) return
    try {
      const { data } = await businessApi.ledger.list({ all: true })
      const rows: (string | number)[][] = [
        ['DAILI Performance Report'],
        [`Generated ${new Date().toLocaleDateString('en-GB')}`],
        [],
        ['Metric', 'Value'],
        ['Revenue (30d)', formatNaira(koboToNaira(insights.revenue))],
        ['Cost of goods (30d)', formatNaira(koboToNaira(insights.cogs ?? 0))],
        ['Gross profit (30d)', formatNaira(koboToNaira(insights.gross_profit ?? 0))],
        ['Gross margin', `${insights.gross_margin ?? 0}%`],
        ['Expenses (30d)', formatNaira(koboToNaira(insights.expenses))],
        ['Withdrawals (30d)', formatNaira(koboToNaira(insights.withdrawals ?? 0))],
        ['Profit (retained, 30d)', formatNaira(koboToNaira(insights.net_profit ?? insights.profit))],
        ['Stock value on hand', formatNaira(koboToNaira(insights.inventory?.value_kobo ?? 0))],
        ['Stock items turning', `${insights.inventory?.turning_count ?? 0}/${insights.inventory?.items ?? 0}`],
        ['Receivables', formatNaira(koboToNaira(insights.receivables_kobo))],
        ['Active debtors', String(insights.active_debtors)],
        [],
        ['Week', 'Sales (NGN)', 'Expenses (NGN)', 'Net (NGN)'],
        ...insights.cash_flow.map((w) => [w.label, (w.sales / 100).toFixed(2), (w.expense / 100).toFixed(2), (w.net / 100).toFixed(2)]),
        [],
        ['Cashbook entry', 'Type', 'Amount (NGN)', 'Date', 'Note'],
        ...data.entries.map((e: LedgerEntry) => [e.label, e.type, (e.amount_kobo / 100).toFixed(2), e.entry_date, e.note || '']),
      ]
      const tableHtml = rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('')
      const html = `<!doctype html><html><head><meta charset="utf-8"><style>table{border-collapse:collapse;font-family:Arial,sans-serif;font-size:11px}td{border:1px solid #d5d7de;padding:5px 8px;vertical-align:top}tr:first-child td{font-size:16px;font-weight:bold;color:#26205c}</style></head><body><table>${tableHtml}</table></body></html>`
      const blob = new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `daili-performance-${new Date().toISOString().slice(0, 10)}.xls`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Excel report exported!')
    } catch {
      toast.error('Could not export Excel report')
    }
  }

  const handleExportPDF = () => {
    if (!insights) return
    const doc = new jsPDF()
    doc.setFontSize(16)
    doc.setFont('helvetica', 'bold')
    doc.text(pdfText('DAILI Performance Report'), 14, 20)
    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(90, 90, 90)
    doc.text(pdfText(`Generated ${new Date().toLocaleDateString('en-GB')} · Last 30 days`), 14, 27)
    doc.setTextColor(0, 0, 0)

    const metrics: string[][] = [
      ['Metric', 'Value'],
      ['Revenue (30d)', pdfText(formatNairaFull(koboToNaira(insights.revenue)))],
      ['Cost of goods (30d)', pdfText(formatNairaFull(koboToNaira(insights.cogs ?? 0)))],
      ['Gross profit (30d)', pdfText(formatNairaFull(koboToNaira(insights.gross_profit ?? 0)))],
      ['Gross margin', `${insights.gross_margin ?? 0}%`],
      ['Expenses (30d)', pdfText(formatNairaFull(koboToNaira(insights.expenses)))],
      ['Withdrawals (30d)', pdfText(formatNairaFull(koboToNaira(insights.withdrawals ?? 0)))],
      ['Profit (retained, 30d)', pdfText(formatNairaFull(koboToNaira(insights.net_profit ?? insights.profit)))],
      ['Stock value on hand', pdfText(formatNairaFull(koboToNaira(insights.inventory?.value_kobo ?? 0)))],
      ['Stock items turning', `${insights.inventory?.turning_count ?? 0}/${insights.inventory?.items ?? 0}`],
      ['Receivables', pdfText(formatNairaFull(koboToNaira(insights.receivables_kobo)))],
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
      pdfText(w.label),
      pdfText(formatNairaFull(koboToNaira(w.sales))),
      pdfText(formatNairaFull(koboToNaira(w.expense))),
      pdfText(formatNairaFull(koboToNaira(w.net))),
    ])
    autoTable(doc, {
      startY: pdfTableEnd(doc) + 10,
      head: [[pdfText('Week'), pdfText('Sales'), pdfText('Expenses'), pdfText('Net')]],
      body: flowRows,
      theme: 'striped',
      headStyles: { fillColor: [127, 119, 221], fontSize: 9 },
      bodyStyles: { fontSize: 9 },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
      margin: { left: 14, right: 14 },
    })

    if (insights.top_margins && insights.top_margins.length > 0) {
      autoTable(doc, {
        startY: pdfTableEnd(doc) + 10,
        head: [[pdfText('Highest-margin sale'), pdfText('Sold'), pdfText('Cost'), pdfText('Margin')]],
        body: insights.top_margins.map((m) => [
          pdfText(m.label),
          pdfText(formatNairaFull(koboToNaira(m.amount_kobo))),
          pdfText(formatNairaFull(koboToNaira(m.cost_kobo))),
          pdfText(formatNairaFull(koboToNaira(m.margin_kobo))),
        ]),
        theme: 'striped',
        headStyles: { fillColor: [29, 158, 117], fontSize: 9 },
        bodyStyles: { fontSize: 9 },
        margin: { left: 14, right: 14 },
      })
    }

    if (insights.inventory) {
      const y = pdfTableEnd(doc) + 12
      doc.setFontSize(9)
      doc.setTextColor(80, 80, 80)
      doc.text(pdfText(`Inventory snapshot: ${formatNairaFull(koboToNaira(insights.inventory.value_kobo))} on hand · ${insights.inventory.turning_count}/${insights.inventory.items} items moving · ${insights.inventory.turnover_pct}% turnover`), 14, y)
    }

    doc.save(`daili-performance-${new Date().toISOString().split('T')[0]}.pdf`)
    toast.success('Performance PDF exported!')
  }

  if (loading) return <div className="text-center py-16 text-muted">Loading performance...</div>
  if (failed) return (
    <div className="text-center py-16 px-6">
      <p className="text-sm font-semibold text-primary">Couldn't load performance</p>
      <p className="text-xs text-muted mt-1 mb-4">Check your connection and try again.</p>
      <button onClick={() => window.location.reload()} className="bg-purple-600 text-white text-sm font-semibold px-6 py-3 rounded-2xl">Retry</button>
    </div>
  )
  if (!insights) return <div className="text-center py-16 text-muted">No performance data yet.</div>

  const chartData = (Array.isArray(insights.cash_flow) ? insights.cash_flow : []).map((b) => ({
    name: b.label,
    Sales: koboToNaira(b.sales),
    Expenses: koboToNaira(b.expense),
  }))

  const salesVsExpenses = [
    { name: 'Sales', value: Math.round(chartData.reduce((sum, b) => sum + b.Sales, 0)) },
    { name: 'Expenses', value: Math.round(chartData.reduce((sum, b) => sum + b.Expenses, 0)) },
  ].filter((d) => d.value > 0)

  const inv = insights.inventory
  const quickStats = [
    { label: 'Revenue', value: formatNairaFull(koboToNaira(insights.revenue)) },
    { label: 'Gross margin', value: `${insights.gross_margin ?? 0}%` },
    { label: 'Gross profit', value: formatNairaFull(koboToNaira(insights.gross_profit ?? 0)) },
    { label: 'Expenses', value: formatNairaFull(koboToNaira(insights.expenses)) },
    { label: 'Retained (net)', value: formatNairaFull(koboToNaira(insights.net_profit ?? insights.profit)) },
    { label: 'Withdrawn', value: formatNairaFull(koboToNaira(insights.withdrawals ?? 0)) },
    { label: 'Stock value', value: formatNairaFull(koboToNaira(inv?.value_kobo ?? 0)) },
    { label: 'Debtors', value: `${insights.active_debtors} (${formatNairaFull(koboToNaira(insights.receivables_kobo))})` },
  ]

  return (
    <FeaturePage
      feature="insights"
      headerRight={
        tab === 'business' ? (
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleExportPDF}
              className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/20 active:bg-white/20 transition"
            >
              <FileText size={13} />
              PDF
            </button>
            <button
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/20 active:bg-white/20 transition"
            >
              <FileSpreadsheet size={13} />
              Excel
            </button>
          </div>
        ) : undefined
      }
    >
      <div className="pt-4 px-4 lg:mx-auto lg:max-w-7xl lg:px-8 lg:pt-6">
        <div className="flex gap-1 rounded-2xl p-1 surface-card border border-surface-border card-soft-sm mb-4">
          {([
            { key: 'business' as Tab, label: 'Business' },
            ...(canViewConsolidated ? [{ key: 'locations' as Tab, label: 'Locations' }] : []),
            { key: 'savings' as Tab, label: 'My savings' },
          ]).map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex-1 rounded-xl py-2 text-sm font-medium transition ${tab === key ? 'bg-purple-600 text-white shadow-sm' : 'text-muted hover:bg-surface-elevated'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'business' ? (
        <div className="pb-6 px-4 pt-0 lg:mx-auto lg:max-w-7xl lg:px-8 lg:pt-6 lg:pb-10">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {quickStats.map((s) => (
              <div key={s.label} className="surface-card border border-surface-border rounded-2xl p-4 card-soft-sm">
                <p className="text-[11px] uppercase tracking-wider text-muted">{s.label}</p>
                <p className="mt-1 text-lg font-bold text-primary lg:text-xl">{s.value}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 lg:grid lg:grid-cols-2 lg:gap-4">
            <div className="surface-card border border-surface-border rounded-2xl p-4 card-soft mb-4 lg:mb-0">
              <p className="text-secondary text-xs font-semibold tracking-wider mb-3">CASH FLOW — LAST 6 WEEKS</p>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} barGap={2}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-border)" vertical={false} />
                    <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={10} tickLine={false} axisLine={false} />
                    <YAxis hide />
                    <Tooltip
                      contentStyle={{ background: 'var(--surface-elevated)', border: '1px solid var(--surface-border)', borderRadius: 8, color: 'var(--text-primary)' }}
                      labelStyle={{ color: 'var(--text-muted)' }}
                      formatter={(value: number) => formatNaira(value)}
                    />
                    <Bar dataKey="Sales" radius={[6, 6, 0, 0]} fill="#1D9E75" />
                    <Bar dataKey="Expenses" radius={[6, 6, 0, 0]} fill="#D85A30" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="surface-card border border-surface-border rounded-2xl p-4 card-soft mb-4 lg:mb-0">
              <p className="text-secondary text-xs font-semibold tracking-wider mb-3">SALES VS EXPENSES</p>
              {salesVsExpenses.length > 0 ? (
                <div className="flex items-center gap-4">
                  <div className="h-44 w-44 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={salesVsExpenses} dataKey="value" nameKey="name" innerRadius={46} outerRadius={68} paddingAngle={3} stroke="none">
                          {salesVsExpenses.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                        </Pie>
                        <Tooltip
                          contentStyle={{ background: 'var(--surface-elevated)', border: '1px solid var(--surface-border)', borderRadius: 8, color: 'var(--text-primary)' }}
                          formatter={(value: number) => formatNaira(value)}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex-1 space-y-3">
                    {salesVsExpenses.map((d, i) => (
                      <div key={d.name} className="flex items-center gap-2 text-xs">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                        <span className="text-secondary flex-1">{d.name}</span>
                        <span className="text-primary font-semibold">{formatNaira(d.value)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted text-center py-10">Record sales or expenses to see the breakdown.</p>
              )}
            </div>
          </div>

          <div className="mt-4 lg:grid lg:grid-cols-2 lg:gap-4">
            {inv && (
              <div className="surface-card border border-surface-border rounded-2xl p-4 card-soft mb-4 lg:mb-0">
                <p className="text-secondary text-xs font-semibold tracking-wider mb-3">INVENTORY HEALTH</p>
                <div className="grid grid-cols-3 gap-2 mb-3">
                  <div className="surface-elevated rounded-xl px-3 py-2.5">
                    <p className="text-muted text-[10px] uppercase tracking-wider">Value on hand</p>
                    <p className="text-sm font-bold text-primary">{formatNairaCompact(koboToNaira(inv.value_kobo))}</p>
                  </div>
                  <div className="surface-elevated rounded-xl px-3 py-2.5">
                    <p className="text-muted text-[10px] uppercase tracking-wider">Turnover</p>
                    <p className="text-sm font-bold text-primary">{inv.turnover_pct}%</p>
                  </div>
                  <div className="surface-elevated rounded-xl px-3 py-2.5">
                    <p className="text-muted text-[10px] uppercase tracking-wider">Items moving</p>
                    <p className="text-sm font-bold text-primary">{inv.turning_count}/{inv.items}</p>
                  </div>
                </div>
                <p className="text-muted text-xs leading-relaxed">
                  {inv.dead_count > 0
                    ? `${inv.dead_count} item${inv.dead_count > 1 ? 's' : ''} on hand haven't sold in 30 days — capital is sitting idle. Consider a promotion.`
                    : inv.items === 0
                      ? 'Record stock with a cost and item name to see turnover here.'
                      : 'All your stocked items are selling — keep your best sellers well-stocked.'}
                </p>
              </div>
            )}

            {insights.top_margins && insights.top_margins.length > 0 && (
              <div className="surface-card border border-surface-border rounded-2xl p-4 card-soft mb-4 lg:mb-0">
                <p className="text-secondary text-xs font-semibold tracking-wider mb-3">HIGHEST-MARGIN SALES</p>
                <div className="space-y-2">
                  {insights.top_margins.map((m, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full surface-elevated text-secondary text-xs font-bold flex items-center justify-center">{i + 1}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-primary text-sm font-medium truncate">{m.label}</p>
                        <p className="text-muted text-[10px]">sold {formatNairaFull(koboToNaira(m.amount_kobo))} · cost {formatNairaFull(koboToNaira(m.cost_kobo))}</p>
                      </div>
                      <p className="text-sm font-bold text-teal-600 dark:text-teal-300">+{formatNairaFull(koboToNaira(m.margin_kobo))}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : tab === 'locations' ? (
        <LocationsTab />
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

const REPORT_PERIODS: { key: 'today' | 'week' | 'month' | 'year'; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
]

function LocationsTab() {
  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'year'>('month')
  const [data, setData] = useState<ConsolidatedReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setFailed(false)
    businessApi.consolidatedReport(period)
      .then(({ data }) => { if (active) setData(data) })
      .catch(() => { if (active) setFailed(true) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [period])

  const locationPie = (data?.locations ?? [])
    .map(({ location, report }) => ({ name: location.name, value: Math.round(koboToNaira(report.revenue_kobo)) }))
    .filter((d) => d.value > 0)

  return (
    <div className="pb-6 px-4 pt-0 lg:mx-auto lg:max-w-7xl lg:px-8 lg:pt-6 lg:pb-10">
      <div className="mb-4 flex gap-1 rounded-2xl p-1 surface-card border border-surface-border card-soft-sm">
        {REPORT_PERIODS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setPeriod(key)}
            className={`flex-1 rounded-xl py-1.5 text-xs font-semibold transition ${period === key ? 'bg-purple-600 text-white shadow-sm' : 'text-muted hover:bg-surface-elevated'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-muted">Loading location report...</div>
      ) : failed || !data ? (
        <div className="surface-card border border-surface-border card-soft rounded-2xl p-6 text-center">
          <p className="text-sm font-semibold text-primary">Could not load the consolidated report</p>
          <p className="mt-1 text-xs text-muted">Check your connection and try a different period.</p>
        </div>
      ) : (
        <>
          <div className="mb-4 surface-card border border-surface-border rounded-2xl p-4 card-soft">
            <p className="text-secondary text-xs font-semibold uppercase tracking-wider">All accessible locations</p>
            <p className="mt-1 text-2xl font-bold text-primary">{formatNairaFull(koboToNaira(data.report.revenue_kobo))}</p>
            <p className="text-[11px] text-muted">Revenue · {data.report.sales_count} sales · {data.report.gross_margin}% margin</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Metric label="Gross profit" value={formatNairaCompact(koboToNaira(data.report.gross_profit_kobo))} />
              <Metric label="Expenses" value={formatNairaCompact(koboToNaira(data.report.expenses_kobo))} />
              <Metric label="Net profit" value={formatNairaCompact(koboToNaira(data.report.net_profit_kobo))} />
            </div>
          </div>

          {locationPie.length > 0 && (
            <div className="mb-4 surface-card border border-surface-border rounded-2xl p-4 card-soft">
              <p className="text-secondary text-xs font-semibold tracking-wider mb-3">REVENUE SHARE BY LOCATION</p>
              <div className="flex items-center gap-4">
                <div className="h-40 w-40 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={locationPie} dataKey="value" nameKey="name" innerRadius={44} outerRadius={66} paddingAngle={3} stroke="none">
                        {locationPie.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                      </Pie>
                      <Tooltip
                        contentStyle={{ background: 'var(--surface-elevated)', border: '1px solid var(--surface-border)', borderRadius: 8, color: 'var(--text-primary)' }}
                        formatter={(value: number) => formatNaira(value)}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 space-y-2">
                  {locationPie.map((d, i) => (
                    <div key={d.name} className="flex items-center gap-2 text-xs">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                      <span className="text-secondary flex-1 truncate">{d.name}</span>
                      <span className="text-primary font-semibold">{formatNaira(d.value)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {data.locations.length === 0 ? (
            <div className="surface-card border border-surface-border card-soft rounded-2xl p-6 text-center">
              <p className="text-sm font-semibold text-primary">No locations to compare</p>
              <p className="mt-1 text-xs text-muted">Add a location from Team & access to start tracking performance.</p>
            </div>
          ) : (
            <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 xl:grid-cols-3">
              {data.locations.map(({ location, report }) => (
                <div key={location.id} className="surface-card border border-surface-border card-soft-sm rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-primary">{location.name}</p>
                      <p className="text-[10px] text-muted">{location.code || 'No code'} · {report.sales_count} sales</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-purple-500/10 px-2 py-0.5 text-[10px] font-semibold text-purple-600 dark:text-purple-300">
                      {report.gross_margin}% margin
                    </span>
                  </div>
                  <p className="mt-2 text-xl font-bold text-primary">{formatNairaFull(koboToNaira(report.revenue_kobo))}</p>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <Metric label="Gross profit" value={formatNairaCompact(koboToNaira(report.gross_profit_kobo))} />
                    <Metric label="Expenses" value={formatNairaCompact(koboToNaira(report.expenses_kobo))} />
                    <Metric label="Net profit" value={formatNairaCompact(koboToNaira(report.net_profit_kobo))} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl surface-elevated px-2.5 py-2">
      <p className="text-[9px] uppercase tracking-wider text-muted">{label}</p>
      <p className="truncate text-xs font-bold text-primary">{value}</p>
    </div>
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
  const activeGoals = goals.filter((g) => g.status !== 'cancelled')
  const completed = activeGoals.filter((g) => g.status === 'completed').length
  const goalBreakdown = activeGoals
    .map((g) => ({ name: g.name, value: Math.max(0, Number(g.saved_amount) || 0) }))
    .filter((d) => d.value > 0)
  const allocated = goalBreakdown.reduce((sum, d) => sum + d.value, 0)
  const unallocated = Math.max(0, (wallet?.saved_amount ?? 0) - allocated)
  const pieData = [
    ...(unallocated > 0 ? [{ name: 'Available savings', value: unallocated }] : []),
    ...goalBreakdown,
  ]

  const summary = [
    { label: 'Total saved', value: wallet ? formatNaira(wallet.saved_amount) : '—' },
    { label: 'Current streak', value: streak ? `${streak.current_streak}d` : '—' },
    { label: 'Longest streak', value: streak ? `${streak.longest_streak}d` : '—' },
    { label: 'Goals completed', value: String(completed) },
  ]

  return (
    <div className="pb-6 px-4 pt-0 lg:mx-auto lg:max-w-7xl lg:px-8 lg:pt-6 lg:pb-10">
      <div className="grid grid-cols-2 gap-3 mb-4 lg:grid-cols-4">
        {summary.map((s) => (
          <div key={s.label} className="surface-card border border-surface-border rounded-2xl p-4 card-soft-sm">
            <p className="text-[11px] uppercase tracking-wider text-muted">{s.label}</p>
            <p className="mt-1 text-xl font-bold text-primary">{s.value}</p>
          </div>
        ))}
      </div>

      {pieData.length > 0 ? (
        <div className="surface-card border border-surface-border rounded-2xl p-4 card-soft mb-4">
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
                    formatter={(value: number) => formatNaira(value)}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-2">
              {pieData.map((d, i) => (
                <div key={d.name} className="flex items-center gap-2 text-xs">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                  <span className="text-secondary flex-1 truncate">{d.name}</span>
                  <span className="text-primary font-semibold">{formatNaira(d.value)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        !loading && (
          <div className="surface-card border border-surface-border rounded-2xl p-4 card-soft mb-4 text-sm text-muted text-center py-6">
            Save or create a goal to see your savings breakdown.
          </div>
        )
      )}

      {streak && (
        <div className="surface-card border border-surface-border rounded-2xl p-4 card-soft mb-2">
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
