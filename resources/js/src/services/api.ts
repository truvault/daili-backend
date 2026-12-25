import axios from 'axios'
import qs from 'qs'
import { useAuthStore, useTenantStore } from '../store'

// ── Axios instance ─────────────────────────────────────────────────────────
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'https://api.daililife.site/api/v1',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
  transformRequest: [(data) => {
    if (data instanceof FormData) return data
    if (typeof data === 'object' && data !== null)
      return qs.stringify(data, {
        arrayFormat: 'brackets',
        filter: (_prefix, value) => (typeof value === 'boolean' ? Number(value) : value),
      })
    return data
  }],
})

// Attach token - try store first, then localStorage
const getToken = (): string | null => {
  const state = useAuthStore.getState()
  if (state.token) return state.token
  return localStorage.getItem('daili_token')
}

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  const tenant = useTenantStore.getState()
  if (tenant.context?.business?.id) {
    config.headers['X-Business-Id'] = tenant.context.business.id
    if (tenant.context.all_locations) {
      config.headers['X-Location-Id'] = 'all'
    } else if (tenant.context.location?.id) {
      config.headers['X-Location-Id'] = tenant.context.location.id
    }
  }

  return config
})

// Global error handler — redirect to login on 401 only if authenticated
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      const isLoginPage =
        window.location.pathname?.includes('login') || window.location.pathname?.includes('register')
      const { token, isAuthenticated } = useAuthStore.getState()
      const hasToken = !!token || !!localStorage.getItem('daili_token')

      // Only redirect if we have a token (meaning we're authenticated) but got 401.
      // Log out FIRST to wipe the persisted session (isAuthenticated + token), so a
      // stale/expired 401 lands on login instead of bouncing between /login and
      // /app/home forever.
      if (hasToken || isAuthenticated) {
        if (!isLoginPage) {
          useAuthStore.getState().logout()
          window.location.replace('/login')
        }
      }
    }
    return Promise.reject(err)
  }
)

export default api

// ── Types ──────────────────────────────────────────────────────────────────
export interface User {
  id: string
  full_name: string
  phone: string
  email?: string
  bvn?: string
  nin?: string
  date_of_birth?: string | null
  gender?: string | null
  address_line_1?: string | null
  address_line_2?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
  country?: string | null
  preferred_language: 'english' | 'igbo' | 'yoruba' | 'hausa' | 'pidgin'
  kyc_status: 'none' | 'pending' | 'verified' | 'rejected'
  kyc_provider?: string | null
  kyc_level?: string | null
  kyc_rejection_reason?: string | null
  temp_lock_minutes?: number
  avatar_url?: string | null
  is_pin_set?: boolean
  is_support_agent?: boolean
}

export interface Wallet {
  total_balance: number
  saved_amount: number
  available_balance: number
  anchor_inflow?: number
  anchor_outflow?: number
  provider?: string
}

export interface Streak {
  current_streak: number
  longest_streak: number
  last_saved_date: string | null
}

export interface SavingsGoal {
  id: string
  name: string
  target_amount: number
  saved_amount: number
  remaining: number
  progress_percentage: number
  deadline: string | null
  daily_needed: number | null
  status: 'active' | 'completed' | 'paused' | 'cancelled'
  lock_type?: 'soft' | 'hard' | null
  is_locked?: boolean
  is_soft_locked?: boolean
  is_hard_locked?: boolean
  terms_accepted?: boolean
  withdrawal_fee_percent?: number
}

export interface Transaction {
  id: string
  type: 'deposit' | 'withdrawal' | 'save' | 'unsave' | 'auto_save' | 'transfer' | 'reversal' | 'vtu'
  amount_kobo: number
  amount: number
  status: 'pending' | 'completed' | 'failed'
  reference: string
  description: string
  metadata?: Record<string, any> | null
  created_at: string
}

export type VtuCategory = 'airtime' | 'data' | 'electricity' | 'cable'

export interface VtuBiller {
  id: string
  name: string
  slug: string
  category: string
}

