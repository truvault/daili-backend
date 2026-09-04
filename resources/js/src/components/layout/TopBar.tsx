// ============================================================
// src/components/layout/TopBar.tsx
// Replaces the old ModeSwitcher. Stable brand + notification
// bell header for the unified shell. The mode toggle is gone —
// savings & business now blend behind Home / More / deep links.
// ============================================================
import React from 'react'
import { NotificationBell } from '../NotificationBell'
import Brand from '../Brand'

export function TopBar() {
  return (
    <div className="fixed top-0 left-0 right-0 z-30 max-w-sm mx-auto">
      <div className="surface-bg/95 backdrop-blur border-b surface-border">
        <div className="flex items-center justify-between px-4 h-16 mx-1">
          <div className="flex items-center gap-2.5">
            <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl bg-surface-elevated">
              <Brand className="h-16 w-16 object-contain" />
            </span>
          </div>
          <div className="surface-card border border-surface-border rounded-2xl shadow-sm">
            <NotificationBell />
          </div>
        </div>
      </div>
    </div>
  )
}
