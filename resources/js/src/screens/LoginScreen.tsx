// ============================================================
// src/screens/LoginScreen.tsx
// Unified, polished authentication: email+password login (or PIN
// quick-login), email+password registration with phone, Google
// sign-in/registration, Google-authenticator 2FA, and first-time
// PIN setup. Rendered behind a faded (translucent) header instead
// of a rigid gradient.
// ============================================================
import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { authApi } from '../services/api'
import { signInWithGoogle, isGoogleConfigured } from '../services/googleAuth'
import { useAuthStore, useUIStore } from '../store'
import { useThemeStore } from '../context/ThemeContext'
import toast from 'react-hot-toast'
import { ArrowLeftRight, BookOpen, Check, Eye, EyeOff, Lock, Moon, PiggyBank, ShieldCheck, Smartphone, Sun, UserRound, Wallet } from 'lucide-react'
import favicon from '../assets/images/favicon.png'
import KeypadInput from '../components/ui/KeypadInput'
import PasswordField from '../components/ui/PasswordField'

type Mode = 'login' | 'register'
type Step = 'email' | 'pin' | '2fa' | 'register' | 'register-otp' | 'register-pin'

export default function LoginScreen() {
  const navigate = useNavigate()

  const [mode, setMode] = useState<Mode>(() => {
    if (typeof window !== 'undefined') {
      return window.location.pathname === '/register' ? 'register' : 'login'
    }
    return 'login'
  })
  const [step, setStep] = useState<Step>('email')

  // Login fields
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [usePin, setUsePin] = useState(false)
  const [pin, setPin] = useState('')

  // Register fields
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('')
  const [language, setLanguage] = useState<'english' | 'pidgin'>('english')

  // Register OTP (email verification)
  const [registerOtp, setRegisterOtp] = useState('')
  const [regResendIn, setRegResendIn] = useState(0)

  // 2FA + pending-session (token held until PIN setup completes)
  const [twoFaCode, setTwoFaCode] = useState('')
  const [tempToken, setTempToken] = useState('')
  const [pending, setPending] = useState<{ token: string; user: any } | null>(null)

  const [rememberMe, setRememberMe] = useState(false)
  const [loading, setLoading] = useState(false)

  const { setToken, setUser } = useAuthStore()
  const openFeature = useUIStore((s) => s.openFeature)
  const theme = useThemeStore((s) => s.theme)
  const toggleTheme = useThemeStore((s) => s.toggle)

  // Quick login: a token/user is already stored but the app was locked/reopened.
  const [isQuickLogin, setIsQuickLogin] = useState(false)
  const [quickLoginUser, setQuickLoginUser] = useState<{ name: string; email: string; avatar_url?: string } | null>(null)
  const [quickAvatarError, setQuickAvatarError] = useState(false)
  const [showQuickPin, setShowQuickPin] = useState(false)

  // Returning after logout: only the password is required for the remembered email.
  const [isReturningUser, setIsReturningUser] = useState(false)
  const [returningEmail, setReturningEmail] = useState('')


  useEffect(() => {
    if (typeof window === 'undefined') return
    const isRegister = window.location.pathname === '/register'
    setMode(isRegister ? 'register' : 'login')
    setStep(isRegister ? 'register' : 'email')

    const token = localStorage.getItem('daili_token')
    const userStr = localStorage.getItem('daili_user')
    if (!isRegister && token && userStr) {
      try {
        const user = JSON.parse(userStr)
        setIsQuickLogin(true)
        setQuickLoginUser({ name: user.full_name, email: user.email, avatar_url: user.avatar_url })
        setStep('pin')
        setMode('login')
        return
      } catch {
        /* invalid stored user — normal login */
      }
    }

    const lastEmail = localStorage.getItem('daili_last_email')
    if (!isRegister && lastEmail) {
      setIsReturningUser(true)
      setReturningEmail(lastEmail)
      setEmail(lastEmail)
      setUsePin(false)
      setStep('email')
    }
  }, [])

  useEffect(() => {
    if (regResendIn <= 0) return
    const t = setTimeout(() => setRegResendIn(s => s - 1), 1000)
    return () => clearTimeout(t)
  }, [regResendIn])

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  function initials(name?: string): string {
    return (name || 'D')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('')
  }

  function switchAccount() {
    setIsQuickLogin(false)
    setQuickAvatarError(false)
    setShowQuickPin(false)
    setStep('email')
    setPin('')
    setPassword('')
  }

  function enterApp(token: string, user: any) {
    setToken(token)
    setUser(user)
    if (user?.email) localStorage.setItem('daili_last_email', user.email)
    if (rememberMe) localStorage.setItem('daili_remember', 'true')
    if (user?.is_support_agent) openFeature('support-inbox')
    navigate('/app', { replace: true })
  }

  async function handleLogin() {
    const loginEmail = isQuickLogin ? (quickLoginUser?.email || '') : isReturningUser ? returningEmail : email.trim()
    if (!emailRegex.test(loginEmail)) { toast.error('Enter a valid email address'); return }
    if ((usePin || isQuickLogin) && !isReturningUser) {
      if (pin.length !== 6) { toast.error('Enter your 6-digit PIN'); return }
    } else if (!password) {
      toast.error('Enter your password'); return
    }

    setLoading(true)
    try {
      const payload = (usePin || isQuickLogin) && !isReturningUser
        ? { email: loginEmail, pin }
        : { email: loginEmail, password }
      const { data } = await authApi.login(payload)
      if (data.two_factor_required && data.temp_token) {
        setTempToken(data.temp_token)
        setStep('2fa')
      } else if (data.token && data.user) {
        if (!data.user.is_pin_set) {
          setPending({ token: data.token, user: data.user })
          setStep('register-pin')
        } else {
          enterApp(data.token, data.user)
        }
      }
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Login failed')
    } finally { setLoading(false) }
  }

  async function handleGoogle() {
    if (!isGoogleConfigured()) { toast.error('Google Sign-In is not configured'); return }
    setLoading(true)
    try {
      const token = await signInWithGoogle()
      const { data } = await authApi.google({ google_id_token: token })
      if (!data.user.is_pin_set) {
        setPending({ token: data.token, user: data.user })
        setStep('register-pin')
      } else {
        enterApp(data.token, data.user)
      }
    } catch (e: any) {
      toast.error(e?.message || e?.response?.data?.message || 'Google sign-in failed')
    } finally { setLoading(false) }
  }

  async function handleRegister() {
    if (!fullName.trim() || fullName.trim().length < 2) { toast.error('Enter your full name'); return }
    if (!emailRegex.test(regEmail.trim())) { toast.error('Enter a valid email address'); return }
    if (!phone.trim()) { toast.error('Enter your phone number'); return }
    if (!regPassword || regPassword.length < 8) { toast.error('Password must be at least 8 characters'); return }
    if (regPassword !== regPasswordConfirm) { toast.error('Passwords do not match'); return }

    setLoading(true)
    try {
      await authApi.requestOtp(regEmail.trim(), 'registration')
      setRegisterOtp('')
      setStep('register-otp')
      setRegResendIn(30)
      toast.success('We sent a 6-digit code to your email.')
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not send verification code')
    } finally { setLoading(false) }
  }

  async function resendRegisterOtp() {
    if (regResendIn > 0) return
    setLoading(true)
    try {
      await authApi.requestOtp(regEmail.trim(), 'registration')
      setRegisterOtp('')
      setRegResendIn(30)
      toast.success('Verification code resent.')
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not resend code')
    } finally { setLoading(false) }
  }

  async function handleRegisterVerify() {
    if (registerOtp.length !== 6) { toast.error('Enter the 6-digit code from your email'); return }

    setLoading(true)
    try {
      const { data } = await authApi.verifyOtp(regEmail.trim(), registerOtp, 'registration')
      if (!data.temp_token) throw new Error('No temp token')

      const res = await authApi.register({
        email: regEmail.trim(),
        password: regPassword,
        full_name: fullName.trim(),
        phone: phone.trim(),
        preferred_language: language,
        temp_token: data.temp_token,
      })

      if (!res.data.user.is_pin_set) {
        setPending({ token: res.data.token, user: res.data.user })
        setStep('register-pin')
      } else {
        enterApp(res.data.token, res.data.user)
      }
      toast.success('Welcome to DAILI!')
    } catch (e: any) {
      toast.error(e.response?.data?.message || e.response?.data?.errors?.email?.[0] || 'Verification failed')
    } finally { setLoading(false) }
  }

  async function handleSetPin() {
    if (pin.length !== 6) { toast.error('PIN must be 6 digits'); return }
    if (!pending) return
    setLoading(true)
    try {
      useAuthStore.getState().setToken(pending.token)
      const { data } = await authApi.setPin(pin)
      enterApp(pending.token, data.user || pending.user)
      toast.success('Welcome to DAILI!')
    } catch (e: any) {
      useAuthStore.getState().logout()
      toast.error(e.response?.data?.message || 'Could not set PIN')
    } finally { setLoading(false) }
  }

  async function handleTwoFa() {
    if (twoFaCode.trim().length < 6) { toast.error('Enter your 6-digit code'); return }
    setLoading(true)
    try {
      const { data } = await authApi.twoFactor.verifyLogin({ temp_token: tempToken, code: twoFaCode.trim() })
      if (!data.user.is_pin_set) {
        setPending({ token: data.token, user: data.user })
        setStep('register-pin')
      } else {
        enterApp(data.token, data.user)
      }
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Verification failed')
    } finally { setLoading(false) }
  }

  function switchMode(m: Mode) {
    setMode(m)
    setStep(m === 'register' ? 'register' : 'email')
    setIsReturningUser(false)
    setReturningEmail('')
    setEmail(''); setPassword(''); setPin(''); setUsePin(false)
    setFullName(''); setPhone(''); setRegEmail(''); setRegPassword(''); setRegPasswordConfirm('')
    setRegisterOtp(''); setRegResendIn(0)
  }

  const inputCls =
    'w-full surface-soft border surface-border rounded-2xl px-4 py-3.5 text-primary text-base focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20 placeholder:text-muted'
  const btnCls =
    'w-full bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-semibold rounded-2xl py-3.5 text-base active:scale-[0.99] transition'
  const googleBtnCls =
    'w-full surface-card border surface-border text-primary font-semibold rounded-2xl py-3.5 text-base flex items-center justify-center gap-3 disabled:opacity-50 mb-5 hover:surface-hover transition'
  const cardCls =
    'surface-card border surface-border rounded-3xl card-soft'
  const chipCls =
    'w-12 h-12 rounded-2xl flex items-center justify-center mb-4 mx-auto text-purple-600 dark:text-purple-300'

  const themeIcon = theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />
  const themeToggle = (
    <button type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20">
      {themeIcon}
    </button>
  )
  const cardThemeToggle = (
    <button type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="flex h-10 w-10 items-center justify-center rounded-xl surface-elevated border surface-border text-secondary hover:text-primary transition">
      {themeIcon}
    </button>
  )

  return (
    <div className="relative min-h-screen overflow-hidden lg:flex" style={{ background: 'linear-gradient(160deg, #26215C 0%, #1a1738 38%, #10102b 100%)' }}>
      <div className="pointer-events-none absolute -top-32 -left-24 h-96 w-96 rounded-full bg-purple-500/25 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="pointer-events-none absolute top-1/3 right-1/4 h-64 w-64 rounded-full bg-emerald-400/10 blur-3xl" />

      <aside className="relative hidden w-[46%] shrink-0 flex-col justify-between overflow-hidden border-r border-white/10 p-12 lg:flex xl:w-[42%] xl:p-16">
        <div className="relative z-10 flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-lg">
            <img src={favicon} alt="DAILI" className="h-9 w-9 object-contain" />
          </span>
          <div>
            <p className="text-lg font-semibold text-white">DAILI</p>
            <p className="text-[11px] uppercase tracking-[0.18em] text-purple-200/70">Save small, build big</p>
          </div>
        </div>

        <div className="relative z-10 max-w-md">
          <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-purple-200/80">
            The money app for small business
          </p>
          <h1 className="text-4xl font-semibold leading-[1.1] text-white xl:text-5xl">
            Run your business. Grow your savings. One app.
          </h1>
          <p className="mt-5 text-sm leading-relaxed text-purple-100/70">
            Record sales, track expenses and stock, extend credit, and top up airtime and data —
            with a wallet built for how Nigeria works.
          </p>

          <ul className="mt-8 space-y-3.5">
            {[
              { Icon: Wallet, label: 'Business wallet & instant transfers' },
              { Icon: BookOpen, label: 'Cashbook, inventory & credit book' },
              { Icon: Smartphone, label: 'Airtime, data & bill payments' },
              { Icon: PiggyBank, label: 'Savings goals with auto-save' },
            ].map(({ Icon, label }) => (
              <li key={label} className="flex items-center gap-3 text-sm text-purple-50/90">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-purple-200">
                  <Icon size={15} />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-[11px] text-purple-200/60">
          <ShieldCheck size={14} />
          Protected with 2FA and PIN security
        </div>
      </aside>

      <div className="relative flex min-h-screen flex-1 flex-col lg:justify-center lg:px-10 lg:py-12">
        <div className={`${isQuickLogin && step === 'pin' ? 'hidden' : 'flex items-center justify-between px-6 pt-12 pb-6'} lg:hidden`}>
          <div className="flex items-center gap-2.5">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/95 shadow-lg">
              <img src={favicon} alt="DAILI" className="h-8 w-8 object-contain" />
            </span>
            <div>
              <p className="text-sm font-semibold text-white">DAILI</p>
              <p className="text-[11px] text-purple-200/80">Save small, build big.</p>
            </div>
          </div>
          {themeToggle}
        </div>

        <div className="hidden justify-end px-6 lg:flex">{themeToggle}</div>

        <div className="flex-1 px-6 pt-2 pb-12 lg:flex-none lg:px-0 lg:pb-0 lg:pt-8">
          <div className="max-w-sm mx-auto w-full lg:max-w-[420px]">
          <AnimatePresence mode="wait">

            {/* Password-only sign-in after logout */}
            {isReturningUser && step === 'email' && mode === 'login' && !isQuickLogin && (
              <motion.div key="returning-password" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                className={cardCls + ' p-8'}>
                <div className="flex items-center gap-3 mb-6">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl surface-elevated border surface-border text-purple-600 dark:text-purple-300">
                    <UserRound size={20} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-secondary text-[11px] uppercase tracking-wider">Welcome back</p>
                    <p className="text-primary text-sm font-semibold truncate">{returningEmail}</p>
                  </div>
                </div>
                <h2 className="text-primary text-xl font-semibold mb-1">Enter your password</h2>
                <p className="text-secondary text-sm mb-6">Sign in to continue to your account</p>
                <PasswordField value={password} onChange={e => setPassword(e.target.value)}
                  placeholder="Password" autoCapitalize="none" autoCorrect="off" className={inputCls} />
                <button onClick={handleLogin} disabled={loading || !password} className={btnCls + ' mt-5'}>
                  {loading ? 'Logging in…' : 'Log in'}
                </button>
                <button
                  onClick={() => {
                    localStorage.removeItem('daili_last_email')
                    setIsReturningUser(false)
                    setReturningEmail('')
                    setEmail('')
                    setPassword('')
                  }}
                  className="w-full text-purple-600 dark:text-purple-300 hover:text-primary text-sm font-semibold mt-5"
                >
                  Not you? Switch account
                </button>
              </motion.div>
            )}

            {/* Quick Login — classic unlock */}
            {isQuickLogin && step === 'pin' && (
              <motion.div key="quick-pin" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                className={cardCls + ' overflow-hidden'}>
                <div className="h-1.5 w-full bg-gradient-to-r from-purple-500 via-indigo-500 to-emerald-400" />
                <div className="p-8">
                <div className="flex items-center justify-between mb-7">
                  <div className="flex items-center gap-2.5">
                    <img src={favicon} alt="DAILI" className="h-9 w-9 object-contain" />
                    <div>
                      <p className="text-sm font-semibold text-primary">Quick sign-in</p>
                      <p className="text-[11px] text-secondary">Secure unlock</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="lg:hidden">{cardThemeToggle}</span>
                    <button type="button" onClick={switchAccount} aria-label="Switch account"
                      className="flex h-10 w-10 items-center justify-center rounded-xl surface-elevated border surface-border text-secondary hover:text-primary transition">
                      <ArrowLeftRight size={17} />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col items-center text-center">
                  <div className="mb-3 flex h-20 w-20 items-center justify-center overflow-hidden rounded-full surface-elevated border surface-border text-xl font-semibold text-primary">
                    {quickLoginUser?.avatar_url && !quickAvatarError ? (
                      <img
                        src={quickLoginUser.avatar_url}
                        alt={quickLoginUser.name}
                        onError={() => setQuickAvatarError(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      initials(quickLoginUser?.name)
                    )}
                  </div>
                  <h1 className="text-lg font-semibold text-primary">{quickLoginUser?.name || 'Welcome back'}</h1>
                  <p className="mt-0.5 truncate max-w-full text-sm text-secondary">{quickLoginUser?.email}</p>
                </div>

                <div className="mt-7">
                  <div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary">
                    <Lock size={15} className="text-purple-600 dark:text-purple-300" />
                    Enter your 6-digit PIN
                  </div>
                  <div className="relative">
                    <KeypadInput
                      type={showQuickPin ? 'text' : 'password'}
                      value={pin}
                      onChange={(next) => setPin(next)}
                      keypadTitle="Enter your PIN"
                      keypadShowValue
                      maxLength={6}
                      placeholder="••••••"
                      className="password-field-input w-full surface-soft border surface-border rounded-2xl px-4 py-3.5 text-center text-2xl font-semibold tracking-[0.35em] text-primary placeholder:text-muted focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                    />
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setShowQuickPin((v) => !v) }}
                      aria-label={showQuickPin ? 'Hide PIN' : 'Show PIN'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-primary transition"
                    >
                      {showQuickPin ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-secondary">Your PIN keeps your account and wallet protected.</p>
                </div>

                <button onClick={handleLogin} disabled={loading || pin.length !== 6} className={btnCls + ' mt-6'}>
                  {loading ? 'Unlocking…' : 'Unlock'}
                </button>

                <div className="mt-6 flex items-center justify-between border-t border-surface-border pt-5">
                  <button onClick={switchAccount} className="flex items-center gap-1.5 text-sm font-medium text-secondary hover:text-primary transition">
                    <ArrowLeftRight size={15} /> Switch account
                  </button>
                  <button onClick={switchAccount} className="flex items-center gap-1.5 text-sm font-medium text-purple-600 dark:text-purple-300 hover:text-primary transition">
                    <Lock size={15} /> Use password
                  </button>
                </div>
                </div>
              </motion.div>
            )}

            {/* Login */}
            {step === 'email' && mode === 'login' && !isQuickLogin && !isReturningUser && (
              <motion.div key="login" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                className={cardCls + ' p-8'}>
                <button onClick={handleGoogle} disabled={loading} className={googleBtnCls}>
                  <svg width="18" height="18" viewBox="0 0 48 48">
                    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.4 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
                    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.4 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
                    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
                    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C41.4 35.9 44 30.5 44 24c0-1.3-.1-2.6-.4-3.9z"/>
                  </svg>
                  {loading ? 'Signing in…' : 'Continue with Google'}
                </button>
                <div className="flex items-center gap-3 mb-6">
                  <div className="h-px flex-1 bg-[var(--surface-border)]" />
                  <span className="text-secondary text-xs">or continue with email</span>
                  <div className="h-px flex-1 bg-[var(--surface-border)]" />
                </div>

                <h2 className="text-primary text-xl font-semibold mb-6 text-center">Log in to DAILI</h2>
                <p className="text-secondary text-sm mb-8 text-center">{usePin ? 'Enter your PIN for quick login' : 'Enter your email and password'}</p>

                <div className="space-y-5">
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"
                    autoCapitalize="none" autoCorrect="off" className={inputCls} />
                  {usePin ? (
                    <KeypadInput type="password" value={pin} onChange={next => setPin(next)}
                      keypadTitle="Enter your PIN" keypadShowValue maxLength={6} placeholder="6-digit PIN" className={inputCls} />
                  ) : (
                    <PasswordField value={password} onChange={e => setPassword(e.target.value)} placeholder="Password"
                      autoCapitalize="none" autoCorrect="off" className={inputCls} />
                  )}
                </div>

                <div className="flex items-center justify-between mt-5 mb-6">
                  <button onClick={() => { setUsePin(v => !v); setPin('') }} className="text-purple-600 dark:text-purple-300 text-sm font-medium">
                    {usePin ? 'Use password' : 'Use PIN instead'}
                  </button>
                  <label className="flex items-center gap-2 text-secondary text-sm">
                    <input type="checkbox" checked={rememberMe} onChange={e => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500/30" />
                    Remember me
                  </label>
                </div>

                <button onClick={handleLogin} disabled={loading} className={btnCls + ' mt-2'}>
                  {loading ? 'Logging in…' : 'Log in'}
                </button>

                <div className="mt-6 text-center">
                  <button onClick={() => switchMode('register')} className="text-purple-600 dark:text-purple-300 hover:text-primary text-sm font-semibold">
                    New here? Create an account
                  </button>
                </div>
              </motion.div>
            )}

            {/* Register */}
            {step === 'register' && mode === 'register' && (
              <motion.div key="register" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                className={cardCls + ' p-8'}>
                <button onClick={handleGoogle} disabled={loading} className={googleBtnCls}>
                  <svg width="18" height="18" viewBox="0 0 48 48">
                    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.4 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
                    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.4 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
                    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
                    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C41.4 35.9 44 30.5 44 24c0-1.3-.1-2.6-.4-3.9z"/>
                  </svg>
                  {loading ? 'Signing in…' : 'Continue with Google'}
                </button>
                <div className="flex items-center gap-3 mb-6">
                  <div className="h-px flex-1 bg-[var(--surface-border)]" />
                  <span className="text-secondary text-xs">or sign up with email</span>
                  <div className="h-px flex-1 bg-[var(--surface-border)]" />
                </div>

                <h2 className="text-primary text-xl font-semibold mb-6 text-center">Create your account</h2>

                <div className="space-y-5">
                  <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Full name" className={inputCls} />
                  <KeypadInput type="tel" value={phone} onChange={next => setPhone(next)} placeholder="Phone number"
                    keypadTitle="Phone number" maxLength={15} className={inputCls} />
                  <input type="email" value={regEmail} onChange={e => setRegEmail(e.target.value)} placeholder="Email address"
                    autoCapitalize="none" autoCorrect="off" className={inputCls} />
                  <PasswordField value={regPassword} onChange={e => setRegPassword(e.target.value)} placeholder="Password (8+ characters)" className={inputCls} />
                  <PasswordField value={regPasswordConfirm} onChange={e => setRegPasswordConfirm(e.target.value)} placeholder="Confirm password" className={inputCls} />
                </div>

                <div className="flex gap-2 mt-6 mb-6">
                  {(['english', 'pidgin'] as const).map(l => (
                    <button key={l} onClick={() => setLanguage(l)}
                      className={`flex-1 py-3 rounded-2xl text-sm font-medium border transition-colors ${language === l ? 'bg-purple-600 text-white border-purple-600' : 'surface-elevated surface-border text-secondary'}`}>
                      {l === 'english' ? 'English' : 'Pidgin'}
                    </button>
                  ))}
                </div>

                <button onClick={handleRegister} disabled={loading} className={btnCls + ' mt-2'}>
                  {loading ? 'Creating account…' : 'Create account'}
                </button>

                <div className="mt-6 text-center">
                  <button onClick={() => switchMode('login')} className="text-purple-600 dark:text-purple-300 hover:text-primary text-sm font-semibold">
                    Already have an account? Log in
                  </button>
                </div>
              </motion.div>
            )}

            {/* Register — Email verification (OTP) */}
            {step === 'register-otp' && (
              <motion.div key="register-otp" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                className={cardCls + ' p-8'}>
                <button onClick={handleGoogle} disabled={loading} className={googleBtnCls}>
                  <svg width="18" height="18" viewBox="0 0 48 48">
                    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.4 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
                    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.4 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
                    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
                    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C41.4 35.9 44 30.5 44 24c0-1.3-.1-2.6-.4-3.9z"/>
                  </svg>
                  {loading ? 'Signing in…' : 'Continue with Google'}
                </button>
                <div className="flex items-center gap-3 mb-6">
                  <div className="h-px flex-1 bg-[var(--surface-border)]" />
                  <span className="text-secondary text-xs">or verify your email</span>
                  <div className="h-px flex-1 bg-[var(--surface-border)]" />
                </div>

                <h2 className="text-primary text-xl font-semibold mb-2 text-center">Verify your email</h2>
                <p className="text-secondary text-sm mb-6 text-center">We sent a 6-digit code to<br /><span className="text-primary font-medium">{regEmail.trim()}</span></p>

                <KeypadInput type="text" value={registerOtp}
                  onChange={next => setRegisterOtp(next)}
                  keypadTitle="Verification code" maxLength={6}
                  placeholder="••••••"
                  className="w-full surface-elevated rounded-2xl px-4 py-4 text-primary text-2xl font-bold tracking-widest text-center focus:ring-2 focus:ring-purple-500/20 focus:outline-none placeholder:text-muted mb-4" />

                <button onClick={handleRegisterVerify} disabled={loading || registerOtp.length !== 6} className={btnCls + ' mt-2'}>
                  {loading ? 'Creating account…' : 'Verify & Create Account'}
                </button>

                <div className="mt-5 flex items-center justify-between">
                  <button onClick={() => setStep('register')} disabled={loading} className="text-secondary hover:text-primary text-sm font-medium">
                    Edit details
                  </button>
                  <button onClick={resendRegisterOtp} disabled={loading || regResendIn > 0}
                    className="text-purple-600 dark:text-purple-300 hover:text-primary text-sm font-medium">
                    {regResendIn > 0 ? `Resend in ${regResendIn}s` : 'Resend code'}
                  </button>
                </div>
              </motion.div>
            )}

            {/* 2FA */}
            {step === '2fa' && (
              <motion.div key="2fa" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                className={cardCls + ' p-6 text-center'}>
                <div className={chipCls}><ShieldCheck size={22} /></div>
                <h2 className="text-primary text-xl font-semibold mb-1">Two-factor verification</h2>
                <p className="text-secondary text-sm mb-5">Enter the 6-digit code from your authenticator app</p>
                <KeypadInput type="password" value={twoFaCode} onChange={next => setTwoFaCode(next)}
                  keypadTitle="2FA code" maxLength={6}
                  placeholder="••••••"
                  className="w-full surface-elevated rounded-2xl px-4 py-4 text-primary text-2xl font-bold tracking-widest text-center focus:border-purple-500 focus:outline-none mb-4 placeholder:text-muted" />
                <button onClick={handleTwoFa} disabled={loading || twoFaCode.length < 6} className={btnCls}>
                  {loading ? 'Verifying…' : 'Verify'}
                </button>
                <button onClick={() => { setStep('email'); setTwoFaCode('') }}
                  className="w-full text-secondary hover:text-primary text-sm py-2 mt-2">Back to login</button>
              </motion.div>
            )}

            {/* First-time PIN setup */}
            {step === 'register-pin' && (
              <motion.div key="register-pin" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                className={cardCls + ' p-6'}>
                <div className={chipCls}><Check size={22} /></div>
                <h2 className="text-primary text-xl font-semibold mb-1 text-center">Set your PIN</h2>
                <p className="text-secondary text-sm mb-5 text-center">Your 6-digit PIN lets you quick-log in and unlock the app securely.</p>
                <KeypadInput type="password" value={pin} onChange={next => setPin(next)}
                  keypadTitle="Set your PIN" maxLength={6}
                  placeholder="••••••"
                  className="w-full surface-elevated rounded-2xl px-4 py-4 text-primary text-2xl font-bold tracking-widest text-center focus:border-purple-500 focus:outline-none mb-5 placeholder:text-muted" />
                <button onClick={handleSetPin} disabled={loading || pin.length !== 6} className={btnCls}>
                  {loading ? 'Saving…' : 'Save PIN & continue'}
                </button>
              </motion.div>
            )}

          </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  )
}