export interface VtuProduct {
  id: string
  type: string
  name: string
  slug: string
  price_type: 'Fixed' | 'Range' | string
  min_kobo: number
  max_kobo: number
  currency: string
}

export interface VtuCustomerValidation {
  customer_name: string
  customer_number: string
  customer_address: string
}

export interface VtuPurchase {
  category: VtuCategory
  biller_id: string
  product_slug?: string
  phone_number: string
  customer_reference?: string
  customer_name?: string
  customer_address?: string
  meter_type?: string
  subscription_type?: string
  amount?: number
  selling_price?: number
  buyer_name?: string
  pin: string
  idempotency_key?: string
}

export interface AutoSaveConfig {
  id: string
  daily_amount_kobo: number
  daily_amount: number
  is_active: boolean
  frequency?: 'daily' | 'weekly' | 'monthly'
  next_run_at: string | null
  goal_id: string | null
}

export interface ResolvedUser {
  id: string
  full_name: string
  phone?: string
  email?: string
  avatar_url?: string | null
}

export interface VirtualAccount {
  account_number: string
  account_name: string
  bank_name: string
}

export interface Bank {
  name: string
  code: string
}

export interface ResolvedAccount {
  account_number: string
  account_name: string
  bank_code: string
  bank_name: string
}

export interface BankAccountItem {
  id: string
  bank_name: string
  bank_code?: string | null
  account_number: string
  account_name: string
  is_default: boolean
}

export interface DashboardData {
  user: Pick<User, 'full_name' | 'preferred_language'>
  wallet: Wallet
  streak: Streak | null
  goals: Pick<SavingsGoal, 'id' | 'name' | 'progress_percentage' | 'saved_amount' | 'target_amount'>[]
  recent_transactions: Transaction[]
  auto_save: AutoSaveConfig | null
  virtual_account: VirtualAccount | null
}

// ── Tenancy API ────────────────────────────────────────────────────────────
export interface TenantLocation {
  id: string
  business_id: string
  name: string
  code: string
  address: string | null
  phone: string | null
  is_active: boolean
}

export interface TenantBusiness {
  id: string
  name: string
  slug: string
  business_type: string | null
  currency: string
  timezone: string
  is_active: boolean
  role: string
  is_owner: boolean
  locations: TenantLocation[]
}

export interface TenantContextData {
  business: TenantBusiness | null
  location: TenantLocation | null
  all_locations: boolean
  role: string | null
  permissions: string[]
  can_view_consolidated: boolean
  locations: TenantLocation[]
  businesses: TenantBusiness[]
}

export interface BusinessMember {
  id: string
  business_id: string
  user_id: string
  role: string
  status: 'active' | 'suspended'
  joined_at: string | null
  user: {
    id: string
    full_name: string
    email: string | null
    phone: string | null
    avatar_url: string | null
  } | null
  locations: TenantLocation[]
}

export interface BusinessInvitationItem {
  id: string
  email: string
  role: string
  location_id: string | null
  location_ids: string[]
  expires_at: string | null
  accepted_at: string | null
  created_at: string | null
}

export interface PendingInvitation {
  id: string
  business: { id: string; name: string } | null
  role: string
  location: TenantLocation | null
  expires_at: string | null
}

export interface MemberRoleOption {
  key: string
  label: string
}

export interface ConsolidatedReport {
  report: FinancialReport
  locations: {
    location: { id: string; name: string; code: string | null }
    report: FinancialReport
  }[]
}

export const contextApi = {
  get: () => api.get<TenantContextData>('/auth/context'),
  switch: (data: { business_id: string; location_id?: string | null }) =>
    api.post<TenantContextData>('/auth/context/switch', data),
}

