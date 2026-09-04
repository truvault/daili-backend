import React, { useEffect, useState } from 'react'
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts'
import { transactionsApi, goalsApi, autoSaveApi, walletApi, profileApi, type Transaction } from '../services/api'
import { useDashboardStore, useAuthStore } from '../store'
import toast from 'react-hot-toast'
import { getTranslation, type Language, type TranslationKey } from '../i18n/translations'
import { FeaturePage } from '../components/layout/FeaturePage'
import { FeatureGlyph } from '../components/FeatureGlyph'

const TYPE_LABELS: Record<string, { label: string; color: string; bgColor: string }> = {
  deposit: { label: 'Deposit', color: '#1D9E75', bgColor: '#1a2a20' },
  save: { label: 'Save', color: '#7F77DD', bgColor: '#1e1428' },
  auto_save: { label: 'Auto-save', color: '#1D9E75', bgColor: '#1a2a20' },
  unsave: { label: 'Unsave', color: '#BA7517', bgColor: '#1e1a14' },
  withdrawal: { label: 'Withdrawal', color: '#D85A30', bgColor: '#2a1a14' },
}

function formatNaira(n: number | undefined) {
  if (n === undefined || n === null) return '₦0'
  return '₦' + n.toLocaleString('en-NG')
}
function formatDate(s: string) {
  const d = new Date(s)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })
}

