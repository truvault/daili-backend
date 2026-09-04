// ============================================================
// src/App.tsx
// Unified enterprise shell: stable 4-slot bottom nav.
//   [ History ] [ Pay ]   ⌂ HOME ⌂   [ Settings ]
// Features (savings, business, scan/receive, add sale …) are surfaced
// via Home and deep links — never as nav tabs. Each feature renders
// through the shared FeaturePage shell. Settings lives last (right).
// ============================================================
import React, { lazy, Suspense } from 'react'
import { Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { useAuthStore, useUIStore } from './store'
import { useThemeStore, applyTheme } from './context/ThemeContext'
import { UnifiedNav } from './components/layout/UnifiedNav'
import { TopBar } from './components/layout/TopBar'
import { useIdleLock } from './hooks/useIdleLock'

import LockScreen from './components/LockScreen'
import KycGate from './components/KycGate'
import { MobileOnlyGate } from './components/MobileOnlyGate'

// Landing pages (lazy loaded)
const LandingLayout = lazy(() => import('./landing/components/LandingLayout'))
const LandingPage = lazy(() => import('./landing/pages/LandingPage'))
const BlogIndexPage = lazy(() => import('./landing/pages/BlogIndexPage'))
const BlogPostPage = lazy(() => import('./landing/pages/BlogPostPage'))
const TermsPage = lazy(() => import('./landing/pages/TermsPage'))
const PrivacyPage = lazy(() => import('./landing/pages/PrivacyPage'))
const ProductPolicyPage = lazy(() => import('./landing/pages/ProductPolicyPage'))
const SchoolPage = lazy(() => import('./landing/pages/SchoolPage'))
const SchoolPolicyPage = lazy(() => import('./landing/pages/SchoolPolicyPage'))
const NewsletterPage = lazy(() => import('./landing/pages/NewsletterPage'))
const NotFoundPage = lazy(() => import('./landing/pages/NotFoundPage'))

// Auth
const LoginScreen = lazy(() => import('./screens/LoginScreen'))

// Unified shell screens
const HomeDashboard = lazy(() => import('./screens/HomeDashboard'))
const ActivityScreen = lazy(() => import('./screens/ActivityScreen'))
const ScanScreen = lazy(() => import('./screens/ScanScreen'))
const PayScreen = lazy(() => import('./screens/PayScreen'))

// Existing feature screens, re-hosted behind the shell (deep links / Home).
// ProfileSettings doubles as the Settings tab body.
const ProfileScreen = lazy(() => import('./screens/ProfileSettings'))
const GoalsScreen = lazy(() => import('./screens/OtherScreens').then((m) => ({ default: m.GoalsScreen })))

const LedgerScreen = lazy(() => import('./screens/business/LedgerScreen'))
const InventoryScreen = lazy(() => import('./screens/business/InventoryScreen'))
const CreditScreen = lazy(() => import('./screens/business/CreditScreen'))
const ShieldScreen = lazy(() => import('./screens/business/ShieldScreen'))
const InsightsScreen = lazy(() => import('./screens/business/InsightsScreen'))
const AddSaleScreen = lazy(() => import('./screens/business/AddSaleScreen'))
const AddExpenseScreen = lazy(() => import('./screens/business/AddExpenseScreen'))

const ScreenLoader = () => (
  <div className="flex items-center justify-center h-48">
    <div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
  </div>
)

function LandingRoutes() {
  return (
    <Suspense fallback={<ScreenLoader />}>
      <LandingLayout />
    </Suspense>
  )
}

function AuthRoutes() {
  return (
    <Suspense fallback={<ScreenLoader />}>
      <LoginScreen />
    </Suspense>
  )
}

// Map every deep-linked feature to its screen. This is the registry that lets
// Home cards and notifications open any feature. Adding a new enterprise
// feature later means adding one entry here + a Home card.
const featureScreens: Record<string, React.ComponentType> = {
  profile: ProfileScreen,
  ledger: LedgerScreen,
  inventory: InventoryScreen,
  credit: CreditScreen,
  shield: ShieldScreen,
  insights: InsightsScreen,
  goals: GoalsScreen,
  // Stats was merged into the tabbed Insights page; the deep link redirects
  // there so old links and saved shortcuts keep working.
  stats: InsightsScreen,
  history: ActivityScreen,
  sale: AddSaleScreen,
  expense: AddExpenseScreen,
}

function AppShell() {
  const { activeTab, activeFeature } = useUIStore()
  const showLockScreen = useIdleLock()

  // A deep-linked feature renders full-screen over the shell. The FeaturePage
  // shell supplies the back navigation, so there's no separate overlay header.
  if (activeFeature && featureScreens[activeFeature]) {
    const Feature = featureScreens[activeFeature]
    return (
      <div className="min-h-screen surface-bg text-primary font-sans max-w-sm mx-auto relative">
        <main className="pb-24">
          <Suspense fallback={<ScreenLoader />}>
            <Feature />
          </Suspense>
        </main>
        {showLockScreen && <LockScreen />}
        <UnifiedNav />
      </div>
    )
  }

  const screens: Record<string, React.ReactNode> = {
    home: <HomeDashboard />,
    history: <ActivityScreen />,
    scan: <ScanScreen />,
    pay: <PayScreen />,
    inventory: <InventoryScreen />,
    settings: <ProfileSettingsTab />,
  }

  return (
    <div className="min-h-screen surface-bg text-primary font-sans max-w-sm mx-auto relative">
      <TopBar />
      <main className="pb-28 pt-16">
        <Suspense fallback={<ScreenLoader />}>
          {screens[activeTab] ?? null}
        </Suspense>
      </main>
      {showLockScreen && <LockScreen />}
      <KycGate />
      <UnifiedNav />
    </div>
  )
}

function ProfileSettingsTab() {
  return <ProfileScreen />
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore()
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />
}

function AppLayout() {
  return (
    <Suspense fallback={<ScreenLoader />}>
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    </Suspense>
  )
}

export default function App() {
  const { isAuthenticated } = useAuthStore()
  const theme = useThemeStore((s) => s.theme)

  React.useEffect(() => {
    applyTheme(theme)
  }, [theme])

  React.useEffect(() => {
    if (!isAuthenticated) return
    if (sessionStorage.getItem('daili_push_prompted')) return
    if (typeof Notification === 'undefined' || Notification.permission !== 'default') return
    sessionStorage.setItem('daili_push_prompted', '1')
    let cancelled = false
    const timer = setTimeout(() => {
      if (cancelled) return
      import('./firebase').then(({ requestNotificationPermission }) => requestNotificationPermission())
    }, 8000)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [isAuthenticated])

  return (
    <>
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: theme === 'dark' ? '#1e1e2e' : '#ffffff',
            color: theme === 'dark' ? '#fff' : '#16181d',
            border: `0.5px solid ${theme === 'dark' ? '#2a2a35' : '#e2e4ea'}`,
            borderRadius: '12px',
            fontSize: '13px',
          },
          success: { iconTheme: { primary: '#1D9E75', secondary: '#fff' } },
          error: { iconTheme: { primary: '#D85A30', secondary: '#fff' } },
        }}
      />
      <Suspense fallback={<ScreenLoader />}>
        <Routes>
          <Route path="/" element={<LandingRoutes />}>
            <Route index element={<LandingPage />} />
            <Route path="blog" element={<BlogIndexPage />} />
            <Route path="blog/:slug" element={<BlogPostPage />} />
            <Route path="newsletter" element={<NewsletterPage />} />
            <Route path="terms" element={<TermsPage />} />
            <Route path="data-protection" element={<PrivacyPage />} />
            <Route path="product-policy" element={<ProductPolicyPage />} />
            <Route path="school" element={<SchoolPage />} />
            <Route path="school-policy" element={<SchoolPolicyPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          <Route path="/login" element={<MobileOnlyGate><AuthRoutes /></MobileOnlyGate>} />
          <Route path="/register" element={<MobileOnlyGate><AuthRoutes /></MobileOnlyGate>} />

          <Route path="/app/*" element={<MobileOnlyGate><AppLayout /></MobileOnlyGate>} />
          <Route path="/app" element={<Navigate to="/app/home" replace />} />
        </Routes>
      </Suspense>
    </>
  )
}
