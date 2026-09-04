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
import { useAuthStore } from '../store'
import toast from 'react-hot-toast'
import Brand from '../components/Brand'

type Mode = 'login' | 'register'
type Step = 'email' | 'pin' | '2fa' | 'register' | 'register-pin'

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

  // 2FA + pending-session (token held until PIN setup completes)
  const [twoFaCode, setTwoFaCode] = useState('')
  const [tempToken, setTempToken] = useState('')
  const [pending, setPending] = useState<{ token: string; user: any } | null>(null)

  const [rememberMe, setRememberMe] = useState(false)
  const [loading, setLoading] = useState(false)

  const { setToken, setUser } = useAuthStore()

  // Quick login: a token/user is already stored but the app was locked/reopened.
  const [isQuickLogin, setIsQuickLogin] = useState(false)
  const [quickLoginUser, setQuickLoginUser] = useState<{ name: string; email: string } | null>(null)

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
        setQuickLoginUser({ name: user.full_name, email: user.email })
        setStep('pin')
        setMode('login')
      } catch {
        /* invalid stored user — normal login */
      }
    }
  }, [])

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  function enterApp(token: string, user: any) {
    setToken(token)
    setUser(user)
    if (rememberMe) localStorage.setItem('daili_remember', 'true')
    navigate('/app', { replace: true })
  }

  async function handleLogin() {
    if (!emailRegex.test(email.trim())) { toast.error('Enter a valid email address'); return }
    if (usePin) {
      if (pin.length !== 6) { toast.error('Enter your 6-digit PIN'); return }
    } else if (!password) {
      toast.error('Enter your password'); return
    }

    setLoading(true)
    try {
      const payload = usePin
        ? { email: email.trim(), pin }
        : { email: email.trim(), password }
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
      const { data } = await authApi.register({
        email: regEmail.trim(),
        password: regPassword,
        full_name: fullName.trim(),
        phone: phone.trim(),
        preferred_language: language,
      })
      if (!data.user.is_pin_set) {
        setPending({ token: data.token, user: data.user })
        setStep('register-pin')
      } else {
        enterApp(data.token, data.user)
      }
      toast.success('Welcome to DAILI!')
    } catch (e: any) {
      toast.error(e.response?.data?.message || e.response?.data?.errors?.email?.[0] || 'Registration failed')
    } finally { setLoading(false) }
  }

  async function handleSetPin() {
    if (pin.length !== 6) { toast.error('PIN must be 6 digits'); return }
    if (!pending) return
    setLoading(true)
    try {
      const { data } = await authApi.setPin(pin)
      enterApp(pending.token, data.user || pending.user)
      toast.success('Welcome to DAILI!')
    } catch (e: any) {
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
    setEmail(''); setPassword(''); setPin(''); setUsePin(false)
    setFullName(''); setPhone(''); setRegEmail(''); setRegPassword(''); setRegPasswordConfirm('')
  }

  const inputCls =
    'w-full bg-white/10 border border-white/20 rounded-2xl px-4 py-4 text-white text-base focus:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-400/30 placeholder:text-white/50'
  const btnCls =
    'w-full bg-gradient-to-r from-purple-500 to-indigo-600 disabled:opacity-50 text-white font-semibold rounded-2xl py-4 text-base active:scale-[0.99] transition'
  const googleBtnCls =
    'w-full bg-white/10 border border-white/25 text-white font-semibold rounded-2xl py-3.5 text-base flex items-center justify-center gap-3 disabled:opacity-50 mb-5 hover:bg-white/15 transition'
  const cardCls =
    'bg-white/[0.06] backdrop-blur-xl border border-white/15 rounded-3xl shadow-lg'
  const chipCls =
    'w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center mb-4 mx-auto text-2xl'

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'linear-gradient(180deg, #26215C 0%, #1a1738 32%, #10102b 100%)' }}>
      {/* Header — faded translucent (fades to transparent) behind the form. */}
      <div className="relative overflow-hidden px-6 pt-14 pb-10">
        <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-purple-500/20 blur-2xl" />
        <div className="absolute bottom-0 left-0 w-40 h-40 rounded-full bg-emerald-400/10 blur-2xl" />
        <div className="relative">
          <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center mb-4 mx-auto border border-white/30 shadow-lg">
            <Brand forceTheme="black" className="h-14 w-14 object-contain" />
          </div>
          <p className="text-white/70 text-sm text-center">Save small, build big.</p>
        </div>
      </div>

      <div className="flex-1 px-6 pb-12 -mt-2">
        <div className="max-w-sm mx-auto w-full">
          <AnimatePresence mode="wait">

            {/* Quick Login — PIN */}
            {isQuickLogin && step === 'pin' && (
              <motion.div key="quick-pin" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                className={cardCls + ' p-6'}>
                <div className="flex items-center gap-3 mb-5">
                  <div className={`${chipCls} mb-0`}>👤</div>
                  <div className="min-w-0">
                    <p className="text-white text-lg font-semibold truncate">{quickLoginUser?.name}</p>
                    <p className="text-white/60 text-sm truncate">{quickLoginUser?.email}</p>
                  </div>
                </div>
                <button onClick={() => { setIsQuickLogin(false); setStep('email'); setPin('') }}
                  className="text-purple-200 text-sm font-semibold mb-4">Not you? Switch account</button>
                <h2 className="text-white text-xl font-semibold mb-1 text-center">Enter your PIN</h2>
                <p className="text-white/60 text-sm mb-5 text-center">Quick unlock</p>
                <input type="password" inputMode="numeric" value={pin} onChange={e => setPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                  placeholder="••••••" maxLength={6}
                  className="w-full bg-transparent border border-white/20 rounded-2xl px-4 py-4 text-white text-2xl font-bold tracking-widest text-center focus:border-purple-300 focus:outline-none mb-4 placeholder:text-white/50" />
                <button onClick={handleLogin} disabled={loading || pin.length !== 6} className={btnCls}>
                  {loading ? 'Unlocking…' : 'Unlock'}
                </button>
                <button onClick={() => { setIsQuickLogin(false); setStep('email'); setPin('') }}
                  className="w-full text-white/60 hover:text-white text-sm py-2 mt-2">Use password instead</button>
              </motion.div>
            )}

            {/* Login */}
            {step === 'email' && mode === 'login' && !isQuickLogin && (
              <motion.div key="login" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                className={cardCls + ' p-7'}>
                <button onClick={handleGoogle} disabled={loading} className={googleBtnCls}>
                  <svg width="18" height="18" viewBox="0 0 48 48">
                    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.4 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
                    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.4 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
                    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
                    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C41.4 35.9 44 30.5 44 24c0-1.3-.1-2.6-.4-3.9z"/>
                  </svg>
                  {loading ? 'Signing in…' : 'Continue with Google'}
                </button>
                <div className="flex items-center gap-3 mb-5">
                  <div className="h-px flex-1 bg-white/15" />
                  <span className="text-white/60 text-xs">or continue with email</span>
                  <div className="h-px flex-1 bg-white/15" />
                </div>

                <h2 className="text-white text-xl font-semibold mb-2 text-center">Log in to DAILI</h2>
                <p className="text-white/60 text-sm mb-6 text-center">{usePin ? 'Enter your PIN for quick login' : 'Enter your email and password'}</p>

                <div className="space-y-4">
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"
                    autoCapitalize="none" autoCorrect="off" className={inputCls} />
                  {usePin ? (
                    <input type="password" inputMode="numeric" value={pin} onChange={e => setPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                      placeholder="6-digit PIN" maxLength={6} className={inputCls} />
                  ) : (
                    <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password"
                      autoCapitalize="none" autoCorrect="off" className={inputCls} />
                  )}
                </div>

                <div className="flex items-center justify-between mt-4 mb-5">
                  <button onClick={() => { setUsePin(v => !v); setPin('') }} className="text-purple-200 text-sm font-medium">
                    {usePin ? 'Use password' : 'Use PIN instead'}
                  </button>
                  <label className="flex items-center gap-2 text-white/70 text-sm">
                    <input type="checkbox" checked={rememberMe} onChange={e => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded text-purple-400 focus:ring-purple-300" />
                    Remember me
                  </label>
                </div>

                <button onClick={handleLogin} disabled={loading} className={btnCls}>
                  {loading ? 'Logging in…' : 'Log in'}
                </button>

                <div className="mt-6 text-center">
                  <button onClick={() => switchMode('register')} className="text-purple-200 hover:text-white text-sm font-semibold">
                    New here? Create an account
                  </button>
                </div>
              </motion.div>
            )}

            {/* Register */}
            {step === 'register' && mode === 'register' && (
              <motion.div key="register" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                className={cardCls + ' p-7'}>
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
                  <div className="h-px flex-1 bg-white/15" />
                  <span className="text-white/60 text-xs">or sign up with email</span>
                  <div className="h-px flex-1 bg-white/15" />
                </div>

                <h2 className="text-white text-xl font-semibold mb-6 text-center">Create your account</h2>

                <div className="space-y-4">
                  <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Full name" className={inputCls} />
                  <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Phone number" inputMode="tel" className={inputCls} />
                  <input type="email" value={regEmail} onChange={e => setRegEmail(e.target.value)} placeholder="Email address"
                    autoCapitalize="none" autoCorrect="off" className={inputCls} />
                  <input type="password" value={regPassword} onChange={e => setRegPassword(e.target.value)} placeholder="Password (8+ characters)" className={inputCls} />
                  <input type="password" value={regPasswordConfirm} onChange={e => setRegPasswordConfirm(e.target.value)} placeholder="Confirm password" className={inputCls} />
                </div>

                <div className="flex gap-2 mt-6 mb-6">
                  {(['english', 'pidgin'] as const).map(l => (
                    <button key={l} onClick={() => setLanguage(l)}
                      className={`flex-1 py-3 rounded-2xl text-sm font-medium border transition-colors ${language === l ? 'bg-purple-400 text-white border-purple-300' : 'bg-white/10 border-white/20 text-white/80'}`}>
                      {l === 'english' ? 'English' : 'Pidgin'}
                    </button>
                  ))}
                </div>

                <button onClick={handleRegister} disabled={loading} className={btnCls}>
                  {loading ? 'Creating account…' : 'Create account'}
                </button>

                <div className="mt-6 text-center">
                  <button onClick={() => switchMode('login')} className="text-purple-200 hover:text-white text-sm font-semibold">
                    Already have an account? Log in
                  </button>
                </div>
              </motion.div>
            )}

            {/* 2FA */}
            {step === '2fa' && (
              <motion.div key="2fa" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                className={cardCls + ' p-6 text-center'}>
                <div className={chipCls}>🔐</div>
                <h2 className="text-white text-xl font-semibold mb-1">Two-factor verification</h2>
                <p className="text-white/60 text-sm mb-5">Enter the 6-digit code from your authenticator app</p>
                <input type="password" inputMode="numeric" value={twoFaCode} onChange={e => setTwoFaCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                  placeholder="••••••" maxLength={6}
                  className="w-full bg-transparent border border-white/20 rounded-2xl px-4 py-4 text-white text-2xl font-bold tracking-widest text-center focus:border-purple-300 focus:outline-none mb-4 placeholder:text-white/50" />
                <button onClick={handleTwoFa} disabled={loading || twoFaCode.length < 6} className={btnCls}>
                  {loading ? 'Verifying…' : 'Verify'}
                </button>
                <button onClick={() => { setStep('email'); setTwoFaCode('') }}
                  className="w-full text-white/60 hover:text-white text-sm py-2 mt-2">Back to login</button>
              </motion.div>
            )}

            {/* First-time PIN setup */}
            {step === 'register-pin' && (
              <motion.div key="register-pin" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                className={cardCls + ' p-6'}>
                <div className={chipCls}>✓</div>
                <h2 className="text-white text-xl font-semibold mb-1 text-center">Set your PIN</h2>
                <p className="text-white/60 text-sm mb-5 text-center">Your 6-digit PIN lets you quick-log in and unlock the app securely.</p>
                <input type="password" inputMode="numeric" value={pin} onChange={e => setPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                  placeholder="••••••" maxLength={6}
                  className="w-full bg-transparent border border-white/20 rounded-2xl px-4 py-4 text-white text-2xl font-bold tracking-widest text-center focus:border-purple-300 focus:outline-none mb-5 placeholder:text-white/50" />
                <button onClick={handleSetPin} disabled={loading || pin.length !== 6} className={btnCls}>
                  {loading ? 'Saving…' : 'Save PIN & continue'}
                </button>
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
