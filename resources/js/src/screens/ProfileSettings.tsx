import React, { useCallback, useState, useEffect } from 'react'
import { useAuthStore, useBusinessStore, useUIStore } from '../store'
import { profileApi, walletApi, businessApi, authApi, type Bank, type ResolvedAccount, type BankAccountItem } from '../services/api'
import toast from 'react-hot-toast'
import { getTranslation, type Language, type TranslationKey } from '../i18n/translations'
import { useThemeStore } from '../context/ThemeContext'
import { BankPicker } from '../components/bank/BankPicker'
import { BankLogo } from '../components/bank/BankLogo'
import KeypadInput from '../components/ui/KeypadInput'
import SelectField from '../components/ui/SelectField'

type SettingTab = 'main' | 'edit' | 'kyc' | 'bank' | 'language' | 'pin' | 'security' | 'notifications' | 'business' | 'theme'

export default function ProfileSettingsScreen() {
  const { user, logout, setUser, setPreferredLanguage } = useAuthStore()
  const { activeFeature, goHome, openFeature } = useUIStore()
  const theme = useThemeStore((s) => s.theme)
  const [activeTab, setActiveTab] = useState<SettingTab>('main')
  const [avatarUploading, setAvatarUploading] = useState(false)
  const isFeature = activeFeature === 'profile'

  const lang = (user?.preferred_language || 'english') as Language
  const t = (key: TranslationKey) => getTranslation(lang, key)

  const handleBack = () => {
    if (activeTab !== 'main') {
      setActiveTab('main')
    }
  }

  const initials = user?.full_name.split(' ').map(n => n[0]).slice(0, 2).join('') ?? 'DA'

  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const updateAvatar = async (file: File) => {
    if (!file.type.startsWith('image/')) { toast.error('Please choose an image file'); return }
    if (file.size > 2 * 1024 * 1024) { toast.error('Image must be under 2MB'); return }
    setAvatarUploading(true)
    try {
      const { data } = await profileApi.uploadAvatar(file)
      setUser(data.user)
      toast.success('Profile photo updated')
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not upload photo')
    } finally {
      setAvatarUploading(false)
    }
  }

  return (
    <div className="pb-4 lg:mx-auto lg:max-w-5xl lg:px-8 lg:pt-6 lg:pb-10">
      {/* Header */}
      {activeTab === 'main' ? (
        <>
          {isFeature && (
            <div className="px-4 pt-3 lg:hidden">
              <button
                onClick={goHome}
                aria-label="Back"
                className="flex h-9 w-9 items-center justify-center rounded-xl surface-card card-soft-sm text-primary"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </button>
            </div>
          )}
          <div className="px-4 pt-6 pb-5 text-center lg:mx-auto lg:mt-2 lg:max-w-2xl lg:rounded-3xl lg:border lg:border-surface-border lg:bg-surface-card lg:px-8 lg:py-8">
            <button
              onClick={() => { fileInputRef.current?.click() }}
              className="relative w-20 h-20 bg-purple-400 rounded-full flex items-center justify-center text-white text-2xl font-bold mx-auto mb-3 overflow-hidden ring-4 ring-purple-400/20"
              aria-label="Change profile photo"
            >
              {user?.avatar_url ? (
                <img src={user.avatar_url} alt={user?.full_name || 'Profile'} className="w-full h-full object-cover" />
              ) : (
                initials
              )}
              <span className="absolute -bottom-1 -right-1 w-6 h-6 bg-teal-400 rounded-full flex items-center justify-center text-white text-xs">✓</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) updateAvatar(f); e.target.value = '' }}
            />
            <p className="text-secondary text-xs mb-3 -mt-1">{avatarUploading ? 'Uploading…' : 'Tap photo to change'}</p>
            <h2 className="text-primary text-xl font-semibold">{user?.full_name}</h2>
            <p className="text-secondary text-sm">{user?.phone}</p>
            <div className="flex gap-2 justify-center mt-3">
              <button 
                onClick={() => setActiveTab('edit')}
                className="bg-purple-50/10 text-purple-200 text-xs px-3 py-1 rounded-full border border-purple-400/20 hover:bg-purple-400/20 transition-colors"
              >
                {t('edit_profile')}
              </button>
              <button 
                onClick={() => setActiveTab('kyc')}
                className={`text-xs px-3 py-1 rounded-full ${
                  user?.kyc_status === 'verified'
                    ? 'bg-teal-400/10 text-teal-400 border border-teal-400/20'
                    : 'bg-amber-400/10 text-amber-400 border border-amber-400/20 hover:bg-amber-400/20'
                }`}
              >
                {t('kyc_status')} {user?.kyc_status ?? 'pending'}
              </button>
            </div>
          </div>

          <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
          {/* Menu Items */}
          <div className="mt-6 space-y-0 lg:mt-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-surface-border lg:bg-surface-card">
            {[
              { id: 'business' as const, label: t('mode_business'), value: '🏪', icon: '🏪' },
              { id: 'bank' as const, label: t('linked_bank'), value: '🏦', icon: '🏦' },
              { id: 'language' as const, label: t('language'), value: getLangLabel(user?.preferred_language), icon: '🌐' },
              { id: 'theme' as const, label: t('theme'), value: theme === 'dark' ? t('theme_dark') : t('theme_light'), icon: theme === 'dark' ? '🌙' : '☀️' },
              { id: 'pin' as const, label: t('change_pin'), value: '', icon: '🔐' },
              { id: 'security' as const, label: t('two_factor_security'), value: '', icon: '🛡️' },
              { id: 'notifications' as const, label: t('notifications'), value: '', icon: '🔔' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className="w-full flex items-center justify-between px-4 py-4 border-b border-surface-elevated hover:bg-surface-elevated/30 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="text-lg">{item.icon}</span>
                  <span className="text-primary text-sm font-medium">{item.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  {(item.id === 'language' || item.id === 'theme') && <span className="text-secondary text-xs">{item.value}</span>}
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-secondary">
                    <path d="M6 12l4-4-4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              </button>
            ))}
          </div>

          <div className="mt-6 lg:mt-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-surface-border lg:bg-surface-card">
            <p className="px-4 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Business setup</p>
            <button
              onClick={() => openFeature('locations')}
              className="w-full flex items-center justify-between px-4 py-4 border-b border-surface-elevated hover:bg-surface-elevated/30 transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-300">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 10c0 6-9 11-9 11S3 16 3 10a9 9 0 1 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                </span>
                <span className="text-primary text-sm font-medium">Locations</span>
              </div>
              <span className="text-secondary text-xs">Branches</span>
            </button>
            <button
              onClick={() => openFeature('team')}
              className="w-full flex items-center justify-between px-4 py-4 border-b border-surface-elevated hover:bg-surface-elevated/30 transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-500/10 text-purple-500">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                </span>
                <span className="text-primary text-sm font-medium">Team & access</span>
              </div>
              <span className="text-secondary text-xs">Staff</span>
            </button>
          </div>

          <div className="mt-6 lg:mt-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-surface-border lg:bg-surface-card">
            <p className="px-4 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Help & support</p>
            <button
              onClick={() => openFeature('support')}
              className="w-full flex items-center justify-between px-4 py-4 border-b border-surface-elevated hover:bg-surface-elevated/30 transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-300">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 12a8 8 0 0 1 16 0v4a3 3 0 0 1-3 3h-2" />
                    <path d="M4 12v3a2 2 0 0 0 2 2h1v-6H6a2 2 0 0 0-2 2zM20 12v3a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2z" />
                  </svg>
                </span>
                <span className="text-primary text-sm font-medium">Support & FAQ</span>
              </div>
              <span className="text-secondary text-xs">Get help</span>
            </button>
            {user?.is_support_agent && (
              <button
                onClick={() => openFeature('support-inbox')}
                className="w-full flex items-center justify-between px-4 py-4 border-b border-surface-elevated hover:bg-surface-elevated/30 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-500/10 text-purple-500">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 4h16v12H7l-3 3V4z" />
                      <path d="M8 8h8M8 12h5" />
                    </svg>
                  </span>
                  <span className="text-primary text-sm font-medium">Agent inbox</span>
                </div>
                <span className="text-secondary text-xs">Tickets</span>
              </button>
            )}
          </div>
          </div>

          {/* Logout Button */}
          <button
            onClick={() => {
              logout()
              toast.success(t('logout') + '.')
            }}
            className="mx-4 mt-6 w-[calc(100%-2rem)] text-coral-400 text-sm font-medium py-3 border border-coral-400/30 rounded-2xl hover:bg-coral-400/5 transition-colors lg:mx-auto lg:mt-8 lg:w-full lg:max-w-md"
          >
            {t('logout')}
          </button>
        </>
      ) : (
        <>
          <div className="flex items-center px-4 pt-4 pb-4 lg:px-0 lg:pt-0">
            <button
              onClick={handleBack}
              className="mr-3 p-2 hover:bg-surface-elevated rounded-lg transition-colors"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M12 16L6 10l6-6" stroke="#888" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <h2 className="text-primary text-lg font-semibold lg:text-xl">
              {activeTab === 'bank' && t('linked_bank')}
              {activeTab === 'language' && t('language')}
              {activeTab === 'pin' && t('change_pin')}
              {activeTab === 'security' && t('two_factor_security')}
              {activeTab === 'notifications' && t('notifications_on')}
              {activeTab === 'edit' && t('edit_profile')}
              {activeTab === 'kyc' && t('kyc_verification')}
              {activeTab === 'business' && t('mode_business')}
              {activeTab === 'theme' && t('theme')}
            </h2>
          </div>

          <div className="lg:mx-auto lg:max-w-2xl">
          {activeTab === 'bank' && <LinkedBankAccountScreen />}
          {activeTab === 'language' && <LanguageSettingsScreen />}
          {activeTab === 'pin' && <ChangePINScreen />}
          {activeTab === 'security' && <TwoFactorScreen />}
          {activeTab === 'notifications' && <NotificationsScreen />}
          {activeTab === 'edit' && <EditProfileScreen />}
          {activeTab === 'kyc' && <KYCScreen />}
          {activeTab === 'business' && <BusinessFieldsScreen />}
          {activeTab === 'theme' && <ThemeSettingsScreen />}
          </div>
        </>
      )}
    </div>
  )
}

