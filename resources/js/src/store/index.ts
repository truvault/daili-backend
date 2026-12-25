import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User, Wallet, Streak, DashboardData, AutoSaveConfig, VirtualAccount, BusinessProfile, TenantContextData } from '../services/api'
import { contextApi } from '../services/api'

// ── Auth store ─────────────────────────────────────────────────────────────
interface AuthState {
  token: string | null
  user: User | null
  isAuthenticated: boolean
  tempLockMinutes: number
  isLocked: boolean
  lastActivityAt: number | null
  preferredLanguage: string
  rememberMe: boolean
  setToken: (token: string) => void
  setUser: (user: User) => void
  setTempLockMinutes: (minutes: number) => void
  setLocked: (locked: boolean) => void
  updateLastActivity: () => void
  setPreferredLanguage: (language: string) => void
  setRememberMe: (remember: boolean) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      isAuthenticated: false,
      tempLockMinutes: 0,
      isLocked: false,
      lastActivityAt: null,
      preferredLanguage: 'english',
      rememberMe: false,

      setToken: (token) => {
        localStorage.setItem('daili_token', token)
        set({ token, isAuthenticated: true })
      },

      setUser: (user) => {
        if (user?.email) {
          localStorage.setItem('daili_last_email', user.email)
        }
        set({ 
          user, 
          tempLockMinutes: (user as any).temp_lock_minutes || 0,
          preferredLanguage: (user as any).preferred_language || 'english'
        })
      },

      setTempLockMinutes: (minutes) => set({ tempLockMinutes: minutes }),

      setLocked: (locked) => set({ isLocked: locked }),

      updateLastActivity: () => {
        const { tempLockMinutes } = get()
        if (tempLockMinutes > 0) {
          set({ lastActivityAt: Date.now() })
        }
      },

      setPreferredLanguage: (language) => set({ preferredLanguage: language }),

      setRememberMe: (remember) => {
        set({ rememberMe: remember })
        if (remember) {
          localStorage.setItem('daili_remember', 'true')
        } else {
          localStorage.removeItem('daili_remember')
        }
      },

      logout: () => {
        localStorage.removeItem('daili_token')
        localStorage.removeItem('daili_remember')
        set({ token: null, user: null, isAuthenticated: false, isLocked: false, lastActivityAt: null, rememberMe: false })
        useBusinessStore.getState().reset()
        useTenantStore.getState().reset()
      },
    }),
    { name: 'daili-auth', partialize: (s) => ({ token: s.token, user: s.user, isAuthenticated: s.isAuthenticated, tempLockMinutes: s.tempLockMinutes, lastActivityAt: s.lastActivityAt, preferredLanguage: s.preferredLanguage, rememberMe: s.rememberMe }) }
  )
)

// ── Dashboard / wallet store ───────────────────────────────────────────────
interface DashboardState {
  wallet: Wallet | null
  streak: Streak | null
  goals: any[]
  autoSave: AutoSaveConfig | null
  virtualAccount: VirtualAccount | null
  isLoading: boolean
  lastFetchedAt: number | null
  setDashboard: (data: DashboardData) => void
  updateWallet: (wallet: Wallet) => void
  updateStreak: (streak: Streak) => void
  updateGoals: (goals: any[]) => void
  setLoading: (v: boolean) => void
}

export const useDashboardStore = create<DashboardState>((set) => ({
  wallet: null,
  streak: null,
  goals: [],
  autoSave: null,
  virtualAccount: null,
  isLoading: false,
  lastFetchedAt: null,

  setDashboard: (data) =>
    set({
      wallet: data.wallet,
      streak: data.streak,
      goals: data.goals || [],
      autoSave: data.auto_save,
      virtualAccount: data.virtual_account,
      lastFetchedAt: Date.now(),
    }),

  updateWallet: (wallet) => set({ wallet }),
  updateStreak: (streak) => set({ streak }),
  updateGoals: (goals) => set({ goals }),
  setLoading: (v) => set({ isLoading: v }),
}))

// ── UI store ───────────────────────────────────────────────────────────────
// Unified enterprise app: a stable 5-slot bottom nav (Home centered FAB).
// Savings + Business are FEATURES surfaced via Home cards / notification
// deep links — they are never nav tabs. Adding a feature never changes the nav.
export type UnifiedTab = 'home' | 'history' | 'scan' | 'pay' | 'inventory' | 'settings'

// Feature surfaces re-hosted from the old Savings/Business apps. Each maps to
// an existing screen and is reachable by deep link from Home / Settings /
// notifications (rendered as overlay pages while the Home tab stays active).
export type FeatureKey =
  | 'vtu'
  | 'bills'
  | 'goals'
  | 'stats'
  | 'profile'
  | 'ledger'
  | 'inventory'
  | 'credit'
  | 'shield'
  | 'insights'
  | 'history'
  | 'sale'
  | 'expense'
  | 'expenses'
  | 'locations'
  | 'team'
  | 'activity'
  | 'support'
  | 'support-inbox'

interface UIState {
  activeTab: UnifiedTab
  activeFeature: FeatureKey | null
  // Optional pre-selected inventory item when opening the 'sale' feature
  // (e.g. from an Inventory "Sell" action) so AddSale can start pre-filled.
  saleItemId: string | null
  setActiveTab: (tab: UnifiedTab) => void
  openFeature: (feature: FeatureKey, saleItemId?: string) => void
  goHome: () => void
}

export const useUIStore = create<UIState>((set) => ({
  activeTab: 'home',
  activeFeature: null,
  saleItemId: null,
  // Opening a feature keeps the Home tab active (everything lives on Home) but
  // renders the feature's screen as an overlay page inside the shell.
  openFeature: (feature, saleItemId) => set({ activeFeature: feature, activeTab: 'home', saleItemId: saleItemId ?? null }),
  goHome: () => set({ activeTab: 'home', activeFeature: null, saleItemId: null }),
  setActiveTab: (tab) => set({ activeTab: tab, activeFeature: null, saleItemId: null }),
}))

// ── Business profile store ────────────────────────────────────────────────
interface BusinessState {
  profile: BusinessProfile | null
  loaded: boolean
  setProfile: (profile: BusinessProfile | null) => void
  reset: () => void
}

export const useBusinessStore = create<BusinessState>((set) => ({
  profile: null,
  loaded: false,
  setProfile: (profile) => set({ profile, loaded: true }),
  reset: () => set({ profile: null, loaded: false }),
}))

// ── Tenant context store ──────────────────────────────────────────────────
interface TenantState {
  context: TenantContextData | null
  loaded: boolean
  loading: boolean
  error: string | null
  loadContext: () => Promise<void>
  switchContext: (businessId: string, locationId?: string | null) => Promise<void>
  can: (permission: string) => boolean
  reset: () => void
}

export const useTenantStore = create<TenantState>((set, get) => ({
  context: null,
  loaded: false,
  loading: false,
  error: null,

  loadContext: async () => {
    if (get().loading) return
    set({ loading: true, error: null })
    try {
      const { data } = await contextApi.get()
      set({ context: data, loaded: true, loading: false })
    } catch (e: any) {
      set({
        loading: false,
        loaded: true,
        error: e?.response?.data?.message || 'Could not load business context',
      })
    }
  },

  switchContext: async (businessId, locationId) => {
    const { data } = await contextApi.switch({
      business_id: businessId,
      location_id: locationId === null ? 'all' : locationId ?? undefined,
    })
    set({ context: data, loaded: true, error: null })
  },

  can: (permission) => get().context?.permissions.includes(permission) ?? false,

  reset: () => set({ context: null, loaded: false, loading: false, error: null }),
}))
