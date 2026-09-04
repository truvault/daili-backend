// ============================================================
// src/hooks/useDeviceKind.ts
// Detect whether we are on a phone, tablet or desktop/touchless
// device so the app can be gated to phones only.
// ============================================================
import { useState, useEffect } from 'react'

export type DeviceKind = 'phone' | 'tablet' | 'desktop' | 'unknown'

function detect(): DeviceKind {
  if (typeof window === 'undefined') return 'unknown'
  const ua = navigator.userAgent || ''
  const isAndroid = /android/i.test(ua)
  const isIPad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  const isTablet =
    isIPad ||
    (isAndroid && /(tablet|nexus 7|nexus 9|sm-t|gt-p|kindle|silk|kfap|kfau)/i.test(ua)) ||
    (isAndroid && /mobile/i.test(ua) === false)

  const width = window.innerWidth
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  // A small touch screen with a wide-ish portrait width is a tablet.
  const wideTouch = coarse && width >= 700

  if (isTablet || wideTouch) return 'tablet'
  if (coarse && width < 700) return 'phone'
  if (!coarse) return 'desktop'
  return 'unknown'
}

export function useDeviceKind(): DeviceKind {
  const [kind, setKind] = useState<DeviceKind>(detect)

  useEffect(() => {
    const onResize = () => setKind(detect())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return kind
}