export function HistoryScreen() {
  const { user } = useAuthStore()
  const [txs, setTxs] = useState<Transaction[]>([])
  const [filter, setFilter] = useState<string>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const lang = (user?.preferred_language || 'english') as Language
  const t = (key: TranslationKey) => getTranslation(lang, key)

  useEffect(() => {
    setLoading(true)
    setError(null)
    transactionsApi.list(filter === 'all' ? undefined : filter)
      .then(({ data }) => {
        console.log('Transactions response:', data)
        setTxs(data.transactions || [])
      })
      .catch((err) => {
        console.error('Failed to load transactions:', err)
        setError(err.response?.data?.message || err.message || 'Failed to load transactions')
        toast.error('Could not load transactions')
      })
      .finally(() => setLoading(false))
  }, [filter])

  if (error) {
    return (
      <div className="p-4 text-center">
        <p className="text-red-400">{error}</p>
        <button onClick={() => setFilter('all')} className="mt-2 text-purple-400">Retry</button>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (txs.length === 0) {
    return (
      <FeaturePage feature="history">
        <div className="text-center py-12 px-4">
          <p className="text-secondary text-sm">{t('no_transactions')}</p>
        </div>
      </FeaturePage>
    )
  }

  const grouped = txs.reduce<Record<string, Transaction[]>>((acc, tx) => {
    const key = formatDate(tx.created_at)
    if (!acc[key]) acc[key] = []
    acc[key].push(tx)
    return acc
  }, {})

return (
    <FeaturePage feature="history">
      <div className="px-4 pt-2">
        <div className="flex gap-2 pb-4 overflow-x-auto">
          {['all', 'save', 'deposit', 'withdrawal', 'auto_save'].map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${filter === f ? 'bg-purple-400 text-white' : 'bg-surface-elevated text-muted'}`}>
              {f === 'all' ? t('all') : f === 'auto_save' ? t('auto_save') : f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        {Object.entries(grouped).map(([date, items]) => (
          <div key={date}>
            <p className="py-2 text-[10px] font-bold text-secondary tracking-widest uppercase">{date}</p>
            {items.map(tx => {
              const meta = TYPE_LABELS[tx.type] || TYPE_LABELS.save
              const isIn = ['deposit', 'save', 'auto_save'].includes(tx.type)
              return (
                <div key={tx.id} className="flex items-center gap-3 py-3 border-b border-surface-elevated">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: meta.bgColor }}>
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">{''}
                      {isIn
                        ? <path d="M7 2v10M2 7h10" stroke={meta.color} strokeWidth="1.8" strokeLinecap="round"/>
                        : <path d="M7 12V2M2 7l5 5 5-5" stroke={meta.color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>}
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-primary text-xs font-medium truncate">{tx.description || meta.label}</p>
                    <p className="text-secondary text-[10px]">{new Date(tx.created_at).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                  <p className={`text-sm font-semibold`} style={{ color: isIn ? '#1D9E75' : '#D85A30' }}>
                    {isIn ? '+' : '-'}{formatNaira(tx.amount_kobo ? tx.amount_kobo / 100 : undefined)}
                  </p>
                </div>
              )
            })}
          </div>
))}
      </div>
    </FeaturePage>
  )
}

export function GoalsScreen() {
  const { user } = useAuthStore()
  const [goals, setGoals] = useState<any[]>([])
  const [openGoalModal, setOpenGoalModal] = useState(false)
  const [selectedGoal, setSelectedGoal] = useState<any>(null)
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [deadline, setDeadline] = useState('')
  const [lockType, setLockType] = useState<'soft' | 'hard'>('hard')
  const [loading, setLoading] = useState(false)

  const lang = (user?.preferred_language || 'english') as Language
  const t = (key: TranslationKey) => getTranslation(lang, key)

  useEffect(() => {
    goalsApi.list().then(({ data }) => setGoals(data.goals))
  }, [])

  const createGoal = async () => {
    if (!name || !target) { toast.error('Name and target amount required'); return }
    setLoading(true)
    try {
      const { data } = await goalsApi.create({
        name,
        target_amount: parseFloat(target),
        deadline: deadline || undefined,
        lock_type: lockType
      })
      setGoals(prev => [data.goal, ...prev])
      setOpenGoalModal(false); setName(''); setTarget(''); setDeadline(''); setLockType('hard')
      toast.success('Goal created!')
    } catch { toast.error('Could not create goal') } finally { setLoading(false) }
  }

  const colors = ['#7F77DD', '#1D9E75', '#BA7517', '#D85A30', '#378ADD']

  return (
    <FeaturePage
      feature="goals"
      actions={
        <button onClick={() => setOpenGoalModal(true)} className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center active:bg-white/20 transition">
          <FeatureGlyph name="plus" size={18} />
        </button>
      }
    >
      <div className="px-4 pt-2 space-y-3">
        {goals.map((g, i) => (
          <button key={g.id} onClick={() => setSelectedGoal(g)} className="w-full text-left bg-surface-elevated rounded-2xl overflow-hidden">
            <div className="p-4" style={{ background: `${colors[i % colors.length]}22` }}>
              <div className="flex justify-between items-start mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-primary font-semibold text-base">{g.name}</h3>
                    {g.lock_type && (
                      <span className={`text-[10px] px-2 py-0.5 rounded-full ${g.lock_type === 'hard' ? 'bg-amber-400/20 text-amber-400' : 'bg-teal-400/20 text-teal-400'}`}>
                        {g.lock_type === 'hard' ? '🔒 Hard Lock' : '🔓 Soft Lock'}
                      </span>
                    )}
                  </div>
                  {g.deadline && <p className="text-secondary text-xs mt-0.5">Due {new Date(g.deadline).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</p>}
                </div>
                <span className="text-2xl font-bold" style={{ color: colors[i % colors.length] }}>{g.progress_percentage}%</span>
              </div>
              <div className="h-2 bg-black/20 rounded-full overflow-hidden mb-3">
                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${g.progress_percentage}%`, background: colors[i % colors.length] }} />
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted">₦{g.saved_amount?.toLocaleString() || 0} saved</span>
                <span className="text-secondary">Goal: ₦{g.target_amount?.toLocaleString() || 0}</span>
              </div>
            </div>
            <div className="flex divide-x divide-surface-border">
              <div className="flex-1 p-3 text-center">
                <p className="text-secondary text-[10px] mb-0.5">{t('remaining')}</p>
                <p className="text-primary text-sm font-semibold">₦{(g.remaining || 0).toLocaleString()}</p>
              </div>
              {g.daily_needed && (
                <div className="flex-1 p-3 text-center">
                  <p className="text-secondary text-[10px] mb-0.5">{t('daily_needed')}</p>
                  <p className="text-primary text-sm font-semibold">₦{Math.round(g.daily_needed).toLocaleString()}</p>
                </div>
              )}
              <div className="flex-1 p-3 text-center">
                <p className="text-secondary text-[10px] mb-0.5">{t('status')}</p>
                <p className="text-xs font-semibold" style={{ color: g.status === 'active' ? '#1D9E75' : '#888' }}>{g.status === 'active' ? t('active') : t('completed')}</p>
              </div>
            </div>
          </button>
        ))}
      </div>

      {openGoalModal && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50" onClick={() => setOpenGoalModal(false)}>
          <div className="bg-white w-full rounded-t-3xl p-6 max-w-sm mx-auto" onClick={e => e.stopPropagation()}>
            <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-5" />
            <h3 className="text-neutral-900 text-lg font-semibold mb-4">{t('new_goal')}</h3>
            <div className="space-y-3 mb-5">
              <input value={name} onChange={e => setName(e.target.value)} placeholder={t('goal_name')} className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl px-4 py-3.5 text-neutral-900 placeholder:text-neutral-400 focus:border-purple-400 focus:outline-none" />
              <input type="number" value={target} onChange={e => setTarget(e.target.value)} placeholder={t('target_amount')} className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl px-4 py-3.5 text-neutral-900 placeholder:text-neutral-400 focus:border-purple-400 focus:outline-none" />
              <input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} placeholder={t('deadline')} className="w-full bg-neutral-100 border border-neutral-200 rounded-2xl px-4 py-3.5 text-neutral-900 [color-scheme:light] focus:border-purple-400 focus:outline-none" />

              {/* Lock Type Selector */}
              <div>
                <label className="text-neutral-500 text-xs mb-2 block">Lock Type</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setLockType('soft')}
                    className={`flex-1 p-3 rounded-xl border ${lockType === 'soft' ? 'border-teal-500 bg-teal-50' : 'border-neutral-200'}`}
                  >
                    <p className="text-neutral-900 text-sm font-medium">🔓 Soft Lock</p>
                    <p className="text-neutral-500 text-xs">0.5% fee to withdraw anytime</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLockType('hard')}
                    className={`flex-1 p-3 rounded-xl border ${lockType === 'hard' ? 'border-amber-500 bg-amber-50' : 'border-neutral-200'}`}
                  >
                    <p className="text-neutral-900 text-sm font-medium">🔒 Hard Lock</p>
                    <p className="text-neutral-500 text-xs">5% fee for early withdrawal</p>
                  </button>
                </div>
              </div>
            </div>
            <button onClick={createGoal} disabled={loading} className="w-full bg-purple-400 disabled:opacity-50 text-white font-semibold rounded-2xl py-4">
              {loading ? t('saving') : t('create_goal')}
            </button>
          </div>
        </div>
      )}

      {/* Goal Detail Modal with Charts */}
      {selectedGoal && <GoalsDetailScreen goal={selectedGoal} onClose={() => setSelectedGoal(null)} />}
    </FeaturePage>
  )
}

