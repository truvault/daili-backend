import { useEffect, useRef, useCallback } from 'react'
import { useAuthStore } from '../store'
import { profileApi } from '../services/api'

export function useIdleLock() {
  const { tempLockMinutes, isLocked, setLocked, updateLastActivity } = useAuthStore()
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastApiCallRef = useRef<number>(0)

  const resetTimer = useCallback(() => {
    if (tempLockMinutes === 0) return
    
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }
    
    timeoutRef.current = setTimeout(() => {
      if (tempLockMinutes > 0) {
        setLocked(true)
      }
    }, tempLockMinutes * 60 * 1000)
    
    const now = Date.now()
    if (now - lastApiCallRef.current > 60000) {
      lastApiCallRef.current = now
      profileApi.reportActivity().catch(() => {})
    }
    updateLastActivity()
  }, [tempLockMinutes, setLocked, updateLastActivity])

  const handleActivity = useCallback(() => {
    if (isLocked || tempLockMinutes === 0) return
    resetTimer()
  }, [isLocked, tempLockMinutes, resetTimer])

  useEffect(() => {
    if (tempLockMinutes === 0 || isLocked) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
      return
    }

    resetTimer()

    const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart']
    events.forEach(event => {
      document.addEventListener(event, handleActivity, { passive: true })
    })

    return () => {
      events.forEach(event => {
        document.removeEventListener(event, handleActivity)
      })
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [tempLockMinutes, isLocked, handleActivity, resetTimer])

  return isLocked && tempLockMinutes > 0
}