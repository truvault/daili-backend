// ============================================================
// src/components/layout/UnifiedNav.tsx
// Stable 4-slot bottom nav for the unified enterprise app.
//   [ History ] [ Pay ]   ⌂ HOME ⌂   [ Settings ]
// Home is the large, elevated, round command-center button.
// Every other feature (savings, business, scan/receive, add sale…)
// is surfaced via Home and deep links — never as nav tabs, so the
// nav stays frozen. Settings is intentionally the last slot (right).
// ============================================================
import React from 'react'
import { useUIStore, type UnifiedTab } from '../../store'
import { getTranslation, type Language, type TranslationKey } from '../../i18n/translations'
import { useAuthStore } from '../../store'

const slots: { id: UnifiedTab; icon: (a: boolean) => React.ReactNode }[] = [
  {
    id: 'history',
    icon: (a) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="8.5" stroke={a ? '#7F77DD' : 'var(--text-secondary)'} strokeWidth="1.6" />
        <path d="M12 7.5V12l3 2" stroke={a ? '#7F77DD' : 'var(--text-secondary)'} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'pay',
    icon: (a) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <rect x="2.5" y="5" width="19" height="14" rx="2.5" stroke={a ? '#7F77DD' : 'var(--text-secondary)'} strokeWidth="1.6" />
        <path d="M2.5 9.5h19M6 15h4" stroke={a ? '#7F77DD' : 'var(--text-secondary)'} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'home',
    icon: (a) => (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <path d="M4 11.2 12 4.5l8 6.7V20a1 1 0 0 1-1 1h-4.5v-5.5a1 1 0 0 0-1-1h-3a1 1 0 0 0-1 1V21H5a1 1 0 0 1-1-1v-8.8z" stroke={a ? '#fff' : 'var(--text-secondary)'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'inventory',
    icon: (a) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9z" stroke={a ? '#7F77DD' : 'var(--text-secondary)'} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M3 7.5 12 12l9-4.5M12 12v9" stroke={a ? '#7F77DD' : 'var(--text-secondary)'} strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'settings',
    icon: (a) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <path d="M12 15.5A3.5 3.5 0 1 0 12 8a3.5 3.5 0 0 0 0 7.5z" stroke={a ? '#7F77DD' : 'var(--text-secondary)'} strokeWidth="1.6" />
        <path
          d="M19 13.5v-3l-2-.5a6 6 0 0 0-.65-1.55l1-1.7-2.1-2.1-1.7 1a6 6 0 0 0-1.55-.65L11.5 3h-3l-.55 2.8a6 6 0 0 0-1.5.65l-1.75-1-2.1 2.1 1 1.7a6 6 0 0 0-.65 1.55L.5 10.5v3L3.3 14a6 6 0 0 0 .65 1.5l-1 1.75 2.1 2.1 1.7-1a6 6 0 0 0 1.55.65L8.55 21.5h3l.5-2a6 6 0 0 0 1.6-.65l1.7 1 2.1-2.1-1-1.7a6 6 0 0 0 .65-1.55l1.9-.5z"
          stroke={a ? '#7F77DD' : 'var(--text-secondary)'}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
]

const labels: Record<UnifiedTab, TranslationKey> = {
  home: 'nav_home',
  history: 'nav_history',
  scan: 'nav_scan',
  pay: 'nav_pay',
  inventory: 'nav_inventory',
  settings: 'nav_settings',
}

// Which outer slot is "behind" a deep-linked feature (so the active pill shows).
// Everything lives on Home, except Inventory which has its own tab.
const featureAnchorSlot: Record<string, UnifiedTab> = {
  vtu: 'home',
  goals: 'home',
  stats: 'home',
  profile: 'home',
  ledger: 'home',
  inventory: 'inventory',
  credit: 'home',
  shield: 'home',
  insights: 'home',
  history: 'home',
  sale: 'home',
}

export function UnifiedNav() {
  const { activeTab, activeFeature, setActiveTab, openFeature, goHome } = useUIStore()
  const { user } = useAuthStore()
  const lang = (user?.preferred_language || 'english') as Language
  const t = (key: TranslationKey) => getTranslation(lang, key)

  const isActive = (tab: UnifiedTab) => {
    if (tab === 'home') return activeTab === 'home'
    if (activeFeature) return featureAnchorSlot[activeFeature] === tab
    return activeTab === tab
  }

  const select = (id: UnifiedTab) => {
    if (id === 'home') return goHome()
    if (id === 'inventory') return openFeature('inventory')
    return setActiveTab(id)
  }

  return (
    <>
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 border-t surface-border bg-[var(--surface-bg,#ffffff)]/95 backdrop-blur lg:hidden"
        aria-label="Primary navigation"
      >
        <div className="relative grid grid-cols-5 items-center px-2 pb-safe" style={{ height: 74 }}>
          <span className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-purple-400/30 to-transparent" />
          {slots.map((slot) => {
            const active = isActive(slot.id)
            if (slot.id === 'home') {
              return (
                <button
                  key="home"
                  onClick={goHome}
                  aria-label="Home"
                  aria-current={active ? 'page' : undefined}
                  className="relative -mt-8 flex flex-col items-center justify-center"
                >
                  <span
                    className={`flex h-[58px] w-[58px] items-center justify-center rounded-full transition-all ${
                      active
                        ? 'bg-gradient-to-br from-purple-500 to-indigo-600 ring-4 ring-purple-200 dark:ring-purple-400/25 shadow-[0_6px_20px_rgba(127,119,221,0.35)] dark:shadow-[0_10px_28px_rgba(127,119,221,0.45)]'
                        : 'bg-gradient-to-br from-purple-400 to-indigo-600 shadow-[0_6px_20px_rgba(127,119,221,0.25)] dark:shadow-[0_10px_28px_rgba(127,119,221,0.35)]'
                    }`}
                  >
                    {slot.icon(active)}
                  </span>
                </button>
              )
            }
            return (
              <button
                key={slot.id}
                onClick={() => select(slot.id)}
                aria-current={active ? 'page' : undefined}
                className="relative flex min-h-[56px] min-w-0 items-center justify-center gap-1 px-4 pb-2"
              >
                {active && <span className="absolute top-0 left-1/2 h-0.5 w-7 -translate-x-1/2 rounded-full bg-purple-400" />}
                <span className="flex flex-col items-center gap-0.5">
                  {slot.icon(active)}
                  <span className={`text-[9px] font-medium ${active ? 'text-purple-400' : 'text-muted'}`}>{t(labels[slot.id])}</span>
                </span>
              </button>
            )
          })}
        </div>
      </nav>
    </>
  )
}