export const locationsApi = {
  list: () => api.get<{ locations: TenantLocation[] }>('/business/locations'),
  create: (data: { name: string; code?: string; address?: string; phone?: string }) =>
    api.post<{ location: TenantLocation }>('/business/locations', data),
  update: (id: string, data: Partial<{ name: string; code: string; address: string; phone: string; is_active: boolean }>) =>
    api.put<{ location: TenantLocation }>(`/business/locations/${id}`, data),
  remove: (id: string) => api.delete<{ message: string }>(`/business/locations/${id}`),
}

export const membersApi = {
  list: () =>
    api.get<{ members: BusinessMember[]; invitations: BusinessInvitationItem[]; roles: MemberRoleOption[] }>('/business/members'),
  invite: (data: { email: string; role: string; location_ids?: string[] }) =>
    api.post<{ invitation: BusinessInvitationItem; token: string; message: string }>('/business/members', data),
  update: (id: string, data: { role?: string; status?: 'active' | 'suspended'; location_ids?: string[] }) =>
    api.put<{ member: BusinessMember }>(`/business/members/${id}`, data),
  remove: (id: string) => api.delete<{ message: string }>(`/business/members/${id}`),
}

export const invitationsApi = {
  pending: () => api.get<{ invitations: PendingInvitation[] }>('/business/invitations/pending'),
  accept: (token: string) =>
    api.post<{ member: BusinessMember; business: { id: string; name: string } }>('/business/invitations/accept', { token }),
}

export interface AuditLogItem {
  id: string
  action: string
  subject_type: string | null
  subject_id: string | null
  location_id: string | null
  actor: { id: string; full_name: string } | null
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  meta: Record<string, unknown> | null
  ip: string | null
  created_at: string | null
}

export const auditApi = {
  list: (params?: { location_id?: string; action?: string }) =>
    api.get<{ logs: AuditLogItem[] }>('/business/audit', { params }),
}

// ── Auth API ───────────────────────────────────────────────────────────────
export const authApi = {
  requestOtp: (email: string, intent?: 'login' | 'registration') =>
    api.post<{ message: string; purpose: string }>('/auth/request-otp', { email, intent }),

  login: (data: { email: string; password?: string; pin?: string }) =>
    api.post<{ token?: string; user?: User; two_factor_required?: boolean; temp_token?: string }>('/auth/login', data),

  verifyOtp: (email: string, code: string, purpose: string) =>
    api.post<{ token?: string; temp_token?: string; user?: User }>('/auth/verify-otp', { email, code, purpose }),

  register: (data: { email: string; password: string; full_name: string; phone: string; pin?: string; pin_confirmation?: string; preferred_language?: string; temp_token: string }) =>
    api.post<{ token: string; user: User }>('/auth/register', data),

  google: (data: { google_id_token: string; full_name?: string }) =>
    api.post<{ token: string; user: User }>('/auth/google', data),

  logout: () => api.post('/auth/logout'),

  setPin: (pin: string) =>
    api.post<{ message: string; user: User }>('/auth/set-pin', { pin }),

  twoFactor: {
    status: () => api.get<{ enabled: boolean }>('/auth/2fa/status'),
    setup: () => api.post<{ secret: string; qr: string; otpauth: string }>('/auth/2fa/setup'),
    enable: (data: { secret: string; code: string }) =>
      api.post<{ message: string; enabled: boolean; recovery_codes: string[] }>('/auth/2fa/enable', data),
    disable: (data: { code: string }) =>
      api.post<{ message: string; enabled: boolean }>('/auth/2fa/disable', data),
    verifyLogin: (data: { temp_token: string; code: string }) =>
      api.post<{ token: string; user: User }>('/auth/2fa/verify-login', data),
  },
}

// ── Dashboard API ──────────────────────────────────────────────────────────
export const dashboardApi = {
  get: () => api.get<DashboardData>('/dashboard'),
  recentActivity: (limit = 30) => api.get<{ activities: ActivityItem[] }>('/activity/recent', { params: { limit } }),
}

export interface ActivityItem {
  id: string
  stream: 'wallet' | 'ledger' | 'inventory' | 'credit'
  type: string
  title: string
  subtitle: string
  amount_kobo: number
  direction: 'in' | 'out' | 'neutral'
  status: string
  feature: string
  location_name: string | null
  origin: string | null
  created_at: string
}

