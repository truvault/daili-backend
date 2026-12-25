import {
  Home,
  Clock3,
  CreditCard,
  Package,
  Settings,
  Smartphone,
  BookOpen,
  Users,
  BarChart3,
  PiggyBank,
  LifeBuoy,
  ReceiptText,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react'
import { useAuthStore, useUIStore, useTenantStore, type FeatureKey, type UnifiedTab } from '../../store'
import Brand from '../Brand'
import { TenantSwitcher } from '../tenancy/TenantSwitcher'

type NavItem = {
  id: UnifiedTab | FeatureKey
  label: string
  icon: LucideIcon
  kind: 'tab' | 'feature'
  tab?: UnifiedTab
}

const workspace: NavItem[] = [
  { id: 'home', label: 'Overview', icon: Home, kind: 'tab', tab: 'home' },
  { id: 'history', label: 'Transactions', icon: Clock3, kind: 'tab', tab: 'history' },
  { id: 'pay', label: 'Pay & send', icon: CreditCard, kind: 'tab', tab: 'pay' },
  { id: 'ledger', label: 'Cashbook', icon: BookOpen, kind: 'feature' },
  { id: 'expenses', label: 'Expenses', icon: ReceiptText, kind: 'feature' },
  { id: 'inventory', label: 'Inventory', icon: Package, kind: 'feature' },
  { id: 'credit', label: 'Credit Book', icon: Users, kind: 'feature' },
  { id: 'insights', label: 'Performance', icon: BarChart3, kind: 'feature' },
]

const account: NavItem[] = [
  { id: 'vtu', label: 'Pay Bills', icon: Smartphone, kind: 'feature' },
  { id: 'goals', label: 'Savings Goals', icon: PiggyBank, kind: 'feature' },
  { id: 'support', label: 'Support', icon: LifeBuoy, kind: 'feature' },
  { id: 'settings', label: 'Settings', icon: Settings, kind: 'tab', tab: 'settings' },
]

export function DesktopSidebar() {
  const { user } = useAuthStore()
  const { activeTab, activeFeature, setActiveTab, openFeature, goHome } = useUIStore()
  const context = useTenantStore((s) => s.context)

  const isActive = (item: NavItem) => {
    if (item.id === 'home') return activeTab === 'home' && !activeFeature
    if (item.kind === 'feature') return activeFeature === item.id
    return activeTab === item.tab && !activeFeature
  }

  const select = (item: NavItem) => {
    if (item.id === 'home') return goHome()
    if (item.kind === 'feature') return openFeature(item.id as FeatureKey)
    return setActiveTab(item.tab as UnifiedTab)
  }

  const initials = (user?.full_name || 'D')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')

  const renderGroup = (label: string, items: NavItem[]) => (
    <div className="mt-5 first:mt-0">
      <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
      <div className="space-y-0.5">
        {items.map((item) => {
          const active = isActive(item)
          const Icon = item.icon
          return (
            <button
              key={item.id}
              onClick={() => select(item)}
              className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                active
                  ? 'bg-purple-400/12 text-purple-600 dark:text-purple-200'
                  : 'text-secondary hover:bg-surface-hover hover:text-primary'
              }`}
            >
              <Icon size={17} strokeWidth={active ? 2.1 : 1.8} />
              <span className="flex-1 text-left">{item.label}</span>
              {active ? (
                <span className="h-1.5 w-1.5 rounded-full bg-purple-400" />
              ) : (
                <ChevronRight size={13} className="opacity-0 transition group-hover:opacity-50" />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r surface-border bg-[var(--surface-card)] lg:flex">
      <div className="flex h-14 shrink-0 items-center gap-3 border-b surface-border px-5">
        <Brand className="h-8 w-auto" />
        <span className="rounded-md bg-purple-400/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-200">
          Business
        </span>
      </div>

      <div className="px-3 pt-3">
        <TenantSwitcher />
      </div>

      <nav className="mt-4 flex-1 overflow-y-auto px-2 pb-4" aria-label="Desktop navigation">
        {renderGroup('Workspace', workspace)}
        {renderGroup('Account', account)}
      </nav>

      <div className="shrink-0 border-t surface-border p-3">
        <button
          onClick={() => openFeature('profile')}
          className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition hover:bg-surface-hover"
        >
          {user?.avatar_url ? (
            <img src={user.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-purple-400 to-indigo-600 text-[11px] font-bold text-white">
              {initials || 'D'}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-semibold text-primary">{user?.full_name || 'Daili user'}</span>
            <span className="block truncate text-[10px] text-muted">
              {context?.business?.name || 'Personal workspace'}
            </span>
          </span>
        </button>
      </div>
    </aside>
  )
}

export default DesktopSidebar