function getLangLabel(lang?: string): string {
  const labels: Record<string, string> = {
    english: 'English',
    igbo: 'Igbo',
    yoruba: 'Yoruba',
    hausa: 'Hausa',
    pidgin: 'Pidgin',
  }
  return labels[lang || 'english'] || 'English'
}

function BusinessFieldsScreen() {
  const { user } = useAuthStore()
  const { profile, setProfile } = useBusinessStore()
  const [name, setName] = useState('')
  const [bizType, setBizType] = useState('')
  const [location, setLocation] = useState('')
  const [saving, setSaving] = useState(false)

  const lang = (user?.preferred_language || 'english') as Language
  const t = (key: TranslationKey) => getTranslation(lang, key)

  useEffect(() => {
    setName(profile?.business_name || '')
    setBizType(profile?.business_type || '')
    setLocation(profile?.location || '')
  }, [profile])

  useEffect(() => {
    if (!profile) {
      businessApi.getProfile().then(({ data }) => setProfile(data.profile))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const save = async () => {
    if (!name.trim()) { toast.error('Enter business name'); return }
    setSaving(true)
    try {
      const { data } = await businessApi.saveProfile({
        business_name: name.trim(),
        business_type: bizType || undefined,
        location: location || undefined,
      })
      setProfile(data.profile)
      toast.success('Business profile saved!')
    } catch {
      toast.error('Could not save')
    } finally { setSaving(false) }
  }

  return (
    <div className="px-4 py-4">
      <p className="text-secondary text-sm mb-4">{t('biz_desc')}</p>

      <div className="space-y-4 mb-6">
        <div>
          <label className="text-secondary text-xs mb-2 block">{t('biz_name_label')}</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('biz_name_placeholder')}
            className="w-full bg-surface-elevated border border-surface-border rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:border-purple-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="text-secondary text-xs mb-2 block">{t('biz_type_label')}</label>
          <SelectField
            value={bizType}
            onChange={setBizType}
            title={t('biz_type_placeholder')}
            options={['Store', 'Market Trader', 'Kiosk', 'Restaurant', 'Agriculture', 'Services', 'Other'].map((x) => ({ value: x.toLowerCase(), label: x }))}
            className="w-full bg-surface-elevated border border-surface-border rounded-2xl px-4 py-3.5 text-primary focus:border-purple-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="text-secondary text-xs mb-2 block">{t('biz_location_label')}</label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={t('biz_location_placeholder')}
            className="w-full bg-surface-elevated border border-surface-border rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:border-purple-400 focus:outline-none"
          />
        </div>
      </div>

      <button
        onClick={save}
        disabled={saving}
        className="w-full bg-purple-400 disabled:opacity-50 text-white font-semibold rounded-2xl py-4"
      >
        {saving ? t('saving') : t('save_business_profile')}
      </button>
    </div>
  )
}

function ThemeSettingsScreen() {
  const { user } = useAuthStore()
  const theme = useThemeStore((s) => s.theme)
  const toggle = useThemeStore((s) => s.toggle)

  const lang = (user?.preferred_language || 'english') as Language
  const t = (key: TranslationKey) => getTranslation(lang, key)

  return (
    <div className="px-4 py-2 space-y-4">
      <button
        onClick={toggle}
        className="w-full surface-elevated flex items-center justify-between rounded-2xl py-4 px-4 card-soft-sm"
      >
        <div className="flex items-center gap-3">
          <span className="text-lg">{theme === 'dark' ? '🌙' : '☀️'}</span>
          <span className="text-primary text-sm font-medium">
            {theme === 'dark' ? t('switch_to_light') : t('switch_to_dark')}
          </span>
        </div>
        <span className="text-secondary text-xs">
          {theme === 'dark' ? t('theme_dark') : t('theme_light')}
        </span>
      </button>
    </div>
  )
}

function EditProfileScreen() {
  const { user, setUser } = useAuthStore()
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)

  // Update form when user data loads
  useEffect(() => {
    if (user) {
      setFullName(user.full_name || '')
      setPhone(user.phone || '')
      setEmail((user as any).email || '')
    }
  }, [user])

  const lang = (user?.preferred_language || 'english') as Language
  const t = (key: TranslationKey) => getTranslation(lang, key)

  const handleSave = async () => {
    if (!fullName.trim()) {
      toast.error('Full name is required')
      return
    }
    setLoading(true)
    try {
      const { data } = await profileApi.update({ full_name: fullName, email: email || undefined })
      setUser(data.user)
      toast.success('Profile updated!')
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update profile')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="px-4 py-4">
      <p className="text-secondary text-sm mb-4">{t('edit_desc')}</p>
      
      <div className="space-y-4 mb-6">
        <div>
          <label className="text-secondary text-xs mb-2 block">{t('full_name')}</label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={t('full_name_placeholder')}
            className="w-full bg-surface-elevated border border-surface-border rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:border-purple-400 focus:outline-none"
          />
        </div>
        
        <div>
          <label className="text-secondary text-xs mb-2 block">{t('phone_number')}</label>
          <input
            type="tel"
            value={phone}
            disabled
            placeholder="Phone number"
            className="w-full bg-surface-elevated border border-surface-border rounded-2xl px-4 py-3.5 text-secondary cursor-not-allowed"
          />
          <p className="text-secondary text-xs mt-1">{t('phone_cannot_change')}</p>
        </div>
        
        <div>
          <label className="text-secondary text-xs mb-2 block">{t('email_optional')}</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t('email_placeholder')}
            className="w-full bg-surface-elevated border border-surface-border rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:border-purple-400 focus:outline-none"
          />
        </div>
      </div>
      
      <button
        onClick={handleSave}
        disabled={loading}
        className="w-full bg-purple-400 disabled:opacity-50 text-white font-semibold rounded-2xl py-4"
      >
        {loading ? t('saving') : t('save_settings')}
      </button>
    </div>
  )
}

function KYCScreen() {
  const { user, setUser } = useAuthStore()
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
  const [loading, setLoading] = useState(false)
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    if (user) {
      const u = user as any
      setForm({
        bvn: u.bvn || '',
        date_of_birth: u.date_of_birth || '',
        gender: u.gender || '',
        address_line_1: u.address_line_1 || '',
        address_line_2: u.address_line_2 || '',
        city: u.city || '',
        state: u.state || '',
        postal_code: u.postal_code || '',
        country: u.country || 'NG',
      })
    }
  }, [user])

  const lang = (user?.preferred_language || 'english') as Language
  const t = (key: TranslationKey) => getTranslation(lang, key)

  const kycStatus = user?.kyc_status || 'none'
  const isVerified = kycStatus === 'verified'
  const isPending = kycStatus === 'pending'

  const update = (key: keyof typeof form, value: string) => setForm((prev) => ({ ...prev, [key]: value }))

  const handleSubmitKYC = async () => {
    if (form.bvn.length !== 11) {
      toast.error('BVN must be 11 digits')
      return
    }
    if (!form.date_of_birth) {
      toast.error('Enter your date of birth')
      return
    }
    if (!form.gender) {
      toast.error('Select your gender')
      return
    }
    if (!form.address_line_1 || !form.city || !form.state) {
      toast.error('Enter your full address')
      return
    }
    setLoading(true)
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
      toast.success(data.message || 'Verification submitted!')
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to submit KYC')
    } finally {
      setLoading(false)
    }
  }

  const handleSyncKYC = async () => {
    setSyncing(true)
    try {
      const { data } = await profileApi.syncKYC()
      setUser(data.user)
      toast.success(data.kyc_status === 'verified' ? 'Identity verified!' : 'Verification still in progress.')
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Could not check verification status')
    } finally {
      setSyncing(false)
    }
  }

  const inputClass = 'w-full bg-surface-bg border border-surface-border rounded-xl px-4 py-3 text-primary placeholder:text-muted focus:border-purple-400 focus:outline-none'

  return (
    <div className="px-4 py-4">
      {isVerified ? (
        <div className="text-center py-8">
          <div className="w-16 h-16 bg-teal-400 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" className="text-white">
              <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h3 className="text-primary text-lg font-semibold mb-2">{t('kyc_verified')}</h3>
          <p className="text-secondary text-sm">{t('identity_verified')}</p>
        </div>
      ) : isPending ? (
        <div className="text-center py-8">
          <div className="w-16 h-16 bg-amber-400/20 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" className="text-amber-400">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
              <path d="M12 6v6l4 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
          <h3 className="text-amber-400 text-lg font-semibold mb-2">{t('kyc_pending')}</h3>
          <p className="text-secondary text-sm mb-5">{t('verification_in_progress')}</p>
          <button onClick={handleSyncKYC} disabled={syncing} className="bg-purple-400 disabled:opacity-50 text-white text-sm font-semibold rounded-xl px-6 py-3">
            {syncing ? t('saving') : 'Check status'}
          </button>
        </div>
      ) : (
        <>
          <p className="text-secondary text-sm mb-4">{t('kyc_desc')}</p>

          {kycStatus === 'rejected' && (
            <div className="bg-coral-400/10 border border-coral-400/30 rounded-2xl p-4 mb-4">
              <p className="text-coral-400 text-xs">
                {(user as any)?.kyc_rejection_reason || 'Your previous verification did not pass. Please check your details and try again.'}
              </p>
            </div>
          )}

          <div className="bg-surface-elevated rounded-2xl p-4 mb-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-purple-400/20 rounded-xl flex items-center justify-center">
                <span className="text-purple-400 text-lg">🔐</span>
              </div>
              <div>
                <p className="text-primary text-sm font-medium">{t('bvn_label')}</p>
                <p className="text-secondary text-xs">{t('bvn_required')}</p>
              </div>
            </div>
            <KeypadInput
              value={form.bvn}
              onChange={(next) => update('bvn', next)}
              keypadTitle={t('bvn_label')}
              placeholder={t('bvn_placeholder')}
              maxLength={11}
              className={inputClass}
            />
          </div>

          <div className="bg-surface-elevated rounded-2xl p-4 mb-4">
            <p className="text-primary text-sm font-medium mb-3">Personal details</p>
            <div className="space-y-3">
              <div>
                <label className="text-secondary text-xs mb-1.5 block">Date of birth</label>
                <input type="date" value={form.date_of_birth} onChange={(e) => update('date_of_birth', e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="text-secondary text-xs mb-1.5 block">Gender</label>
                <SelectField
                  value={form.gender}
                  onChange={(next) => update('gender', next)}
                  title="Select gender"
                  options={[
                    { value: 'female', label: 'Female' },
                    { value: 'male', label: 'Male' },
                    { value: 'other', label: 'Other' },
                  ]}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          <div className="bg-surface-elevated rounded-2xl p-4 mb-4">
            <p className="text-primary text-sm font-medium mb-3">Residential address</p>
            <div className="space-y-3">
              <input value={form.address_line_1} onChange={(e) => update('address_line_1', e.target.value)} placeholder="Street address" className={inputClass} />
              <input value={form.address_line_2} onChange={(e) => update('address_line_2', e.target.value)} placeholder="Apartment, suite (optional)" className={inputClass} />
              <div className="grid grid-cols-2 gap-3">
                <input value={form.city} onChange={(e) => update('city', e.target.value)} placeholder="City" className={inputClass} />
                <input value={form.state} onChange={(e) => update('state', e.target.value)} placeholder="State" className={inputClass} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <KeypadInput value={form.postal_code} onChange={(next) => update('postal_code', next)} keypadTitle="Postal code" placeholder="Postal code" maxLength={10} className={inputClass} />
                <SelectField
                  value={form.country}
                  onChange={(next) => update('country', next)}
                  title="Country"
                  options={[{ value: 'NG', label: 'Nigeria' }]}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          <div className="bg-surface-elevated rounded-2xl p-4 mb-4">
            <h4 className="text-primary text-sm font-medium mb-2">{t('why_verify')}</h4>
            <ul className="text-secondary text-xs space-y-2">
              <li className="flex items-center gap-2">
                <span className="text-teal-400">✓</span> {t('verify_withdrawal_limits')}
              </li>
              <li className="flex items-center gap-2">
                <span className="text-teal-400">✓</span> {t('verify_goals')}
              </li>
              <li className="flex items-center gap-2">
                <span className="text-teal-400">✓</span> {t('verify_virtual_account')}
              </li>
              <li className="flex items-center gap-2">
                <span className="text-teal-400">✓</span> {t('verify_priority_support')}
              </li>
            </ul>
          </div>

          <button
            onClick={handleSubmitKYC}
            disabled={loading}
            className="w-full bg-purple-400 disabled:opacity-50 text-white font-semibold rounded-2xl py-4"
          >
            {loading ? t('saving') : t('submit_verification')}
          </button>
        </>
      )}
    </div>
  )
}

function LinkedBankAccountScreen() {
  const { user } = useAuthStore()
  const [accounts, setAccounts] = useState<BankAccountItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [banks, setBanks] = useState<Bank[]>([])
  const [banksLoading, setBanksLoading] = useState(true)
  const [selectedBankCode, setSelectedBankCode] = useState<string | null>(null)
  const [newAccount, setNewAccount] = useState('')
  const [verified, setVerified] = useState<ResolvedAccount | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [verifyError, setVerifyError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const lang = (user?.preferred_language || 'english') as Language
  const t = (key: TranslationKey) => getTranslation(lang, key)

  useEffect(() => {
    loadAccounts()
    walletApi.banks().then(({ data }) => setBanks(data.banks || [])).catch(() => toast.error('Could not load banks')).finally(() => setBanksLoading(false))
  }, [])

  const loadAccounts = async () => {
    try {
      const { data } = await profileApi.bankAccounts.list()
      setAccounts(data.accounts)
    } catch (error) {
      toast.error('Failed to load bank accounts')
    } finally {
      setLoading(false)
    }
  }

  const verifyAccount = useCallback(async () => {
    if (newAccount.length !== 10 || !selectedBankCode) return
    setVerifying(true)
    setVerifyError(null)
    setVerified(null)
    try {
      const { data } = await walletApi.resolve(newAccount, selectedBankCode)
      setVerified(data)
    } catch (err: any) {
      setVerified(null)
      setVerifyError(err.response?.data?.message || 'Account could not be verified. Check the number and bank.')
    } finally {
      setVerifying(false)
    }
  }, [newAccount, selectedBankCode])

  useEffect(() => {
    if (newAccount.length === 10 && selectedBankCode) {
      verifyAccount()
    } else {
      setVerified(null)
      setVerifyError(null)
    }
  }, [newAccount, selectedBankCode, verifyAccount])

  const handleAddAccount = async () => {
    if (!selectedBankCode) { toast.error('Select a bank'); return }
    if (!/^\d{10}$/.test(newAccount)) { toast.error('Account number must be 10 digits'); return }
    if (!verified) { toast.error('Account could not be verified. Check the number and bank.'); return }
    setSaving(true)
    try {
      const selectedBank = banks.find((b) => b.code === selectedBankCode)
      const { data } = await profileApi.bankAccounts.add(
        verified.bank_name || selectedBank?.name || selectedBankCode,
        verified.account_number,
        verified.account_name,
        verified.bank_code
      )
      setAccounts([...accounts, data.account])
      toast.success('Account added successfully!')
      setShowAdd(false)
      setSelectedBankCode(null)
      setNewAccount('')
      setVerified(null)
      setVerifyError(null)
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to add account')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteAccount = async (id: string) => {
    if (!confirm('Delete this account?')) return
    try {
      await profileApi.bankAccounts.delete(id)
      setAccounts(accounts.filter((a) => a.id !== id))
      toast.success('Account deleted')
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to delete account')
    }
  }

  const handleSetDefault = async (id: string) => {
    try {
      await profileApi.bankAccounts.setDefault(id)
      setAccounts(accounts.map((a) => ({ ...a, is_default: a.id === id })))
      toast.success('Default account updated')
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to update')
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="pb-4">
      <div className="px-4 pt-4 pb-2">
        <h2 className="text-primary text-lg font-semibold">{t('bank_accounts_title')}</h2>
      </div>
      <div className="px-4 space-y-3 mt-2">
        {accounts.map((account) => (
          <div key={account.id} className="bg-surface-elevated rounded-2xl p-4 card-soft-sm">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <BankLogo code={account.bank_code} name={account.bank_name} size={38} />
                <div className="min-w-0">
                  <p className="text-primary font-semibold">{account.bank_name}</p>
                  <p className="text-secondary text-sm mt-1">•••{account.account_number.slice(-4)}</p>
                  <p className="text-secondary text-xs mt-0.5 truncate">{account.account_name}</p>
                </div>
              </div>
              <div className="flex flex-col gap-2 flex-shrink-0">
                {!account.is_default && (
                  <button
                    onClick={() => handleSetDefault(account.id)}
                    className="text-muted hover:text-purple-400 text-xs"
                  >
                    {t('set_default')}
                  </button>
                )}
                {account.is_default && (
                  <span className="bg-teal-400/20 text-teal-400 text-xs px-2.5 py-1 rounded-full border border-teal-400/30">
                    {t('default_label')}
                  </span>
                )}
                <button
                  onClick={() => handleDeleteAccount(account.id)}
                  className="text-red-400 hover:text-red-300 text-xs"
                >
                  {t('delete_account')}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={() => setShowAdd(true)}
        className="mx-4 mt-4 w-[calc(100%-2rem)] bg-purple-400/20 text-purple-400 text-sm font-medium py-3 border border-purple-400/30 rounded-2xl hover:bg-purple-400/10 transition-colors"
      >
        + {t('add_account')}
      </button>

      {showAdd && (
        <div className="fixed inset-0 bg-black/70 flex items-end z-50 lg:items-center lg:p-6" onClick={() => setShowAdd(false)}>
          <div
            className="bg-surface-card w-full rounded-t-3xl p-6 max-w-sm mx-auto max-h-[88vh] overflow-y-auto lg:max-w-md lg:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <div className="w-10 h-1 bg-surface-border rounded-full" />
              <button onClick={() => setShowAdd(false)} className="w-8 h-8 -mr-2 flex items-center justify-center rounded-full bg-surface-elevated text-secondary text-sm" aria-label="Close">✕</button>
            </div>
            <h3 className="text-primary text-lg font-semibold mb-4">{t('add_bank_account')}</h3>
            <div className="space-y-3 mb-5">
              <div>
                <label className="text-secondary text-xs mb-1.5 block">{t('bank')}</label>
                <BankPicker
                  banks={banks}
                  loading={banksLoading}
                  selectedCode={selectedBankCode}
                  onSelect={(b) => { setSelectedBankCode(b.code); setVerified(null); setVerifyError(null); }}
                />
              </div>
              <div>
                <label className="text-secondary text-xs mb-1.5 block">{t('bank_account_number')}</label>
                <KeypadInput
                  value={newAccount}
                  onChange={(next) => { setNewAccount(next); setVerified(null); setVerifyError(null); }}
                  keypadTitle={t('bank_account_number')}
                  placeholder="Account number (10 digits)"
                  maxLength={10}
                  className="w-full bg-surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none"
                />
              </div>

              {newAccount.length === 10 && selectedBankCode && (
                verifying ? (
                  <div className="p-3 bg-surface-elevated rounded-xl flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
                    <span className="text-secondary text-sm">{t('verifying')}…</span>
                  </div>
                ) : verified ? (
                  <div className="p-3 bg-teal-400/10 rounded-xl border border-teal-400/30 flex items-center gap-3">
                    <BankLogo code={verified.bank_code} name={verified.bank_name} size={32} />
                    <div className="min-w-0">
                      <p className="text-secondary text-[10px] uppercase tracking-wide">{verified.bank_name || t('bank')}</p>
                      <p className="text-primary text-sm font-semibold truncate">{verified.account_name}</p>
                    </div>
                    <span className="ml-auto text-teal-600 dark:text-teal-300 text-xs font-medium shrink-0">✓ {t('verified_label')}</span>
                  </div>
                ) : verifyError ? (
                  <div className="p-3 bg-red-400/10 rounded-xl border border-red-400/30">
                    <p className="text-red-500 dark:text-red-300 text-xs">{verifyError}</p>
                  </div>
                ) : null
              )}
            </div>
            <button
              onClick={handleAddAccount}
              disabled={saving || !verified}
              className="w-full bg-purple-400 disabled:opacity-50 text-white font-semibold rounded-2xl py-4"
            >
              {saving ? t('saving') : t('add_account')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function LanguageSettingsScreen() {
  const { user, setUser, setPreferredLanguage } = useAuthStore()
  const [selectedLanguage, setSelectedLanguage] = useState(user?.preferred_language || 'english')
  const [saving, setSaving] = useState(false)

  const lang = (user?.preferred_language || 'english') as Language
  const t = (key: TranslationKey) => getTranslation(lang, key)

  const handleSave = async () => {
    setSaving(true)
    try {
      const { data } = await profileApi.update({ preferred_language: selectedLanguage })
      setUser(data.user)
      setPreferredLanguage(selectedLanguage)
      toast.success('Language updated!')
    } catch (error) {
      toast.error('Failed to update language')
    } finally {
      setSaving(false)
    }
  }

  const languages: { id: Language; name: string; emoji: string }[] = [
    { id: 'english', name: 'English', emoji: '🇬🇧' },
    { id: 'igbo', name: 'Igbo', emoji: '🇳🇬' },
    { id: 'yoruba', name: 'Yoruba', emoji: '🇳🇬' },
    { id: 'hausa', name: 'Hausa', emoji: '🇳🇬' },
    { id: 'pidgin', name: 'Pidgin', emoji: '🇳🇬' },
  ]

  return (
    <div className="px-4 py-4">
      <p className="text-secondary text-sm mb-4">{t('select_language')}</p>
      <div className="space-y-2 mb-6">
        {languages.map((l) => (
          <button
            key={l.id}
            onClick={() => setSelectedLanguage(l.id)}
            className={`w-full flex items-center gap-3 p-4 rounded-2xl border-2 transition-all ${
              selectedLanguage === l.id
                ? 'border-purple-400 bg-purple-400/10'
                : 'border-transparent surface-card card-soft-sm'
            }`}
          >
            <span className="text-2xl">{l.emoji}</span>
            <div className="flex-1 text-left">
              <p className="text-primary font-medium">{l.name}</p>
            </div>
            {selectedLanguage === l.id && (
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <circle cx="10" cy="10" r="9" stroke="#7F77DD" strokeWidth="1.5" />
                <circle cx="10" cy="10" r="5" fill="#7F77DD" />
              </svg>
            )}
          </button>
        ))}
      </div>
      <button
        onClick={handleSave}
        disabled={saving}
        className="w-full bg-purple-400 disabled:opacity-50 text-white font-semibold rounded-2xl py-3"
      >
        {saving ? t('saving') : t('save_preference')}
      </button>
    </div>
  )
}

function ChangePINScreen() {
  const { user } = useAuthStore()
  const [currentPIN, setCurrentPIN] = useState('')
  const [newPIN, setNewPIN] = useState('')
  const [confirmPIN, setConfirmPIN] = useState('')
  const [saving, setSaving] = useState(false)

  const lang = (user?.preferred_language || 'english') as Language
  const t = (key: TranslationKey) => getTranslation(lang, key)

  const handleChangePIN = async () => {
    if (!currentPIN || !newPIN || !confirmPIN) {
      toast.error('Please fill all fields')
      return
    }
    if (newPIN !== confirmPIN) {
      toast.error('New PINs do not match')
      return
    }
    if (newPIN.length !== 6 || !/^\d+$/.test(newPIN)) {
      toast.error('PIN must be 6 digits')
      return
    }

    setSaving(true)
    try {
      await profileApi.updatePin(currentPIN, newPIN, confirmPIN)
      toast.success('PIN changed successfully!')
      setCurrentPIN('')
      setNewPIN('')
      setConfirmPIN('')
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to change PIN')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="px-4 py-4">
      <p className="text-secondary text-sm mb-4">{t('change_pin_desc')}</p>
      <div className="space-y-3 mb-6">
        <KeypadInput
          type="password"
          value={currentPIN}
          onChange={setCurrentPIN}
          keypadTitle={t('current_pin')}
          placeholder={t('current_pin')}
          maxLength={6}
          className="w-full bg-surface-elevated border border-surface-border rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted text-center text-2xl tracking-widest focus:border-purple-400 focus:outline-none"
        />
        <KeypadInput
          type="password"
          value={newPIN}
          onChange={setNewPIN}
          keypadTitle={t('new_pin')}
          placeholder={t('new_pin')}
          maxLength={6}
          className="w-full bg-surface-elevated border border-surface-border rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted text-center text-2xl tracking-widest focus:border-purple-400 focus:outline-none"
        />
        <KeypadInput
          type="password"
          value={confirmPIN}
          onChange={setConfirmPIN}
          keypadTitle={t('confirm_pin')}
          placeholder={t('confirm_pin')}
          maxLength={6}
          className="w-full bg-surface-elevated border border-surface-border rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted text-center text-2xl tracking-widest focus:border-purple-400 focus:outline-none"
        />
      </div>
      <button
        onClick={handleChangePIN}
        disabled={saving}
        className="w-full bg-purple-400 disabled:opacity-50 text-white font-semibold rounded-2xl py-3 mb-2"
      >
        {saving ? t('saving') : t('change_pin_btn')}
      </button>
      <p className="text-secondary text-xs text-center">{t('pin_6_digits')}</p>
    </div>
  )
}

function TwoFactorScreen() {
  const { user } = useAuthStore()
  const [enabled, setEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [setup, setSetup] = useState<{ secret: string; qr: string; otpauth: string } | null>(null)
  const [verifyCode, setVerifyCode] = useState('')
  const [disableCode, setDisableCode] = useState('')
  const [showCodes, setShowCodes] = useState(false)
  const [saving, setSaving] = useState(false)

  const lang = (user?.preferred_language || 'english') as Language
  const t = (key: TranslationKey) => getTranslation(lang, key)

  useEffect(() => {
    authApi.twoFactor.status().then(({ data }) => setEnabled(data.enabled)).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const startSetup = async () => {
    setSaving(true)
    try {
      const { data } = await authApi.twoFactor.setup()
      setSetup(data)
      setVerifyCode('')
    } catch {
      toast.error('Could not start setup')
    } finally { setSaving(false) }
  }

  const enable = async () => {
    if (!setup || verifyCode.trim().length !== 6) { toast.error(t('enter_6_digit_code')); return }
    setSaving(true)
    try {
      const { data } = await authApi.twoFactor.enable({ secret: setup.secret, code: verifyCode.trim() })
      setEnabled(true)
      setShowCodes(true)
      window.localStorage.setItem('daili_2fa_recovery', JSON.stringify(data.recovery_codes))
      toast.success(data.message)
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Verification failed')
    } finally { setSaving(false) }
  }

  const disable = async () => {
    if (disableCode.trim().length < 6) { toast.error(t('authenticator_or_recovery')); return }
    setSaving(true)
    try {
      const { data } = await authApi.twoFactor.disable({ code: disableCode.trim() })
      setEnabled(false)
      setSetup(null)
      setShowCodes(false)
      setDisableCode('')
      window.localStorage.removeItem('daili_2fa_recovery')
      toast.success(data.message)
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not disable')
    } finally { setSaving(false) }
  }

  const storedCodes: string[] = (() => {
    try {
      return typeof window !== 'undefined' ? JSON.parse(window.localStorage.getItem('daili_2fa_recovery') || '[]') : []
    } catch {
      return []
    }
  })()

  return (
    <div className="px-4 py-4">
      <p className="text-secondary text-sm mb-6">
        {t('two_factor_desc')}
      </p>

      {loading ? (
        <div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin mx-auto" />
      ) : enabled ? (
        <>
          <div className="flex items-center gap-3 surface-elevated rounded-2xl p-4 mb-4">
            <span className="w-10 h-10 rounded-full bg-teal-400/15 flex items-center justify-center text-teal-400">✓</span>
            <div className="flex-1">
              <p className="text-primary text-sm font-semibold">{t('two_factor_auth')}</p>
              <p className="text-teal-400 text-xs">{t('enabled_label')}</p>
            </div>
          </div>

          {showCodes && (
            <div className="bg-amber-400/10 border border-amber-400/20 rounded-2xl p-4 mb-4">
              <p className="text-amber-400 text-xs font-semibold mb-2">{t('save_recovery_codes')}</p>
              <div className="grid grid-cols-2 gap-2">
                {storedCodes.map((c) => (
                  <code key={c} className="text-amber-400/90 text-xs bg-black/10 rounded-lg px-2 py-1.5">{c}</code>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3 mb-4">
            <KeypadInput value={disableCode} onChange={setDisableCode} keypadTitle={t('authenticator_or_recovery')} placeholder={t('authenticator_or_recovery')} maxLength={16}
              className="w-full bg-surface-elevated border border-surface-border rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:border-purple-400 focus:outline-none" />
            <button onClick={disable} disabled={saving}
              className="w-full text-coral-400 font-semibold rounded-2xl py-3 border border-coral-400/30 hover:bg-coral-400/5 disabled:opacity-50">
              {saving ? t('saving') : t('disable_2fa')}
            </button>
          </div>
        </>
      ) : (
        <>
          {!setup ? (
            <button onClick={startSetup} disabled={saving}
              className="w-full bg-purple-400 disabled:opacity-50 text-white font-semibold rounded-2xl py-3">
              {saving ? t('saving') : t('enable_2fa')}
            </button>
          ) : (
            <>
              <div className="surface-elevated rounded-2xl p-4 mb-4">
                <p className="text-primary text-sm font-semibold mb-2">{t('scan_authenticator')}</p>
                <img src={setup.qr} alt="2FA QR code" className="w-44 h-44 mx-auto rounded-xl bg-white p-2 mb-3" />
                <p className="text-secondary text-xs mb-1">{t('enter_key_manually')}</p>
                <p className="text-primary text-sm font-mono tracking-wider bg-surface-bg rounded-lg px-3 py-2 text-center break-all">{setup.secret}</p>
              </div>
              <div className="space-y-3 mb-4">
                <p className="text-primary text-sm font-semibold">{t('enter_6_digit_code')}</p>
                <KeypadInput value={verifyCode} onChange={setVerifyCode} keypadTitle={t('enter_6_digit_code')} placeholder="000000" maxLength={6}
                  className="w-full bg-surface-elevated border border-surface-border rounded-2xl px-4 py-3.5 text-primary text-2xl font-bold tracking-widest text-center focus:border-purple-400 focus:outline-none placeholder:text-muted" />
                <button onClick={enable} disabled={saving}
                  className="w-full bg-purple-400 disabled:opacity-50 text-white font-semibold rounded-2xl py-3">
                  {saving ? t('saving') : t('verify_enable')}
                </button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}

function NotificationsScreen() {
  const { user } = useAuthStore()
  const [notifications, setNotifications] = useState({
    push: true,
    email: true,
    savings: true,
    transactions: true,
    goals: true,
    promotions: false,
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const lang = (user?.preferred_language || 'english') as Language
  const t = (key: TranslationKey) => getTranslation(lang, key)

  useEffect(() => {
    loadPreferences()
  }, [])

  const loadPreferences = async () => {
    try {
      const { data } = await profileApi.notifications.get()
      setNotifications((prev) => ({ ...prev, ...data.preferences } as typeof notifications))
    } catch (error) {
      toast.error(t('failed_to_load'))
    } finally {
      setLoading(false)
    }
  }

  const handleToggle = async (key: keyof typeof notifications) => {
    const newValue = !notifications[key]
    setNotifications((prev) => ({
      ...prev,
      [key]: newValue,
    }))
    
    // Auto-save immediately
    setSaving(true)
    try {
      await profileApi.notifications.update({ ...notifications, [key]: newValue })
      toast.success(t('setting_saved'))
    } catch (error: any) {
      // Revert on error
      setNotifications((prev) => ({
        ...prev,
        [key]: !newValue,
      }))
      toast.error(error.response?.data?.message || t('failed_to_save'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const notificationSettings = [
    { id: 'push', label: t('notif_push'), description: t('notif_push_desc') },
    { id: 'email', label: t('notif_email'), description: t('notif_email_desc') },
    { id: 'savings', label: t('notif_savings'), description: t('notif_savings_desc') },
    { id: 'transactions', label: t('notif_transactions'), description: t('notif_transactions_desc') },
    { id: 'goals', label: t('notif_goals'), description: t('notif_goals_desc') },
    { id: 'promotions', label: t('notif_promotions'), description: t('notif_promotions_desc') },
  ] as const

  return (
    <div className="pb-4">
      <div className="px-4 py-4 space-y-2">
        {notificationSettings.map((setting) => (
          <div key={setting.id} className="flex items-center justify-between py-4 border-b border-surface-elevated">
            <div>
              <p className="text-primary font-medium text-sm">{setting.label}</p>
              <p className="text-secondary text-xs mt-1">{setting.description}</p>
            </div>
            <button
              onClick={() => handleToggle(setting.id as any)}
              role="switch"
              aria-checked={notifications[setting.id as any]}
              aria-label={setting.label}
              className={`w-11 h-6 rounded-full relative transition-colors ${
                notifications[setting.id as any] ? 'bg-teal-400' : 'bg-surface-border'
              }`}
            >
              <div
                className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-all ${
                  notifications[setting.id as any] ? 'left-5' : 'left-0.5'
                }`}
              />
            </button>
          </div>
        ))}
      </div>
      
      <p className="text-secondary text-xs text-center px-4">
        {t('toggle_to_save')}
      </p>
    </div>
  )
}