// ── Wallet API ─────────────────────────────────────────────────────────────
export const walletApi = {
  get: () => api.get<{ wallet: Wallet; virtual_account: VirtualAccount | null }>('/wallet'),

  ensureVirtualAccount: () =>
    api.post<{ virtual_account: VirtualAccount }>('/wallet/virtual-account/ensure'),

  banks: () => api.get<{ banks: Bank[] }>('/wallet/banks'),

  save: (amount: number, goalId?: string) =>
    api.post<{ transaction: Transaction; wallet: Wallet; streak: Streak }>('/wallet/save', {
      amount,
      goal_id: goalId,
    }),

  resolve: (account_number: string, bank_code: string, save_beneficiary = false) =>
    api.post<ResolvedAccount>('/wallet/resolve', { account_number, bank_code, save_beneficiary }),

  resolveUser: (recipient: string) =>
    api.post<{ user: ResolvedUser }>('/wallet/resolve-user', { recipient }),

  withdraw: (amount: number, pin: string, options: {
    source: 'wallet' | 'goal'
    goal_id?: string
    account_number: string
    bank_code: string
    account_name: string
    purpose?: string
    terms_accepted?: boolean
    save_beneficiary?: boolean
  }) =>
    api.post<{ transaction: Transaction; message: string }>('/wallet/withdraw', {
      amount,
      pin,
      source: options.source,
      goal_id: options.goal_id,
      account_number: options.account_number,
      bank_code: options.bank_code,
      account_name: options.account_name,
      purpose: options.purpose,
      terms_accepted: options.terms_accepted,
      save_beneficiary: options.save_beneficiary,
    }),

  transfer: (amount: number, pin: string, options: {
    source: 'saved' | 'goal'
    goal_id?: string
  }) =>
    api.post<{ transaction: Transaction; wallet: Wallet; message: string }>('/wallet/transfer', {
      amount,
      pin,
      source: options.source,
      goal_id: options.goal_id,
    }),

  send: (amount: number, pin: string, options: {
    recipient: string
    source: 'wallet' | 'saved' | 'goal'
    goal_id?: string
  }) =>
    api.post<{ transaction: Transaction; wallet: Wallet; message: string }>('/wallet/send', {
      amount,
      pin,
      recipient: options.recipient,
      source: options.source,
      goal_id: options.goal_id,
    }),
}

// ── Goals API ──────────────────────────────────────────────────────────────
export const vtuApi = {
  billers: (category: VtuCategory) =>
    api.get<{ billers: VtuBiller[] }>('/vtu/billers', { params: { category } }),

  products: (billerId: string) =>
    api.get<{ products: VtuProduct[] }>(`/vtu/billers/${encodeURIComponent(billerId)}/products`),

  validateCustomer: (data: {
    category: 'electricity' | 'cable'
    biller_id: string
    product_slug: string
    customer_reference: string
  }) => api.post<VtuCustomerValidation>('/vtu/validate-customer', data),

  transactions: () => api.get<{ transactions: Transaction[] }>('/vtu/transactions'),

  purchase: (data: VtuPurchase) =>
    api.post<{ transaction: Transaction; message: string }>('/vtu/purchase', data),
}

export const goalsApi = {
  list: () => api.get<{ goals: SavingsGoal[] }>('/goals'),

  create: (data: { name: string; target_amount: number; deadline?: string; lock_type?: 'soft' | 'hard' }) =>
    api.post<{ goal: SavingsGoal }>('/goals', data),

  get: (id: string) => api.get<{ goal: SavingsGoal }>(`/goals/${id}`),

  delete: (id: string) => api.delete(`/goals/${id}`),
}

