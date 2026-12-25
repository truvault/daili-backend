import { Moon, Sun } from 'lucide-react'
import { useAuthStore, useUIStore, type UnifiedTab } from '../../store'
import { useThemeStore } from '../../context/ThemeContext'
import { FEATURE_META } from '../../lib/features'
import { NotificationBell } from '../NotificationBell'

const TAB_LABELS: Record<UnifiedTab, string> = {
  home: 'Overview',
  history: 'Transactions',
  pay: 'Pay & send',
  scan: 'Scan',
  inventory: 'Inventory',
  settings: 'Settings',
}

export function DesktopHeader() {
  const { activeTab, activeFeature } = useUIStore()
  const { user } = useAuthStore()
  const theme = useThemeStore((s) => s.theme)
  const toggle = useThemeStore((s) => s.toggle)

  const title = activeFeature ? FEATURE_META[activeFeature]?.label : TAB_LABELS[activeTab]

  const initials = (user?.full_name || 'D')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')

  return (
    <header className="sticky top-0 z-30 hidden h-11 shrink-0 border-b surface-border bg-[var(--surface-card)] lg:block">
      <div className="mx-auto flex h-full w-full max-w-[1440px] items-center justify-between gap-4 px-8">
        <div className="flex items-center gap-2 text-[11px] text-muted">
          <span>Daili</span>
          <span>/</span>
          <span className="font-semibold text-primary">{title}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            onClick={toggle}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-secondary transition hover:bg-surface-hover"
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          <NotificationBell />

          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-purple-400 to-indigo-600 text-[10px] font-bold text-white">
            {initials || 'D'}
          </span>
        </div>
      </div>
    </header>
  )
}

export default DesktopHeader
