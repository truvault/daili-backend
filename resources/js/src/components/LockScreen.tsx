import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useAuthStore } from '../store'
import { profileApi } from '../services/api'
import toast from 'react-hot-toast'
import KeypadInput from './ui/KeypadInput'

export default function LockScreen() {
  const [pin, setPin] = useState('')
  const [loading, setLoading] = useState(false)
  const { user, setLocked, updateLastActivity } = useAuthStore()

  useEffect(() => {
    setPin('')
  }, [])

  const handleUnlock = async () => {
    if (pin.length !== 6) { toast.error('Enter your 6-digit PIN'); return }
    setLoading(true)
    try {
      const { data } = await profileApi.verifyPin(pin)
      if (data.valid) {
        setLocked(false)
        updateLastActivity()
        toast.success('Unlocked!')
      } else {
        toast.error('Wrong PIN')
      }
    } catch {
      toast.error('Could not verify PIN')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-surface-bg z-[100] flex flex-col items-center justify-center px-6">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-16 h-16 bg-purple-400 rounded-2xl flex items-center justify-center mb-6"
      >
        <span className="text-white font-bold text-2xl">D</span>
      </motion.div>
      
      <h1 className="text-primary text-xl font-semibold mb-2">App Locked</h1>
      <p className="text-secondary text-sm mb-8 text-center">Enter your PIN to unlock</p>

      <div className="w-full max-w-xs">
        <KeypadInput
          type="password"
          value={pin}
          onChange={setPin}
          keypadTitle="Enter your PIN"
          layerClass="z-[110]"
          className="w-full bg-surface-elevated text-primary text-2xl font-bold text-center tracking-[0.5em] py-4 rounded-2xl border border-surface-border focus:border-purple-400 focus:outline-none mb-6 placeholder:text-muted"
          placeholder="******"
          maxLength={6}
          onKeyDown={e => e.key === 'Enter' && handleUnlock()}
        />

        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={handleUnlock}
          disabled={loading || pin.length !== 6}
          className="w-full bg-purple-400 disabled:opacity-50 text-white font-semibold rounded-2xl py-4 text-base"
        >
          {loading ? 'Unlocking...' : 'Unlock'}
        </motion.button>
      </div>

      <p className="text-muted text-xs mt-8">Enter PIN to continue</p>
    </div>
  )
}