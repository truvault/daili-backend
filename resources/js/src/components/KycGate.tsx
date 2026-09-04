import React, { useEffect, useState } from 'react'
import { create } from 'zustand'
import { ShieldCheck, X } from 'lucide-react'
import { useAuthStore } from '../store'
import { profileApi, walletApi, type Bank } from '../services/api'
import toast from 'react-hot-toast'
import { BankPicker } from './bank/BankPicker'
import { BankLogo } from './bank/BankLogo'

// Shared UI state so any screen (Home, Profile) can reopen the modal.
interface KycUiState {
  showModal: boolean
  open: () => void
  close: () => void
}

export const useKycStore = create<KycUiState>((set) => ({
  showModal: false,
  open: () => set({ showModal: true }),
  close: () => set({ showModal: false }),
}))

export type KycStatus = 'none' | 'pending' | 'verified' | 'rejected'

export function isKycVerified(status?: string): boolean {
  return status === 'verified'
}

export default function KycGate() {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const { showModal, open, close } = useKycStore()

  const [banks, setBanks] = useState<Bank[]>([])
  const [banksLoading, setBanksLoading] = useState(true)
  const [bankCode, setBankCode] = useState<string | null>(null)
  const [accountNumber, setAccountNumber] = useState('')
  const [bvn, setBvn] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showBanner, setShowBanner] = useState(false)

  const verified = isKycVerified(user?.kyc_status)

  // Auto-open the modal for unverified users on app entry (once per session).
  useEffect(() => {
    if (verified) return
    if (sessionStorage.getItem('daili_kyc_prompted')) return
    sessionStorage.setItem('daili_kyc_prompted', '1')
    const t = setTimeout(open, 600)
    return () => clearTimeout(t)
  }, [verified, open])

  // Load banks for the BVN account match.
  useEffect(() => {
    if (!banksLoading && banks.length === 0) return
    walletApi.banks()
      .then(({ data }) => setBanks(data.banks || []))
      .catch(() => {})
      .finally(() => setBanksLoading(false))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (verified) return null

  const handleSubmit = async () => {
    if (bvn.length !== 11) { toast.error('BVN must be 11 digits'); return }
    if (!bankCode) { toast.error('Select your bank'); return }
    if (accountNumber.length !== 10) { toast.error('Account number must be 10 digits'); return }
    setSubmitting(true)
    try {
      const { data } = await profileApi.updateKYC({ bvn, account_number: accountNumber, bank_code: bankCode })
      setUser(data.user)
      setShowBanner(false)
      close()
      if (data.matched === true) {
        toast.success('KYC verified successfully!')
      } else if (data.matched === false) {
        toast.error('BVN did not match your account. Check the details and try again.')
      } else {
        toast.success('Verification submitted for review.')
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to verify. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDismiss = () => {
    close()
    setShowBanner(true)
  }

  const status: KycStatus = user?.kyc_status ?? 'none'

  return (
    <>
      {/* Banner (shown once modal dismissed) */}
      {showBanner && (
        <div className="mx-4 mt-3">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-amber-400/10 border border-amber-400/30">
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
                {status === 'pending' ? 'Verification in progress. Tap to check status.' : 'Complete KYC to save, transfer and withdraw.'}
              </p>
            </button>
            <button type="button" onClick={() => setShowBanner(false)} className="text-muted hover:text-primary shrink-0">
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* KYC Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50" onClick={handleDismiss}>
          <div
            className="bg-white dark:bg-[#1a1b26] w-full rounded-t-3xl p-6 max-w-sm mx-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-neutral-200 dark:bg-neutral-700 rounded-full mx-auto mb-5" />
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-full bg-purple-400/20 flex items-center justify-center">
                  <ShieldCheck size={22} className="text-purple-400" />
                </span>
                <div>
                  <h3 className="text-neutral-900 dark:text-neutral-100 text-lg font-semibold">Verify your identity</h3>
                  <p className="text-neutral-500 dark:text-neutral-400 text-xs">Required to activate real transactions</p>
                </div>
              </div>
              <button type="button" onClick={handleDismiss} className="text-neutral-400 hover:text-neutral-600 p-1">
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

            <div className="space-y-3 mb-5">
              <div>
                <label className="text-neutral-500 dark:text-neutral-400 text-xs mb-1.5 block">Bank Verification Number (BVN)</label>
                <input
                  value={bvn}
                  onChange={(e) => setBvn(e.target.value.replace(/\D/g, '').slice(0, 11))}
                  placeholder="11-digit BVN"
                  inputMode="numeric"
                  maxLength={11}
                  className="w-full bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-2xl px-4 py-3.5 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:border-purple-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-neutral-500 dark:text-neutral-400 text-xs mb-1.5 block">Bank</label>
                <BankPicker
                  banks={banks}
                  loading={banksLoading}
                  selectedCode={bankCode}
                  onSelect={(b) => { setBankCode(b.code); setAccountNumber('') }}
                />
              </div>
              <div>
                <label className="text-neutral-500 dark:text-neutral-400 text-xs mb-1.5 block">Account number linked to your BVN</label>
                <input
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit account number"
                  inputMode="numeric"
                  maxLength={10}
                  className="w-full bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-2xl px-4 py-3.5 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:border-purple-400 focus:outline-none"
                />
              </div>
              {bankCode && accountNumber.length === 10 && (
                <p className="text-neutral-400 dark:text-neutral-500 text-[11px] flex items-center gap-1.5">
                  <BankLogo code={bankCode} size={16} /> We&apos;ll match your BVN against this account to verify you.
                </p>
              )}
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