// ── Auto-save API ──────────────────────────────────────────────────────────
export const autoSaveApi = {
  get: () => api.get<{ config: AutoSaveConfig | null }>('/auto-save'),

  update: (data: { daily_amount: number; is_active: boolean; goal_id: string; frequency?: 'daily' | 'weekly' | 'monthly' }) =>
    api.put<{ config: AutoSaveConfig }>('/auto-save', data),
}

// ── Transactions API ───────────────────────────────────────────────────────
export const transactionsApi = {
  list: (type?: string, page = 1) =>
    api.get<{ transactions: Transaction[]; pagination: { current_page: number; last_page: number; total: number } }>(
      '/transactions',
      { params: { type, page } }
    ),
}

// ── Coach API ──────────────────────────────────────────────────────────────
export const coachApi = {
  getMessage: (trigger = 'default') =>
    api.get<{ message: string }>('/coach/message', { params: { trigger } }),
}

// ── Profile API ────────────────────────────────────────────────────────────
export const profileApi = {
  get: () => api.get<{ user: User & { virtual_account: VirtualAccount | null } }>('/profile'),
  update: (data: Partial<Pick<User, 'full_name' | 'preferred_language' | 'email'> & { fcm_token: string }>) =>
    api.put<{ user: User }>('/profile', data),
  uploadAvatar: (file: File) => {
    const form = new FormData()
    form.append('avatar', file)
    return api.post<{ user: User }>('/profile/avatar', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 30000,
    })
  },
  updatePin: (current_pin: string, pin: string, pin_confirmation: string) =>
    api.put('/profile/pin', { current_pin, pin, pin_confirmation }),
  updateTempLock: (temp_lock_minutes: number) =>
    api.put<{ message: string; temp_lock_minutes: number }>('/profile/temp-lock', { temp_lock_minutes }),
  reportActivity: () => api.post('/profile/activity'),
  verifyPin: (pin: string) =>
    api.post<{ valid: boolean }>('/profile/verify-pin', { pin }),

  // KYC
  getKYC: () =>
    api.get<{ user: User; kyc: { status: string; provider?: string | null; level?: string | null; profile_complete: boolean } }>('/profile/kyc'),
  submitKYC: (data: {
    bvn: string
    date_of_birth: string
    gender: string
    address_line_1: string
    address_line_2?: string
    city: string
    state: string
    postal_code?: string
    country?: string
    document_type?: string
    document_number?: string
    document_expiry?: string
  }) => api.put<{ user: User; kyc_status: string; message?: string }>('/profile/kyc', data),
  syncKYC: () => api.post<{ user: User; kyc_status: string }>('/profile/kyc/sync'),

  // Bank accounts
  bankAccounts: {
    list: () => api.get<{ accounts: BankAccountItem[] }>('/profile/bank-accounts'),
    add: (bank_name: string, account_number: string, account_name: string, bank_code?: string) =>
      api.post<{ account: BankAccountItem }>('/profile/bank-accounts', { bank_name, account_number, account_name, bank_code }),
    setDefault: (id: string) =>
      api.put<{ message: string }>(`/profile/bank-accounts/${id}/default`),
    delete: (id: string) =>
      api.delete<{ message: string }>(`/profile/bank-accounts/${id}`),
  },

  // Notifications
  notifications: {
    get: () => api.get<{ preferences: Record<string, boolean> }>('/profile/notifications'),
    update: (preferences: Record<string, boolean>) =>
      api.put<{ message: string }>('/profile/notifications', { preferences }),
  },
}

export interface AppNotification {
  id: string
  type: string
  title: string
  message: string
  data?: Record<string, any>
  is_read: boolean
  read_at: string | null
  created_at: string
}

// ── App Notifications API ───────────────────────────────────────────────
export const notificationsApi = {
  list: () => api.get<{ notifications: AppNotification[] }>('/notifications'),
  markRead: (id: string) => api.put<{ message: string }>(`/notifications/${id}/read`),
  markAllRead: () => api.put<{ message: string }>('/notifications/read-all'),
  unreadCount: () => api.get<{ count: number }>('/notifications/unread-count'),
}