export function StatsScreen() {
  const { wallet, streak } = useDashboardStore()
  const { user } = useAuthStore()
  const [goals, setGoals] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const lang = (user?.preferred_language || 'english') as Language
  const t = (key: TranslationKey) => getTranslation(lang, key)

  useEffect(() => {
    goalsApi.list().then(({ data }) => {
      setGoals(data.goals)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  const completed = goals.filter(g => g.status === 'completed').length

  return (
    <FeaturePage feature="stats" eyebrow="Savings" title={t('stats')}>
      <div className="px-4 pt-4">
      <div className="grid grid-cols-2 gap-3 mb-5">
          {[
            { label: t('total_saved'), value: wallet ? `₦${Math.round(wallet.saved_amount).toLocaleString()}` : '—', color: '#7F77DD' },
            { label: t('current_streak'), value: streak ? `${streak.current_streak} ${t('day_streak')}` : '—', color: '#1D9E75' },
            { label: t('longest_streak'), value: streak ? `${streak.longest_streak} ${t('day_streak')}` : '—', color: '#BA7517' },
            { label: t('goals_completed'), value: String(completed), color: '#D85A30' },
          ].map(s => (
            <div key={s.label} className="bg-gradient-to-br from-purple-500/15 via-purple-500/10 to-transparent border border-purple-400/20 rounded-2xl p-4">
              <p className="text-secondary text-xs mb-1">{s.label}</p>
              <p className="text-2xl font-bold" style={{ color: s.color }}>{s.value}</p>
            </div>
          ))}
        </div>
      {streak && (
        <div className="bg-gradient-to-br from-purple-500/15 via-purple-500/10 to-transparent border border-purple-400/20 rounded-2xl p-4 mb-4">
          <p className="text-muted text-xs font-semibold mb-3 tracking-wider uppercase">{t('streak_calendar')}</p>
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
            <span><span className="inline-block w-2 h-2 bg-teal-400 rounded-sm mr-1 opacity-85" />{t('saved_legend')}</span>
            <span><span className="inline-block w-2 h-2 bg-purple-400 rounded-sm mr-1" />{t('today_legend')}</span>
          </div>
        </div>
      )}
      </div>
    </FeaturePage>
  )
}



export function ProfileScreen() {
  const { user, logout } = useAuthStore()
  const { autoSave } = useDashboardStore()
  const [autoSaveAmount, setAutoSaveAmount] = useState(String((autoSave?.daily_amount_kobo ?? 50000) / 100))
  const [autoSaveActive, setAutoSaveActive] = useState(autoSave?.is_active ?? true)
  const [saving, setSaving] = useState(false)
  const [tempLock, setTempLock] = useState((user as any)?.temp_lock_minutes ?? 0)
  const [savingLock, setSavingLock] = useState(false)

  const lang = (user?.preferred_language || 'english') as Language
  const t = (key: TranslationKey) => getTranslation(lang, key)

  const saveAutoSave = async () => {
    setSaving(true)
    try {
      await autoSaveApi.update({ daily_amount: parseFloat(autoSaveAmount), is_active: autoSaveActive })
      toast.success('Auto-save updated!')
    } catch { toast.error('Could not update auto-save') } finally { setSaving(false) }
  }

  const saveTempLock = async () => {
    setSavingLock(true)
    try {
      await profileApi.updateTempLock(tempLock)
      useAuthStore.getState().setTempLockMinutes(tempLock)
      toast.success(tempLock > 0 ? `App will lock after ${tempLock} min` : 'Auto-lock disabled')
    } catch { toast.error('Could not update') } finally { setSavingLock(false) }
  }

  const initials = user?.full_name.split(' ').map(n => n[0]).slice(0, 2).join('') ?? 'DA'

  return (
    <div className="pb-4">
      <div className="px-4 pt-6 pb-5 text-center">
        <div className="w-16 h-16 bg-purple-400 rounded-full flex items-center justify-center text-white text-xl font-bold mx-auto mb-3">{initials}</div>
        <h2 className="text-primary text-lg font-semibold">{user?.full_name}</h2>
        <p className="text-secondary text-sm">{user?.phone}</p>
        <div className="flex gap-2 justify-center mt-3">
          <span className="bg-purple-50/10 text-purple-200 text-xs px-3 py-1 rounded-full border border-purple-400/20">{t('edit_profile')}</span>
          <span className={`text-xs px-3 py-1 rounded-full ${user?.kyc_status === 'verified' ? 'bg-teal-400/10 text-teal-400 border border-teal-400/20' : 'bg-amber-400/10 text-amber-400 border border-amber-400/20'}`}>
            {t('kyc_status')} {user?.kyc_status ?? 'pending'}
          </span>
        </div>
      </div>

      <div className="mx-4 bg-surface-elevated rounded-2xl p-4 mb-3">
        <p className="text-muted text-xs font-semibold mb-3 tracking-wider uppercase">{t('auto_save_settings')}</p>
        <div className="flex items-center justify-between mb-3">
          <span className="text-primary text-sm">{t('daily_amount')}</span>
          <div className="flex items-center gap-1">
            <span className="text-muted text-sm">₦</span>
            <input type="number" value={autoSaveAmount} onChange={e => setAutoSaveAmount(e.target.value)} className="w-20 bg-surface-bg border border-surface-border rounded-lg px-2 py-1.5 text-primary text-sm text-right focus:border-purple-400 focus:outline-none" />
          </div>
        </div>
        <div className="flex items-center justify-between mb-4">
          <span className="text-primary text-sm">{t('active_label')}</span>
          <button onClick={() => setAutoSaveActive(!autoSaveActive)} className={`w-11 h-6 rounded-full relative transition-colors ${autoSaveActive ? 'bg-teal-400' : 'bg-surface-border'}`}>
            <div className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-all ${autoSaveActive ? 'left-5' : 'left-0.5'}`} />
          </button>
        </div>
        <button onClick={saveAutoSave} disabled={saving} className="w-full bg-purple-400 disabled:opacity-50 text-white text-sm font-medium rounded-xl py-2.5">
          {saving ? t('saving') : t('save_settings')}
        </button>
      </div>

      <div className="mx-4 bg-surface-elevated rounded-2xl p-4 mb-3">
        <p className="text-muted text-xs font-semibold mb-3 tracking-wider uppercase">{t('auto_lock')}</p>
        <p className="text-secondary text-xs mb-3">{t('auto_lock_desc')}</p>
        <select
          value={tempLock}
          onChange={e => setTempLock(Number(e.target.value))}
          className="w-full bg-surface-bg text-primary text-sm px-4 py-3 rounded-xl border border-surface-border focus:border-purple-400 focus:outline-none mb-3"
        >
          <option value={0}>{t('disabled')}</option>
          <option value={5}>5 {t('minutes')}</option>
          <option value={10}>10 {t('minutes')}</option>
          <option value={15}>15 {t('minutes')}</option>
          <option value={30}>30 {t('minutes')}</option>
          <option value={60}>1 {t('hour')}</option>
        </select>
        <button onClick={saveTempLock} disabled={savingLock} className="w-full bg-teal-400 disabled:opacity-50 text-white text-sm font-medium rounded-xl py-2.5">
          {savingLock ? t('saving') : t('save_settings')}
        </button>
      </div>

      {[
        { label: t('link_bank'), value: 'GTBank ···4521' },
        { label: t('language'), value: user?.preferred_language === 'pidgin' ? 'Pidgin + EN' : 'English' },
        { label: t('change_pin'), value: '' },
        { label: t('notifications_on'), value: 'On' },
      ].map(item => (
        <div key={item.label} className="flex items-center justify-between px-4 py-3.5 border-b border-surface-elevated">
          <span className="text-primary text-sm">{item.label}</span>
          <span className="text-secondary text-xs">{item.value}</span>
        </div>
      ))}

      <button onClick={async () => {
        if (!confirm('Add ₦1,000,000 to wallet?')) return
        try {
          const { data } = await walletApi.fund(1000000)
          useDashboardStore.getState().updateWallet(data.wallet)
          toast.success('Wallet funded!')
        } catch { toast.error('Failed') }
      }} className="mx-4 mt-3 w-full bg-teal-400/20 text-teal-400 text-sm font-medium py-3 border border-teal-400/30 rounded-2xl">
        + {t('add_funds_test')}
      </button>

      <button onClick={() => { logout(); toast.success('Logged out.') }} className="mx-4 mt-3 w-full text-coral-400 text-sm font-medium py-3 border border-coral-400/30 rounded-2xl">
        {t('logout')}
      </button>
    </div>
  )
}

export function GoalsDetailScreen({ goal, onClose }: { goal: any; onClose: () => void }) {
  const colors = ['#7F77DD', '#1D9E75', '#BA7517', '#D85A30', '#378ADD']
  const colorIndex = 0

  return (
    <div className="fixed inset-0 bg-black/70 flex items-end z-50" onClick={onClose}>
      <div className="bg-white w-full rounded-t-3xl p-6 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-5" />

        <div className="flex items-center justify-between mb-6">
          <div className="flex-1">
            <h3 className="text-neutral-900 text-lg font-semibold">{goal.name}</h3>
            <p className="text-neutral-500 text-xs mt-1">Goal Details</p>
          </div>
          <div className="w-16 h-16 relative">
            <CircularProgressbar
              value={goal.progress_percentage || 0}
              text=""
              styles={buildStyles({
                textSize: '0px',
                pathColor: colors[colorIndex],
                textColor: 'transparent',
                trailColor: '#e2e4ea',
                backgroundColor: 'transparent',
              })}
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-neutral-900 text-sm font-bold">{goal.progress_percentage || 0}%</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="bg-neutral-100 rounded-xl p-4">
            <p className="text-neutral-500 text-xs">Saved</p>
            <p className="text-neutral-900 text-lg font-bold">₦{(goal.saved_amount || 0).toLocaleString()}</p>
          </div>
          <div className="bg-neutral-100 rounded-xl p-4">
            <p className="text-neutral-500 text-xs">Target</p>
            <p className="text-neutral-900 text-lg font-bold">₦{(goal.target_amount || 0).toLocaleString()}</p>
          </div>
          <div className="bg-neutral-100 rounded-xl p-4">
            <p className="text-neutral-500 text-xs">Remaining</p>
            <p className="text-neutral-900 text-lg font-bold">₦{(goal.remaining || 0).toLocaleString()}</p>
          </div>
          <div className="bg-neutral-100 rounded-xl p-4">
            <p className="text-neutral-500 text-xs">Daily Needed</p>
            <p className="text-neutral-900 text-lg font-bold">₦{Math.round(goal.daily_needed || 0).toLocaleString()}</p>
          </div>
        </div>

        <div className="bg-neutral-100 rounded-xl p-4 mb-4">
          <p className="text-neutral-500 text-xs mb-3">Progress Over Time</p>
          <div className="h-32">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={[
                { day: 'Week 1', amount: (goal.saved_amount || 0) * 0.2 },
                { day: 'Week 2', amount: (goal.saved_amount || 0) * 0.4 },
                { day: 'Week 3', amount: (goal.saved_amount || 0) * 0.6 },
                { day: 'Week 4', amount: goal.saved_amount || 0 },
              ]}>
                <defs>
                  <linearGradient id="goalProgress" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7F77DD" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#7F77DD" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" stroke="#9094a0" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis hide />
                <Tooltip contentStyle={{ background: '#ffffff', border: '1px solid #e2e4ea', borderRadius: '8px' }} labelStyle={{ color: '#52525b' }} itemStyle={{ color: '#18181b' }} />
                <Area type="monotone" dataKey="amount" stroke="#7F77DD" fill="url(#goalProgress)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {goal.lock_type && (
          <div className={`rounded-xl p-4 mb-4 ${goal.lock_type === 'hard' ? 'bg-amber-50 border border-amber-200' : 'bg-teal-50 border border-teal-200'}`}>
            <div className="flex items-center gap-2">
              <span>{goal.lock_type === 'hard' ? '🔒' : '🔓'}</span>
              <span className={`text-sm font-medium ${goal.lock_type === 'hard' ? 'text-amber-700' : 'text-teal-700'}`}>
                {goal.lock_type === 'hard' ? 'Hard Lock - 5% fee for early withdrawal' : 'Soft Lock - 0.5% fee to withdraw anytime'}
              </span>
            </div>
          </div>
        )}

        {goal.deadline && (
          <div className="bg-neutral-100 rounded-xl p-4 mb-4">
            <p className="text-neutral-500 text-xs">Target Date</p>
            <p className="text-neutral-900 text-sm font-medium">{new Date(goal.deadline).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
          </div>
        )}

        <button onClick={onClose} className="w-full mt-2 bg-neutral-100 text-neutral-600 font-medium rounded-xl py-3">
          Close
        </button>
      </div>
    </div>
  )
}
