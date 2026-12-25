// ============================================================
// src/components/FeatureGlyph.tsx
// Crisp stroke icons for every feature + financial quick action.
// Shared by the Home grid, quick actions and the FeaturePage hero
// so a feature always carries the same visual identity.
// ============================================================
import React from 'react'

export type GlyphName =
  | 'ledger'
  | 'inventory'
  | 'credit'
  | 'shield'
  | 'insights'
  | 'goals'
  | 'stats'
  | 'history'
  | 'profile'
  | 'sale'
  | 'expense'
  | 'funds'
  | 'transfer'
  | 'save'
  | 'plus'
  | 'export'
  | 'back'
  | 'piggy'
  | 'support'
  | 'phone'
  | 'zap'

const PATHS: Record<GlyphName, React.ReactNode> = {
  ledger: (
    <>
      <path d="M4 5h12a2 2 0 0 1 2 2v12H6a2 2 0 0 1-2-2V5z" />
      <path d="M18 7h2v10a2 2 0 0 1-2 2M7 9h6M7 13h6" />
    </>
  ),
  inventory: (
    <>
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
      <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
    </>
  ),
  credit: (
    <>
      <path d="M5 15V7a3 3 0 0 1 6 0v6" />
      <path d="M11 15v-1a3 3 0 0 1 6 0v4" />
      <path d="M17 18a3 3 0 0 1 0 0M5 19h12M8 10h2" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l7 3v6c0 4.2-3 7.4-7 9-4-1.6-7-4.8-7-9V6l7-3z" />
      <path d="M9 12.5l2 2 4-4.5" />
    </>
  ),
  insights: (
    <>
      <path d="M4 20h16" />
      <path d="M7 16v-5M12 16V7M17 16v-7" />
    </>
  ),
  goals: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  stats: (
    <>
      <path d="M3 20h18" />
      <path d="M6 16l4-4 3 3 6-7" />
      <path d="M19 8h-3m3 0v3" />
    </>
  ),
  history: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20c1.2-3 3.8-4.5 7-4.5s5.8 1.5 7 4.5" />
    </>
  ),
  sale: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.5 12h7M12 8.5v7" />
    </>
  ),
  expense: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 8v8" />
    </>
  ),
  funds: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2.5" />
      <path d="M3 10h18M7 15h3" />
    </>
  ),
  transfer: (
    <>
      <path d="M9 5l-4 4 4 4" />
      <path d="M5 9h11M15 19l4-4-4-4" />
      <path d="M19 15H8" />
    </>
  ),
  save: (
    <>
      <path d="M12 4v9" />
      <path d="M8 10l4 4 4-4" />
      <path d="M5 18h14" />
    </>
  ),
  plus: (
    <>
      <path d="M12 5v14M5 12h14" />
    </>
  ),
  export: (
    <>
      <path d="M12 4v11" />
      <path d="M8 8.5L12 4l4 4.5" />
      <path d="M6 14v4a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-4" />
    </>
  ),
  back: (
    <>
      <path d="M15 5l-7 7 7 7" />
    </>
  ),
  piggy: (
    <>
      <path d="M15 11v.01" />
      <path d="M5.173 8.378a3 3 0 1 1 4.656 -1.377" />
      <path d="M16 4v3.803a6.019 6.019 0 0 1 2.658 3.197h1.341a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-1.342c-.336 .95 -.907 1.8 -1.658 2.473v2.027a1.5 1.5 0 0 1 -3 0v-.583a6.04 6.04 0 0 1 -1 .083h-4a6.04 6.04 0 0 1 -1 -.083v.583a1.5 1.5 0 0 1 -3 0v-2l0 -.027a6 6 0 0 1 4 -10.473h2.5l4.5 -3" />
    </>
  ),
  support: (
    <>
      <path d="M4 12a8 8 0 0 1 16 0v4a3 3 0 0 1-3 3h-2" />
      <path d="M4 12v3a2 2 0 0 0 2 2h1v-6H6a2 2 0 0 0-2 2z" />
      <path d="M20 12v3a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2z" />
      <path d="M12 21h3" />
    </>
  ),
  phone: (
    <>
      <rect x="6.5" y="3" width="11" height="18" rx="2.5" />
      <path d="M10.5 17.5h3" />
      <path d="M9.5 6.5h5" />
    </>
  ),
  zap: (
    <>
      <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
    </>
  ),
}

export function FeatureGlyph({
  name,
  size = 20,
  strokeWidth = 1.6,
  className,
}: {
  name: GlyphName
  size?: number
  strokeWidth?: number
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[name]}
    </svg>
  )
}