// ── Daily Spending Budget API ───────────────────────────────────────────
export interface BudgetToday {
  spent_kobo: number
  budget_kobo: number
  remaining_kobo: number
  over_budget: boolean
}

export interface BudgetOverview {
  total_spent_kobo: number
  allowance_kobo: number
  delta_kobo: number
  daily_budget_kobo: number
}

export interface BudgetPeriodPoint {
  label: string
  date: string
  spent_kobo: number
  allowance_kobo: number
}

export interface BudgetData {
  daily_budget_kobo: number
  has_budget: boolean
  today: BudgetToday
  overview: BudgetOverview
  period: BudgetPeriodPoint[]
}

export const budgetApi = {
  get: () => api.get<{ budget: BudgetData }>('/budget'),
  set: (dailyAmount: number) =>
    api.put<{ message: string; daily_budget_kobo: number }>('/budget', { daily_amount: dailyAmount }),
}

// ── Business Health API ──────────────────────────────────────────────────
export interface BusinessProfile {
  id: string
  business_name: string
  business_type: string | null
  currency: string
  location: string | null
}

export interface LedgerEntry {
  id: string
  type: 'sale' | 'expense' | 'stock'
  label: string
  amount_kobo: number
  amount: number
  cost_kobo: number | null
  entry_type: 'sale' | 'expense' | 'stock' | 'withdrawal' | null
  quantity: number | null
  unit_price_kobo: number | null
  stock_ref: string | null
  category: string | null
  entry_date: string
  note: string | null
}

export interface LedgerSummary {
  date: string
  sales_kobo: number
  expense_kobo: number
  stock_kobo: number
  cogs_kobo: number
  withdrawals_kobo: number
  revenue_kobo: number
  net_kobo: number
  entries: number
}

export interface InventoryHealth {
  value_kobo: number
  items: number
  turning_count: number
  dead_count: number
  turnover_pct: number
}

export interface MarginSample {
  label: string
  amount_kobo: number
  cost_kobo: number
  margin_kobo: number
}

export interface Debtor {
id: string
name: string
phone: string | null
items: string | null
reference_code: string | null
amount_kobo: number
  balance_kobo: number
  due_date: string | null
  status: 'active' | 'settled'
  is_overdue: boolean
  settled_at: string | null
  reminder_count: number
  last_reminded_at: string | null
  created_at: string
}

export interface LevyReceipt {
  id: string
  reference_code: string
  verification_hash: string | null
  amount_kobo: number | null
  demander: string | null
  location: string | null
  paid_at: string
}

export interface LevyPattern {
  type: 'recurring_demander' | 'hotspot'
  label: string
  location: string | null
  count: number
}

export interface LevyIncident {
  amount_kobo: number
  demander: string | null
  location: string | null
  incident_at: string
  is_anonymous: boolean
}

export interface Insights {
  revenue: number
  expenses: number
  stock: number
  profit: number
  cogs?: number
  gross_profit?: number
  withdrawals?: number
  net_profit?: number
  gross_margin?: number
  inventory?: InventoryHealth
  top_margins?: MarginSample[]
  stock_value_kobo: number
  receivables_kobo: number
  active_debtors: number
  overdue_debtors: number
  cash_flow: { from: string; to: string; label: string; sales: number; expense: number; withdrawals?: number; net: number }[]
}

export interface InventoryItem {
  id: string
  user_id: string
  name: string
  sku: string | null
  unit: string | null
  cost_price: number
  sale_price: number
  quantity: number
  low_stock_threshold: number
  stock_ref: string | null
  created_at: string | null
  updated_at: string | null
  stock_value_kobo: number
  is_low_stock: boolean
  lot_count?: number
}

export interface InventoryLot {
  id: string
  qty_remaining: number
  qty_original: number
  unit_cost_kobo: number
  unit_cost: number
  purchased_at: string | null
  note: string | null
  value_kobo: number
}

