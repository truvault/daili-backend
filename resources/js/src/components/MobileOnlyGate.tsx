// ============================================================
// src/components/MobileOnlyGate.tsx
// Blocks tablet/desktop from the app + auth screens. Shows a
// friendly "open on your phone" page instead.
// ============================================================
import React from 'react'
import { useDeviceKind } from '../hooks/useDeviceKind'

export function MobileOnlyGate({ children }: { children: React.ReactNode }) {
  const kind = useDeviceKind()

  if (kind === 'phone') {
    return <>{children}</>
  }

  const headings: Record<string, string> = {
    tablet: 'DAILI is for phones',
    desktop: 'Open DAILI on your phone',
  }

  return (
    <div className="min-h-screen surface-bg text-primary font-sans flex flex-col items-center justify-center px-8 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 text-white text-3xl shadow-lg mb-5">📱</div>
      <h1 className="text-xl font-semibold mb-2">{headings[kind] ?? 'DAILI is for phones'}</h1>
      <p className="text-muted text-sm max-w-xs leading-relaxed">
        DAILI is a mobile-only app. Please open it on your phone to save, track your business and access your wallet.
      </p>
    </div>
  )
}
