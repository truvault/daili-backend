import React, { useEffect, useState } from 'react'
import { create } from 'zustand'
import { ShieldCheck, X } from 'lucide-react'
import { useAuthStore } from '../store'
import { profileApi } from '../services/api'
import toast from 'react-hot-toast'
import KeypadInput from './ui/KeypadInput'
import SelectField from './ui/SelectField'

// Shared UI state so any screen (Home, Profile) can reopen the modal.
interface KycUiState {
  showModal: boolean
  showBanner: boolean
  open: () => void
  close: () => void
  dismissBanner: () => void
}

export const useKycStore = create<KycUiState>((set) => ({
  showModal: false,
  showBanner: false,
  open: () => set({ showModal: true }),
  close: () => set({ showModal: false }),
  dismissBanner: () => set({ showBanner: false }),
}))

export type KycStatus = 'none' | 'pending' | 'verified' | 'rejected'

export const KYC_BYPASS = import.meta.env.VITE_BYPASS_KYC === 'true'

export function isKycVerified(status?: string): boolean {
  return KYC_BYPASS || status === 'verified'
}

export default function KycGate() {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const { showModal, open, close, showBanner, dismissBanner } = useKycStore()

  const [form, setForm] = useState({
    bvn: '',
    date_of_birth: '',
    gender: '',
    address_line_1: '',
    address_line_2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'NG',
  })
  const [submitting, setSubmitting] = useState(false)

  const verified = isKycVerified(user?.kyc_status)
  const isSupportAgent = !!user?.is_support_agent

  // Auto-open the modal for unverified users on app entry (once per session).
  useEffect(() => {
    if (verified || isSupportAgent) return
    if (sessionStorage.getItem('daili_kyc_prompted')) return
    sessionStorage.setItem('daili_kyc_prompted', '1')
    const t = setTimeout(open, 600)
    return () => clearTimeout(t)
  }, [verified, open])

  useEffect(() => {
    const u = user as any
    if (!u) return
    setForm((prev) => ({
      bvn: u.bvn || prev.bvn,
      date_of_birth: u.date_of_birth || prev.date_of_birth,
      gender: u.gender || prev.gender,
      address_line_1: u.address_line_1 || prev.address_line_1,
      address_line_2: u.address_line_2 || prev.address_line_2,
      city: u.city || prev.city,
      state: u.state || prev.state,
      postal_code: u.postal_code || prev.postal_code,
      country: u.country || prev.country,
    }))
  }, [user])

  if (verified || isSupportAgent) return null

  const update = (key: keyof typeof form, value: string) => setForm((prev) => ({ ...prev, [key]: value }))

  const handleSubmit = async () => {
    if (form.bvn.length !== 11) { toast.error('BVN must be 11 digits'); return }
    if (!form.date_of_birth) { toast.error('Enter your date of birth'); return }
    if (!form.gender) { toast.error('Select your gender'); return }
    if (!form.address_line_1 || !form.city || !form.state) { toast.error('Enter your full address'); return }
    setSubmitting(true)
    try {
      const { data } = await profileApi.submitKYC({
        bvn: form.bvn,
        date_of_birth: form.date_of_birth,
        gender: form.gender,
        address_line_1: form.address_line_1,
        address_line_2: form.address_line_2 || undefined,
        city: form.city,
        state: form.state,
        postal_code: form.postal_code || undefined,
        country: form.country || 'NG',
      })
      setUser(data.user)
      dismissBanner()
      close()
      toast.success(data.message || 'Verification submitted for review.')
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to verify. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDismiss = () => {
    close()
    useKycStore.setState({ showBanner: true })
  }

  const status: KycStatus = user?.kyc_status ?? 'none'

  return (
    <>
      {/* KYC Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50 lg:items-center lg:p-6" onClick={handleDismiss}>
          <div
            className="bg-surface-card w-full rounded-t-3xl p-6 max-w-sm mx-auto lg:max-w-md lg:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-surface-border rounded-full mx-auto mb-5" />
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-full bg-purple-400/20 flex items-center justify-center">
                  <ShieldCheck size={22} className="text-purple-400" />
                </span>
                <div>
                  <h3 className="text-primary text-lg font-semibold">Verify your identity</h3>
                  <p className="text-secondary text-xs">Required to activate real transactions</p>
                </div>
              </div>
              <button type="button" onClick={handleDismiss} className="text-muted hover:text-secondary p-1">
                <X size={20} />
              </button>
            </div>

            {status === 'rejected' && (
              <div className="mb-4 p-3 bg-red-50 dark:bg-red-500/10 rounded-xl border border-red-200 dark:border-red-500/30">
                <p className="text-red-600 dark:text-red-400 text-xs">
                  Your previous verification attempt did not match. Please re-enter correct details.
                </p>
              </div>
            )}

            <div className="space-y-3 mb-5 max-h-[55vh] overflow-y-auto pr-1">
              <div>
                <label className="text-secondary text-xs mb-1.5 block">Bank Verification Number (BVN)</label>
                <KeypadInput
                  value={form.bvn}
                  onChange={(next) => update('bvn', next)}
                  keypadTitle="Bank Verification Number"
                  placeholder="11-digit BVN"
                  maxLength={11}
                  className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-secondary text-xs mb-1.5 block">Date of birth</label>
                  <input
                    type="date"
                    value={form.date_of_birth}
                    onChange={(e) => update('date_of_birth', e.target.value)}
                    className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-secondary text-xs mb-1.5 block">Gender</label>
                  <SelectField
                    value={form.gender}
                    onChange={(next) => update('gender', next)}
                    title="Select"
                    options={[
                      { value: 'female', label: 'Female' },
                      { value: 'male', label: 'Male' },
                      { value: 'other', label: 'Other' },
                    ]}
                    className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-secondary text-xs mb-1.5 block">Street address</label>
                <input
                  value={form.address_line_1}
                  onChange={(e) => update('address_line_1', e.target.value)}
                  placeholder="House number and street"
                  className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none"
                />
              </div>
              <div>
                <label className="text-secondary text-xs mb-1.5 block">Apartment, suite (optional)</label>
                <input
                  value={form.address_line_2}
                  onChange={(e) => update('address_line_2', e.target.value)}
                  placeholder="Apartment, suite, unit"
                  className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-secondary text-xs mb-1.5 block">City</label>
                  <input
                    value={form.city}
                    onChange={(e) => update('city', e.target.value)}
                    placeholder="City"
                    className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-secondary text-xs mb-1.5 block">State</label>
                  <input
                    value={form.state}
                    onChange={(e) => update('state', e.target.value)}
                    placeholder="State"
                    className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-secondary text-xs mb-1.5 block">Postal code</label>
                  <KeypadInput
                    value={form.postal_code}
                    onChange={(next) => update('postal_code', next)}
                    keypadTitle="Postal code"
                    placeholder="Optional"
                    maxLength={10}
                    className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-secondary text-xs mb-1.5 block">Country</label>
                  <SelectField
                    value={form.country}
                    onChange={(next) => update('country', next)}
                    title="Country"
                    options={[{ value: 'NG', label: 'Nigeria' }]}
                    className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full bg-purple-400 disabled:opacity-50 text-white font-semibold rounded-2xl py-4"
            >
              {submitting ? 'Verifying…' : 'Verify now'}
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              className="w-full mt-2 py-2 text-center text-muted text-sm"
            >
              I&apos;ll do this later
            </button>
          </div>
        </div>
      )}
    </>
  )
}

export function KycBanner() {
  const user = useAuthStore((s) => s.user)
  const { showBanner, open, dismissBanner } = useKycStore()
  const status: KycStatus = user?.kyc_status ?? 'none'

  if (KYC_BYPASS || !showBanner) return null

  return (
    <div className="mt-4">
      <div className="flex items-center gap-3 p-3 rounded-2xl bg-amber-400/10 border border-amber-400/30 backdrop-blur-xl">
        <span className="w-9 h-9 rounded-full bg-amber-400/20 flex items-center justify-center shrink-0">
          <ShieldCheck size={18} className="text-amber-400" />
        </span>
        <button
          type="button"
          onClick={open}
          className="flex-1 text-left"
        >
          <p className="text-amber-400 text-sm font-medium">Verify your identity to unlock transactions</p>
          <p className="text-muted text-xs mt-0.5">
            {status === 'pending' ? 'Verification in progress. Complete any missing details.' : 'Complete KYC to save, transfer and withdraw.'}
          </p>
        </button>
        <button type="button" onClick={dismissBanner} className="text-muted hover:text-primary shrink-0">
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