export interface InventoryMovementRecord {
  id: string
  type: 'restock' | 'sale' | 'adjustment' | 'opening' | 'stock_out'
  qty_delta: number
  balance_after: number
  unit_cost_kobo: number | null
  unit_price_kobo: number | null
  lot_id: string | null
  note: string | null
  created_at: string | null
}

export interface InventoryDetail {
  item: InventoryItem
  lots: InventoryLot[]
  movements: InventoryMovementRecord[]
}

export interface FinancialReport {
  period: string
  from: string
  to: string
  revenue_kobo: number
  cogs_kobo: number
  gross_profit_kobo: number
  gross_margin: number
  expenses_kobo: number
  net_profit_kobo: number
  withdrawals_kobo: number
  sales_count: number
  units_sold: number
}

export interface InventoryList {
  items: InventoryItem[]
  low_stock_count: number
  out_of_stock_count?: number
  total_value_kobo: number
}

export const businessApi = {
  getProfile: () => api.get<{ profile: BusinessProfile | null }>('/business/profile'),
  saveProfile: (data: Partial<BusinessProfile>) =>
    api.put<{ profile: BusinessProfile }>('/business/profile', data),

  ledger: {
    list: (params?: { type?: string; date?: string; all?: boolean }) =>
      api.get<{ entries: LedgerEntry[]; summary: LedgerSummary }>('/business/ledger', { params }),
    add: (data: { type: string; entry_type?: string; label: string; amount?: number; qty?: number; unit_price?: number; cost?: number; stock_ref?: string; category?: string; note?: string }) =>
      api.post<{ entry: LedgerEntry; summary: LedgerSummary }>('/business/ledger', data),
    remove: (id: string) => api.delete(`/business/ledger/${id}`),
  },

  inventory: {
    list: () => api.get<InventoryList>('/business/inventory'),
    create: (data: { name: string; sku?: string; unit?: string; cost_price: number; sale_price: number; quantity?: number; low_stock_threshold?: number }) =>
      api.post<{ item: InventoryItem }>('/business/inventory', data),
    update: (id: string, data: Partial<{ name: string; sku: string; unit: string; cost_price: number; sale_price: number; quantity: number; low_stock_threshold: number }>) =>
      api.put<{ item: InventoryItem }>(`/business/inventory/${id}`, data),
    remove: (id: string) => api.delete(`/business/inventory/${id}`),
    restock: (id: string, data: { quantity: number; cost_price?: number; note?: string }) =>
      api.post<{ item: InventoryItem }>(`/business/inventory/${id}/restock`, data),
    sell: (id: string, data: { quantity: number; unit_price?: number; note?: string }) =>
      api.post<{ entry: LedgerEntry }>(`/business/inventory/${id}/sell`, data),
    adjust: (id: string, data: { quantity: number; note?: string }) =>
      api.post<{ item: InventoryItem }>(`/business/inventory/${id}/adjust`, data),
    lots: (id: string) =>
      api.get<InventoryDetail>(`/business/inventory/${id}/lots`),
  },

  report: (period: 'today' | 'week' | 'month' | 'year' = 'month') =>
    api.get<{ report: FinancialReport }>('/business/report', { params: { period } }),

  credit: {
    list: () =>
      api.get<{ debtors: Debtor[]; summary: { total_owed_kobo: number; active_count: number; overdue_count: number } }>('/business/credit'),
    add: (data: { name: string; phone?: string; items?: string; amount: number; due_date?: string }) =>
      api.post<{ debtor: Debtor }>('/business/credit', data),
    payment: (id: string, data: { amount: number; note?: string }) =>
      api.post<{ debtor: Debtor; payment: any }>(`/business/credit/${id}/payment`, data),
    remind: (id: string) =>
      api.post<{ debtor: Debtor; template: string }>(`/business/credit/${id}/remind`),
    remove: (id: string) => api.delete(`/business/credit/${id}`),
  },

  shield: {
    list: () =>
      api.get<{ receipts: LevyReceipt[]; incidents: LevyIncident[]; patterns: LevyPattern[] }>('/business/shield'),
    receipt: (data: { amount?: number; demander?: string; location?: string }) =>
      api.post<{ receipt: LevyReceipt }>('/business/shield/receipt', data),
    incident: (data: { amount: number; demander?: string; location?: string }) =>
      api.post<{ incident: LevyIncident }>('/business/shield/incident', data),
  },

  insights: () =>
    api.get<{ insights: Insights }>('/business/insights'),

  consolidatedReport: (period: 'today' | 'week' | 'month' | 'year' = 'month') =>
    api.get<ConsolidatedReport>('/business/reports/consolidated', { params: { period } }),
}

