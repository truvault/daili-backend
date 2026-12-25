import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { businessApi, type LevyReceipt, type LevyIncident, type LevyPattern } from '../../services/api'
import { formatNaira, koboToNaira, timeAgo, formatDate } from '../../utils/format'
import { useAuthStore, useBusinessStore, useTenantStore } from '../../store'
import { FeaturePage } from '../../components/layout/FeaturePage'
import { WriteLocationNotice } from '../../components/tenancy/WriteLocationNotice'
import KeypadInput from '../../components/ui/KeypadInput'

export default function ShieldScreen() {
  const { user } = useAuthStore()
  const { profile } = useBusinessStore()
  const allLocations = useTenantStore((s) => !!s.context?.all_locations)
  const [receipts, setReceipts] = useState<LevyReceipt[]>([])
  const [incidents, setIncidents] = useState<LevyIncident[]>([])
  const [patterns, setPatterns] = useState<LevyPattern[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showReceipt, setShowReceipt] = useState(false)
  const [showIncident, setShowIncident] = useState(false)
  const [newReceipt, setNewReceipt] = useState<LevyReceipt | null>(null)

  const [rAmount, setRAmount] = useState('')
  const [rDemander, setRDemander] = useState('')
  const [rLocation, setRLocation] = useState('')

  const [iAmount, setIAmount] = useState('')
  const [iDemander, setIDemander] = useState('')
  const [iLocation, setILocation] = useState('')

  const load = async () => {
    try {
      const { data } = await businessApi.shield.list()
      setReceipts(data.receipts)
      setIncidents(data.incidents)
      setPatterns(data.patterns || [])
    } catch {
      toast.error('Could not load shield data')
    } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const genReceipt = async () => {
    if (allLocations) { toast.error('Select one location to generate a receipt.'); return }
    setSaving(true)
    try {
      const { data } = await businessApi.shield.receipt({
        amount: rAmount ? parseFloat(rAmount) : undefined,
        demander: rDemander.trim() || undefined,
        location: rLocation.trim() || undefined,
      })
      setShowReceipt(false); setRAmount(''); setRDemander(''); setRLocation('')
      setNewReceipt(data.receipt)
      setReceipts(prev => [data.receipt, ...prev])
    } catch {
      toast.error('Could not generate receipt')
    } finally { setSaving(false) }
  }

  const reportIncident = async () => {
    if (allLocations) { toast.error('Select one location to report an incident.'); return }
    const amt = parseFloat(iAmount)
    if (!amt || amt <= 0) { toast.error('Enter the amount demanded'); return }
    setSaving(true)
    try {
      await businessApi.shield.incident({
        amount: amt,
        demander: iDemander.trim() || undefined,
        location: iLocation.trim() || undefined,
      })
      setShowIncident(false); setIAmount(''); setIDemander(''); setILocation('')
      toast.success('Incident reported to community!')
      load()
    } catch {
      toast.error('Could not report incident')
    } finally { setSaving(false) }
  }

  const initials = profile?.business_name?.split(' ').map(n => n[0]).slice(0, 2).join('') || user?.full_name?.split(' ').map(n => n[0]).slice(0, 2).join('') || 'MY'

  return (
    <div className="pb-6">
      <FeaturePage feature="shield" subtitle={profile?.business_name ? `${profile.business_name} · digital levy receipts` : undefined}>
        <div className="px-4 pt-4 lg:mx-auto lg:max-w-6xl lg:px-8 lg:pt-6 lg:pb-10">
          <WriteLocationNotice />
          <div className="grid grid-cols-2 gap-3">
            <motion.button whileTap={{ scale: 0.97 }} onClick={() => { if (allLocations) { toast.error('Select one location to generate a receipt.'); return } setShowReceipt(true) }} disabled={allLocations}
              className="relative bg-gradient-to-br from-teal-500 to-teal-700 rounded-2xl p-4 text-left overflow-hidden shadow-lg disabled:opacity-40">
              <div className="absolute top-0 right-0 w-20 h-20 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/4" />
              <div className="relative z-10">
                <span className="w-10 h-10 rounded-xl flex items-center justify-center text-white mb-2 bg-white/20">✓</span>
                <p className="text-white text-sm font-semibold">Generate receipt</p>
                <p className="text-teal-100 text-[10px] mt-0.5">Proof of compliance</p>
              </div>
            </motion.button>
            <motion.button whileTap={{ scale: 0.97 }} onClick={() => { if (allLocations) { toast.error('Select one location to report an incident.'); return } setShowIncident(true) }} disabled={allLocations}
              className="relative bg-gradient-to-br from-coral-400 to-coral-800 rounded-2xl p-4 text-left overflow-hidden shadow-lg disabled:opacity-40">
              <div className="absolute top-0 right-0 w-20 h-20 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/4" />
              <div className="relative z-10">
                <span className="w-10 h-10 rounded-xl flex items-center justify-center text-white mb-2 bg-white/20">⚠</span>
                <p className="text-white text-sm font-semibold">Report a levy</p>
                <p className="text-coral-100 text-[10px] mt-0.5">Add to community log</p>
              </div>
            </motion.button>
          </div>

          {/* Recent receipts */}
          <div className="mt-5">
            <p className="text-secondary text-xs font-semibold tracking-wider mb-2">Recent receipts</p>
            {loading ? (
              <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" /></div>
            ) : receipts.length === 0 ? (
              <p className="text-muted text-sm">No receipts yet.</p>
            ) : (
              <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
                {receipts.slice(0, 5).map((r) => (
                  <div key={r.id} className="surface-card rounded-xl p-3 card-soft-sm flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-bold text-teal-400">VERIFIED · PAID</p>
                      <p className="text-muted text-xs mt-0.5">Ref #{r.reference_code}</p>
                      {r.verification_hash && (
                        <button
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(r.verification_hash || '')
                              toast.success('Verification code copied!')
                            } catch { toast.error('Could not copy code') }
                          }}
                          className="text-[10px] text-teal-400/80 mt-0.5 inline-flex items-center gap-1">
                          Code: {r.verification_hash} · copy
                        </button>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-primary text-sm font-semibold">{formatNaira(koboToNaira(r.amount_kobo))}</p>
                      <p className="text-muted text-[10px]">{formatDate(r.paid_at)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Community log */}
          <div className="mt-5">
            <p className="text-secondary text-xs font-semibold tracking-wider mb-2">Nearby reports (7 days)</p>
            {patterns.length > 0 && (
              <div className="space-y-2 mb-3 lg:grid lg:grid-cols-2 lg:gap-2 lg:space-y-0">
                {patterns.map((p, i) => (
                  <div key={i} className="rounded-xl px-3 py-2.5 border border-coral-400/40 bg-coral-400/10">
                    <div className="flex items-center gap-2">
                      <span className="text-coral-400">⚠</span>
                      <p className="text-primary text-xs font-semibold flex-1">{p.label}</p>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-coral-400/20 text-coral-400 font-semibold">{p.count}×</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {incidents.length === 0 && !loading ? (
              <p className="text-muted text-sm">No community reports yet.</p>
            ) : (
              <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
                {incidents.slice(0, 10).map((inc, i) => (
                  <div key={i} className="surface-card rounded-xl p-3 card-soft-sm">
                    <div className="flex items-start gap-3">
                      <span className="text-coral-400">⚠</span>
                      <div className="flex-1">
                        <p className="text-primary text-sm font-medium">
                          {formatNaira(koboToNaira(inc.amount_kobo))} demanded by {inc.demander || 'unidentified group'}
                        </p>
                        {inc.location && <p className="text-muted text-xs mt-0.5">{inc.location}</p>}
                        <p className="text-muted text-[10px] mt-0.5">{timeAgo(inc.incident_at)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </FeaturePage>

      {/* Receipt gen modal */}
      {showReceipt && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50 lg:items-center lg:p-6" onClick={() => setShowReceipt(false)}>
          <motion.div initial={{ y: 100 }} animate={{ y: 0 }} className="bg-surface-card w-full rounded-t-3xl p-6 max-w-sm mx-auto max-h-[88vh] overflow-y-auto lg:rounded-3xl lg:w-full lg:max-w-lg"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div className="w-10 h-1 bg-surface-border rounded-full" />
              <button onClick={() => setShowReceipt(false)} className="w-8 h-8 -mr-2 flex items-center justify-center rounded-full bg-surface-elevated text-secondary text-sm" aria-label="Close">✕</button>
            </div>
            <h3 className="text-lg font-semibold text-primary mb-4">Generate payment receipt</h3>
            <div className="space-y-3 mb-5">
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted">₦</span>
                <KeypadInput value={rAmount} onChange={setRAmount} allowDecimal maxLength={9} keypadTitle="Amount paid"
                  placeholder="Amount paid (optional)"
                  className="w-full bg-surface-elevated rounded-2xl px-9 py-3.5 text-primary placeholder:text-muted focus:outline-none" />
              </div>
              <input value={rDemander} onChange={(e) => setRDemander(e.target.value)} placeholder="Who demanded (optional)"
                className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none" />
              <input value={rLocation} onChange={(e) => setRLocation(e.target.value)} placeholder="Location (optional)"
                className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none" />
            </div>
            <button onClick={genReceipt} disabled={saving} className="w-full bg-teal-400 text-white font-semibold rounded-2xl py-4 disabled:opacity-50">
              Generate verified receipt
            </button>
          </motion.div>
        </div>
      )}

      {/* Incident modal */}
      {showIncident && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50 lg:items-center lg:p-6" onClick={() => setShowIncident(false)}>
          <motion.div initial={{ y: 100 }} animate={{ y: 0 }} className="bg-surface-card w-full rounded-t-3xl p-6 max-w-sm mx-auto max-h-[88vh] overflow-y-auto lg:rounded-3xl lg:w-full lg:max-w-lg"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div className="w-10 h-1 bg-surface-border rounded-full" />
              <button onClick={() => setShowIncident(false)} className="w-8 h-8 -mr-2 flex items-center justify-center rounded-full bg-surface-elevated text-secondary text-sm" aria-label="Close">✕</button>
            </div>
            <h3 className="text-lg font-semibold text-primary mb-4">Report a levy demand</h3>
            <div className="space-y-3 mb-5">
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted">₦</span>
                <KeypadInput value={iAmount} onChange={setIAmount} allowDecimal maxLength={9} keypadTitle="Amount demanded"
                  placeholder="Amount demanded"
                  className="w-full bg-surface-elevated rounded-2xl px-9 py-3.5 text-primary placeholder:text-muted focus:outline-none" />
              </div>
              <input value={iDemander} onChange={(e) => setIDemander(e.target.value)} placeholder="Who demanded"
                className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none" />
              <input value={iLocation} onChange={(e) => setILocation(e.target.value)} placeholder="Location"
                className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none" />
              <p className="text-secondary text-[10px]">Your report is anonymous. It helps other businesses in your area.</p>
            </div>
            <button onClick={reportIncident} disabled={saving} className="w-full bg-coral-400 text-white font-semibold rounded-2xl py-4 disabled:opacity-50">
              Report to community
            </button>
          </motion.div>
        </div>
      )}

      {/* Receipt view */}
      {newReceipt && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50" onClick={() => setNewReceipt(null)}>
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            className="bg-surface-card rounded-2xl p-6 w-[320px] max-w-sm mx-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="text-center mb-4">
              <p className="text-[11px] font-bold text-coral-400 tracking-widest">DAILI · BUSINESS HEALTH</p>
              <p className="text-lg font-bold text-teal-400 mt-1">VERIFIED · PAID</p>
            </div>
            <div className="border-2 border-dashed border-surface-border rounded-xl p-4 mb-4">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-muted">Date</span>
                <span className="font-medium text-primary">{new Date(newReceipt.paid_at).toLocaleString('en-NG')}</span>
              </div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-muted">Ref #</span>
                <span className="font-mono font-bold text-primary">{newReceipt.reference_code}</span>
              </div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-muted">Business</span>
                <span className="font-medium text-primary">{initials} · {user?.full_name?.split(' ')[0]}</span>
              </div>
              {newReceipt.amount_kobo != null && (
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-muted">Amount</span>
                  <span className="font-medium text-primary">{formatNaira(koboToNaira(newReceipt.amount_kobo))}</span>
                </div>
              )}
              {newReceipt.demander && (
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-muted">Demander</span>
                  <span className="font-medium text-primary">{newReceipt.demander}</span>
                </div>
              )}
              {newReceipt.location && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Location</span>
                  <span className="font-medium text-primary">{newReceipt.location}</span>
                </div>
              )}
            </div>
            <p className="text-center text-[10px] text-muted mb-4">This confirms compliance with the payment requirement. Cannot be edited.</p>
            <button onClick={() => setNewReceipt(null)} className="w-full bg-teal-400 text-white font-semibold rounded-xl py-3">
              Done
            </button>
          </motion.div>
        </div>
      )}
    </div>
  )
}
