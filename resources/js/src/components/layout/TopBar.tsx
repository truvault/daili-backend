// ============================================================
// src/components/layout/TopBar.tsx
// Replaces the old ModeSwitcher. Stable brand + notification
// bell header for the unified shell. The mode toggle is gone —
// savings & business now blend behind Home / More / deep links.
// ============================================================
import React from 'react'
import { NotificationBell } from '../NotificationBell'
import Brand from '../Brand'
import { useThemeStore } from '../../context/ThemeContext'
import { TenantSwitcher } from '../tenancy/TenantSwitcher'

export function TopBar() {
  const theme = useThemeStore((s) => s.theme)
  const toggle = useThemeStore((s) => s.toggle)

  return (
    <div className="fixed top-0 left-0 right-0 z-30 lg:hidden">
      <div className="surface-bg/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-2 px-3 sm:px-4 lg:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Brand className="h-7 w-auto shrink-0 object-contain sm:h-8" />
            <TenantSwitcher />
          </div>
          <div className="shrink-0 surface-card rounded-2xl card-soft-sm">
            <div className="flex items-center">
              <button
                onClick={toggle}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                className="p-2 rounded-full hover:bg-surface-hover text-secondary"
              >
                {theme === 'dark' ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                  </svg>
                )}
              </button>
              <NotificationBell />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