// ── In-app support API ─────────────────────────────────────────────────────
export type SupportStatus = 'open' | 'pending' | 'resolved' | 'closed'
export type SupportPriority = 'low' | 'normal' | 'high' | 'urgent'

export interface SupportAttachment {
  id: string
  ticket_id: string
  message_id: string | null
  original_name: string
  mime_type: string | null
  size: number
  created_at: string | null
}

export interface SupportMessage {
  id: string
  ticket_id: string
  sender_id: string | null
  sender_type: 'user' | 'agent' | 'system'
  sender?: { id: string; full_name: string; is_support_agent?: boolean } | null
  body: string
  is_internal: boolean
  attachments: SupportAttachment[]
  created_at: string | null
}

export interface SupportTicket {
  id: string
  user_id: string
  reference: string
  subject: string
  category: string
  priority: SupportPriority
  status: SupportStatus
  assigned_to: string | null
  last_reply_at: string | null
  closed_at: string | null
  created_at: string | null
  updated_at: string | null
  user?: Pick<User, 'id' | 'full_name' | 'email' | 'phone'> & { kyc_status?: string }
  assignee?: { id: string; full_name: string; email: string | null } | null
  messages?: SupportMessage[]
  latest_message?: SupportMessage | null
  messages_count?: number
  attachments?: SupportAttachment[]
}

function supportForm(fields: Record<string, string | number | boolean | undefined | null>, files: File[] = []) {
  const form = new FormData()
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null) form.append(key, String(value))
  })
  files.forEach((file) => form.append('attachments[]', file))
  return form
}

export const supportApi = {
  list: () => api.get<{ tickets: SupportTicket[] }>('/support/tickets'),

  create: (data: { subject: string; message: string; category?: string; priority?: string }, files: File[] = []) =>
    api.post<{ ticket: SupportTicket }>('/support/tickets', supportForm(data, files), {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    }),

  get: (id: string) => api.get<{ ticket: SupportTicket }>(`/support/tickets/${id}`),

  reply: (id: string, message: string, files: File[] = []) =>
    api.post<{ message: SupportMessage; ticket: SupportTicket }>(
      `/support/tickets/${id}/reply`,
      supportForm({ message }, files),
      { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000 }
    ),

  close: (id: string) => api.post<{ ticket: SupportTicket }>(`/support/tickets/${id}/close`),

  downloadAttachment: (id: string) =>
    api.get<Blob>(`/support/attachments/${id}`, { responseType: 'blob' }),

  agent: {
    list: (params?: { status?: string; search?: string }) =>
      api.get<{ tickets: SupportTicket[] }>('/support/agent/tickets', { params }),

    get: (id: string) => api.get<{ ticket: SupportTicket }>(`/support/agent/tickets/${id}`),

    reply: (id: string, message: string, options?: { internal?: boolean; files?: File[] }) =>
      api.post<{ message: SupportMessage; ticket: SupportTicket }>(
        `/support/agent/tickets/${id}/reply`,
        supportForm({ message, internal: options?.internal ?? false }, options?.files ?? []),
        { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000 }
      ),

    update: (id: string, data: { status?: SupportStatus; priority?: SupportPriority; assigned_to?: string | null }) =>
      api.put<{ ticket: SupportTicket }>(`/support/agent/tickets/${id}`, data),
  },
}
