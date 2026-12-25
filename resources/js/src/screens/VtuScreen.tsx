import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { vtuApi, walletApi, type Transaction, type VtuBiller, type VtuCategory, type VtuProduct } from '../services/api'
import { useAuthStore, useTenantStore, useUIStore } from '../store'
import { FeaturePage } from '../components/layout/FeaturePage'
import { isKycVerified } from '../components/KycGate'
import TelcoLogo from '../components/vtu/TelcoLogo'
import KeypadInput from '../components/ui/KeypadInput'
import {
  CATEGORY_ITEMS,
  ConfirmSheet,
  FailedView,
  IconBolt,
  IconCard,
  IconCheckCircle,
  IconSmartphone,
  IconSpinner,
  IconTv,
  IconWifi,
  IconXCircle,
  IconZap,
  NetworkSelectorSheet,
  PinSheet,
  PlanCard,
  PlanTabs,
  QuickAmountGrid,
  SplitChoice,
  SuccessView,
  VtuCardSkeleton,
  type Plan,
} from '../components/vtu/VtuParts'
import { formatDateTime, formatNaira } from '../utils/format'
import { AppBanner } from '../components/AppBanner'

type UtilityCategory = 'electricity' | 'cable'

const QUICK_AMOUNTS = [100, 200, 500, 1000, 2000, 5000]
const ELECTRIC_AMOUNTS = [
  { amount: 1000, label: 'Quick', bottomText: 'Top-up' },
  { amount: 2000, label: 'Fast', bottomText: 'Payment' },
  { amount: 3000, label: 'Popular', bottomText: 'Choice' },
  { amount: 5000, label: 'Recommended', bottomText: 'Value' },
  { amount: 10000, label: 'Big', bottomText: 'Recharge' },
  { amount: 20000, label: 'Max', bottomText: 'Power' },
]
const PLAN_PAGE_SIZE = 6
const TABS = ['HOT', 'Daily', 'Weekly', 'Monthly', 'SME']
const CABLE_TABS = ['Popular', 'Premium', 'Sports', 'International']

const TAB_KEYWORDS: Record<string, string[]> = {
  HOT: ['hot', 'popular', 'trending', 'sme'],
  Daily: ['daily', '1 day', '1day', 'day'],
  Weekly: ['weekly', '7 day', '7day', 'week'],
  Monthly: ['monthly', '30 day', '30day', 'month'],
  SME: ['sme', 'business', 'corporate'],
}

const CABLE_TAB_KEYWORDS: Record<string, string[]> = {
  Popular: ['padi', 'yanga', 'confam', 'compact', 'lite', 'value', 'basic', 'smart'],
  Premium: ['premium', 'compact plus', 'max', 'asia'],
  Sports: ['sport'],
  International: ['international', 'world', 'global', 'indian', 'french'],
}

const PLAN_LABELS: Record<string, string> = {
  HOT: 'Popular',
  Daily: 'Valid Today',
  Weekly: 'Great Choice',
  Monthly: 'Best Value',
  SME: 'Top Pick',
}

const SERVICE_LABELS: Record<VtuCategory, string> = {
  airtime: 'Airtime',
  data: 'Mobile Data',
  electricity: 'Electricity',
  cable: 'Cable TV',
}

const CATEGORY_ICONS: Record<VtuCategory, React.ReactNode> = {
  airtime: <IconSmartphone size={22} />,
  data: <IconWifi size={22} />,
  electricity: <IconZap size={22} />,
  cable: <IconTv size={22} />,
}

const NETWORK_PREFIXES: Record<string, string[]> = {
  mtn: ['0703', '0704', '0706', '0803', '0806', '0810', '0813', '0814', '0816', '0903', '0906', '0913', '0916'],
  airtel: ['0701', '0708', '0802', '0808', '0812', '0901', '0902', '0904', '0907', '0911', '0912'],
  glo: ['0705', '0805', '0807', '0811', '0815', '0905', '0915'],
  '9mobile': ['0809', '0817', '0818', '0908', '0909'],
  mafab: ['0801'],
}

function detectNetwork(phone: string): string | null {
  const cleaned = phone.replace(/\D/g, '')
  let prefix = ''
  if (cleaned.startsWith('234')) {
    prefix = '0' + cleaned.slice(3, 6)
  } else if (cleaned.startsWith('0')) {
    prefix = cleaned.slice(0, 4)
  } else if (cleaned.length === 10) {
    prefix = '0' + cleaned.slice(0, 3)
  }
  for (const [network, prefixes] of Object.entries(NETWORK_PREFIXES)) {
    if (prefixes.includes(prefix)) return network
  }
  return null
}

function parsePlanName(name: string): { dataSize: string | null; parsedValidity: string | null; planType: string | null } {
  const sizeMatch = name.match(/(\d+(?:\.\d+)?)\s*([MG]B)\b/i)
  const validityMatch = name.match(/(-?\s*\d+\s*(?:hr|day|week|month)s?)/i)
  const typeKeywords = ['sme', 'binge', 'mega', 'social', 'night', 'flexi', 'mobile', 'business', 'corporate', 'jumbo', 'yakata', 'pulse', 'betatalk', 'naira4all']
  const lowerName = name.toLowerCase()
  let planType: string | null = null
  for (const kw of typeKeywords) {
    if (lowerName.includes(kw)) {
      planType = kw.charAt(0).toUpperCase() + kw.slice(1)
      break
    }
  }
  return {
    dataSize: sizeMatch ? `${sizeMatch[1]}${sizeMatch[2].toUpperCase()}` : null,
    parsedValidity: validityMatch ? validityMatch[1].trim() : null,
    planType,
  }
}

function dedupeProducts(items: VtuProduct[]): VtuProduct[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    const key = `${item.slug}|${item.name}|${item.min_kobo}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function toPlans(items: VtuProduct[], kind: 'data' | 'cable'): Plan[] {
  return dedupeProducts(items).map((item, index) => {
    const parsed = parsePlanName(item.name)
    return {
      id: item.slug,
      name: item.name,
      amount: item.min_kobo / 100,
      label: kind === 'data'
        ? (parsed.planType || (index < 2 ? 'Most Popular' : undefined))
        : (parsed.planType || undefined),
      dataSize: kind === 'data' ? (parsed.dataSize || undefined) : undefined,
      parsedValidity: parsed.parsedValidity || undefined,
      planType: parsed.planType || undefined,
    }
  })
}

function matchBiller(billers: VtuBiller[], network: string): VtuBiller | undefined {
  return billers.find((item) => {
    const id = item.slug.toLowerCase()
    const name = item.name.toLowerCase()
    if (network === '9mobile') {
      return id.includes('9mobile') || id.includes('etisalat') || name.includes('9mobile') || name.includes('etisalat')
    }
    return id.includes(network) || name.includes(network)
  })
}

export default function VtuScreen({ mode = 'all' }: { mode?: 'all' | 'telco' | 'utility' } = {}) {
  const { user } = useAuthStore()
  const { openFeature, goHome } = useUIStore()
  const context = useTenantStore((s) => s.context)

  const [view, setView] = useState<'flow' | 'history'>('flow')
  const [category, setCategory] = useState<VtuCategory>(mode === 'utility' ? 'electricity' : 'airtime')
  const [billers, setBillers] = useState<VtuBiller[]>([])
  const [loadingBillers, setLoadingBillers] = useState(true)
  const [biller, setBiller] = useState<VtuBiller | null>(null)
  const [manualNetwork, setManualNetwork] = useState<string | null>(null)
  const [rawProducts, setRawProducts] = useState<VtuProduct[]>([])
  const [products, setProducts] = useState<Plan[]>([])
  const [loadingProducts, setLoadingProducts] = useState(false)
  const [activeTab, setActiveTab] = useState('HOT')
  const [visiblePlanCount, setVisiblePlanCount] = useState(PLAN_PAGE_SIZE)
  const [cableTab, setCableTab] = useState('Popular')
  const [cableVisibleCount, setCableVisibleCount] = useState(PLAN_PAGE_SIZE)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [meterType, setMeterType] = useState<'prepaid' | 'postpaid'>('prepaid')

  const [phone, setPhone] = useState('')
  const [amount, setAmount] = useState<number | null>(null)
  const [customAmount, setCustomAmount] = useState('')
  const [customerNumber, setCustomerNumber] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [customerAddress, setCustomerAddress] = useState('')
  const [customerValid, setCustomerValid] = useState(false)
  const [customerError, setCustomerError] = useState('')
  const [validatingCustomer, setValidatingCustomer] = useState(false)
  const [buyerName, setBuyerName] = useState('')
  const [sellingPrice, setSellingPrice] = useState('')
  const [showNetworkSheet, setShowNetworkSheet] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [showPinSheet, setShowPinSheet] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [receipt, setReceipt] = useState<Transaction | null>(null)
  const [paymentError, setPaymentError] = useState<string | null>(null)
  const [availableBalance, setAvailableBalance] = useState<number | null>(null)
  const [history, setHistory] = useState<Transaction[]>([])
  const [idempotencyKey, setIdempotencyKey] = useState('')

  const autoShownRef = useRef(false)
  const lastTriggerKey = useRef('')

  const kycOk = isKycVerified(user?.kyc_status)
  const isUtility = category === 'electricity' || category === 'cable'
  const phoneDigits = phone.replace(/\D/g, '')
  const customerDigits = customerNumber.replace(/\D/g, '')
  const phoneValid = phoneDigits.length === 11
    ? phoneDigits.startsWith('0')
    : phoneDigits.length === 13
      ? phoneDigits.startsWith('234')
      : phoneDigits.length === 10
  const detectedNetwork = detectNetwork(phoneDigits) || 'airtel'
  const effectiveNetwork = manualNetwork || detectedNetwork
  const meterProduct = useMemo(() => {
    if (category !== 'electricity') return null
    return rawProducts.find((p) => p.slug.toLowerCase().includes(meterType)) || rawProducts[0] || null
  }, [rawProducts, meterType, category])
  const validationProductSlug = category === 'electricity'
    ? meterProduct?.slug || null
    : category === 'cable'
      ? rawProducts[0]?.slug || null
      : null
  const displayAmount = category === 'data' || category === 'cable'
    ? (plan?.amount ?? 0)
    : (amount ?? (parseFloat(customAmount) || 0))
  const sellingNaira = useMemo(() => {
    const value = parseFloat(sellingPrice)
    return Number.isFinite(value) && value > 0 ? value : displayAmount
  }, [sellingPrice, displayAmount])

  const filteredPlans = useMemo(() => {
    if (category === 'cable') {
      const keywords = CABLE_TAB_KEYWORDS[cableTab] || []
      const matched = products.filter((p) => keywords.some((kw) => p.name.toLowerCase().includes(kw)))
      return matched.length ? matched : products
    }
    if (activeTab === 'HOT') return products
    const keywords = TAB_KEYWORDS[activeTab] || []
    return products.filter((p) => keywords.some((kw) => p.name.toLowerCase().includes(kw)))
  }, [products, activeTab, cableTab, category])

  const visiblePlans = filteredPlans.slice(0, category === 'cable' ? cableVisibleCount : visiblePlanCount)
  const hasMore = filteredPlans.length > visiblePlans.length

  const refreshWallet = useCallback(() => {
    walletApi.get()
      .then(({ data }) => setAvailableBalance(data.wallet?.available_balance ?? null))
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    refreshWallet()
  }, [refreshWallet])

  useEffect(() => {
    let active = true
    setLoadingBillers(true)
    setBiller(null)
    setPlan(null)
    setProducts([])
    setRawProducts([])
    setAmount(null)
    setCustomAmount('')
    setCustomerNumber('')
    setCustomerName('')
    setCustomerAddress('')
    setCustomerValid(false)
    setCustomerError('')
    setMeterType('prepaid')
    setActiveTab('HOT')
    setVisiblePlanCount(PLAN_PAGE_SIZE)
    setCableTab('Popular')
    setCableVisibleCount(PLAN_PAGE_SIZE)
    setShowConfirm(false)
    setShowPinSheet(false)
    setReceipt(null)
    setPaymentError(null)
    setIdempotencyKey('')
    autoShownRef.current = false

    vtuApi.billers(category)
      .then(({ data }) => {
        if (!active) return
        setBillers(data.billers || [])
      })
      .catch((e: any) => {
        if (!active) return
        toast.error(e.response?.data?.message || 'Could not load providers')
        setBillers([])
      })
      .finally(() => active && setLoadingBillers(false))

    return () => { active = false }
  }, [category])

  useEffect(() => {
    if (!billers.length || isUtility) return
    const match = matchBiller(billers, effectiveNetwork)
    if (match && match.id !== biller?.id) {
      setBiller(match)
    }
  }, [billers, effectiveNetwork, biller?.id, isUtility])

  useEffect(() => {
    if (category === 'airtime' || !biller) return
    let active = true
    setLoadingProducts(true)
    setPlan(null)

    vtuApi.products(biller.id)
      .then(({ data }) => {
        if (!active) return
        const deduped = dedupeProducts(data.products || [])
        setRawProducts(deduped)
        setProducts(category === 'data' || category === 'cable' ? toPlans(deduped, category) : [])
      })
      .catch((e: any) => {
        if (!active) return
        toast.error(e.response?.data?.message || 'Could not load plans')
        setRawProducts([])
        setProducts([])
      })
      .finally(() => active && setLoadingProducts(false))

    return () => { active = false }
  }, [category, biller])

  useEffect(() => {
    const minLength = category === 'cable' ? 10 : 5
    if (!isUtility || !biller || !validationProductSlug || customerDigits.length < minLength) {
      setCustomerValid(false)
      setCustomerName('')
      setCustomerAddress('')
      setCustomerError('')
      setValidatingCustomer(false)
      return
    }

    let active = true
    const timer = window.setTimeout(async () => {
      setValidatingCustomer(true)
      setCustomerError('')
      try {
        const { data } = await vtuApi.validateCustomer({
          category: category as UtilityCategory,
          biller_id: biller.id,
          product_slug: validationProductSlug,
          customer_reference: customerDigits,
        })
        if (!active) return
        if (data.customer_name || data.customer_number) {
          setCustomerValid(true)
          setCustomerName(data.customer_name || '')
          setCustomerAddress(data.customer_address || '')
          setCustomerError('')
        } else {
          setCustomerValid(false)
          setCustomerName('')
          setCustomerAddress('')
          setCustomerError('Could not verify customer details.')
        }
      } catch (e: any) {
        if (!active) return
        setCustomerValid(false)
        setCustomerName('')
        setCustomerAddress('')
        setCustomerError(e.response?.data?.message || 'Could not verify customer details.')
      } finally {
        if (active) setValidatingCustomer(false)
      }
    }, 600)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [isUtility, category, biller?.id, validationProductSlug, customerDigits])

  const triggerKey = `${category}-${phoneDigits}-${biller?.id ?? ''}-${amount ?? ''}-${customAmount}-${plan?.id ?? ''}-${customerDigits}-${customerValid}`
  useEffect(() => {
    if (triggerKey !== lastTriggerKey.current) {
      autoShownRef.current = false
      lastTriggerKey.current = triggerKey
    }
  }, [triggerKey])

  useEffect(() => {
    if (autoShownRef.current || receipt || paymentError || showPinSheet || view !== 'flow') return
    const ready = category === 'airtime'
      ? phoneValid && !!biller && displayAmount >= 50
      : category === 'data'
        ? phoneValid && !!biller && !!plan
        : category === 'electricity'
          ? !!biller && customerValid && displayAmount >= 500
          : !!biller && customerValid && !!plan
    if (!ready) return
    const timer = window.setTimeout(() => {
      if (!autoShownRef.current) {
        autoShownRef.current = true
        openConfirm()
      }
    }, 300)
    return () => window.clearTimeout(timer)
  }, [phoneValid, biller, displayAmount, plan, category, customerValid, receipt, paymentError, showPinSheet, view])

  useEffect(() => {
    vtuApi.transactions()
      .then(({ data }) => setHistory(data.transactions || []))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (view !== 'history') return
    vtuApi.transactions()
      .then(({ data }) => setHistory(data.transactions || []))
      .catch((e: any) => toast.error(e.response?.data?.message || 'Could not load history'))
  }, [view])

  const openConfirm = () => {
    if (!idempotencyKey) {
      setIdempotencyKey(`vtu-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
    }
    setShowConfirm(true)
  }

  const resetFlow = () => {
    setPhone('')
    setAmount(null)
    setCustomAmount('')
    setCustomerNumber('')
    setCustomerName('')
    setCustomerAddress('')
    setCustomerValid(false)
    setCustomerError('')
    setPlan(null)
    setBuyerName('')
    setSellingPrice('')
    setReceipt(null)
    setPaymentError(null)
    setShowConfirm(false)
    setShowPinSheet(false)
    setIdempotencyKey('')
    autoShownRef.current = false
    setView('flow')
  }

  const changeCategory = (next: VtuCategory) => {
    if (next === category) return
    setCategory(next)
  }

  const submit = async (pin: string) => {
    if (!biller || (!isUtility && !phoneValid) || displayAmount < 1) return
    if (isUtility && !customerValid) return
    setProcessing(true)
    try {
      const { data } = await vtuApi.purchase({
        category,
        biller_id: biller.id,
        product_slug: category === 'data' || category === 'cable'
          ? plan?.id
          : category === 'electricity'
            ? meterProduct?.slug
            : undefined,
        phone_number: isUtility ? customerDigits : phoneDigits,
        customer_reference: isUtility ? customerDigits : undefined,
        customer_name: isUtility ? (customerName || undefined) : undefined,
        customer_address: isUtility ? (customerAddress || undefined) : undefined,
        meter_type: category === 'electricity' ? meterType : undefined,
        subscription_type: category === 'cable' ? cableTab : undefined,
        amount: category === 'airtime' || category === 'electricity' ? displayAmount : undefined,
        selling_price: sellingPrice ? sellingNaira : undefined,
        buyer_name: buyerName.trim() || undefined,
        pin,
        idempotency_key: idempotencyKey,
      })
      setReceipt(data.transaction)
      setShowPinSheet(false)
      setShowConfirm(false)
      setPaymentError(null)
      toast.success(data.message || 'Payment successful')
      refreshWallet()
    } catch (e: any) {
      setShowPinSheet(false)
      setPaymentError(e.response?.data?.message || e.message || 'Payment failed')
    } finally {
      setProcessing(false)
    }
  }

  const recipient = isUtility ? customerDigits : phoneDigits
  const historyToggle = (
    <button
      type="button"
      onClick={() => setView(view === 'history' ? 'flow' : 'history')}
      className="shrink-0 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white active:bg-white/20"
    >
      {view === 'history' ? 'Buy' : 'History'}
    </button>
  )

  return (
    <FeaturePage
      feature={isUtility ? 'bills' : 'vtu'}
      title={isUtility ? 'Pay Bills' : 'Buy Airtime / Data'}
      headerRight={historyToggle}
    >
      <AppBanner className="mx-auto w-full max-w-xl px-4 pt-4 lg:max-w-6xl lg:px-8 lg:pt-6" />
      <div className="mx-auto w-full max-w-xl px-4 pt-3 pb-safe lg:max-w-6xl lg:px-8 lg:pt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-6">
        <div className="lg:col-span-1">
        {!kycOk ? (
          <div className="rounded-2xl surface-card card-soft p-6 text-center">
            <p className="text-3xl">🔒</p>
            <p className="mt-3 text-sm font-semibold text-primary">Verify your identity to continue</p>
            <p className="mt-1 text-xs text-secondary">
              Bill payments need a verified wallet. It only takes a minute.
            </p>
            <button
              type="button"
              onClick={() => openFeature('profile')}
              className="mt-4 w-full rounded-xl bg-purple-400 py-3 text-sm font-semibold text-white active:scale-[0.98] transition"
            >
              Verify identity
            </button>
          </div>
        ) : view === 'history' ? (
          <HistoryView transactions={history} onBuy={() => setView('flow')} />
        ) : paymentError ? (
          <FailedView
            message={paymentError}
            onRetry={() => {
              setPaymentError(null)
              autoShownRef.current = true
              setShowConfirm(true)
            }}
            onContactSupport={() => openFeature('support')}
          />
        ) : receipt ? (
          <SuccessView
            amount={(receipt.amount_kobo ?? 0) / 100}
            service={SERVICE_LABELS[category]}
            provider={biller?.name || effectiveNetwork}
            recipient={recipient}
            reference={receipt.reference || '—'}
            wallet="Naira Wallet"
            completionTime={new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
            onBuyAgain={resetFlow}
            onDone={goHome}
          />
        ) : (
          <>
            <div className="mt-3">
              <SplitChoice
                ariaLabel={isUtility ? 'Utility type' : 'Airtime or data'}
                value={isUtility ? category : (category === 'data' ? 'data' : 'airtime')}
                onChange={(next) => changeCategory(next as VtuCategory)}
                options={isUtility
                  ? [
                      { value: 'electricity', label: 'Electricity', icon: <IconZap size={18} /> },
                      { value: 'cable', label: 'Cable TV', icon: <IconTv size={18} /> },
                    ]
                  : [
                      { value: 'airtime', label: 'Airtime', icon: <IconSmartphone size={18} /> },
                      { value: 'data', label: 'Data', icon: <IconWifi size={18} /> },
                    ]}
              />
            </div>

            {loadingBillers ? (
              <div className="mt-4">
                <VtuCardSkeleton count={2} />
              </div>
            ) : billers.length === 0 ? (
              <div className="mt-4 rounded-2xl surface-card card-soft p-5 text-center">
                <p className="text-sm font-semibold text-primary">Providers unavailable</p>
                <p className="mt-1 text-xs text-secondary">Please try again in a moment.</p>
              </div>
            ) : (
              <section className="mt-4 space-y-4 rounded-2xl border border-surface-border bg-surface-card p-4 card-soft">
                {isUtility ? (
                  <div>
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                      {category === 'electricity' ? 'Electricity provider' : 'Cable provider'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowNetworkSheet(true)}
                      className="flex h-12 w-full items-center gap-3 rounded-2xl border border-surface-border bg-surface-elevated px-3 text-left text-sm font-semibold text-primary"
                    >
                      {biller ? <TelcoLogo provider={biller.slug || biller.name} size={30} /> : <span className="h-8 w-8 rounded-xl bg-purple-50 dark:bg-white/[0.06]" />}
                      <span className="min-w-0 flex-1 truncate">
                        {biller?.name || (category === 'electricity' ? 'Select electricity provider' : 'Select cable provider')}
                      </span>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted" aria-hidden="true">
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </button>
                  </div>
                ) : null}

                {!isUtility && (
                  <div>
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">Phone Number</p>
                    <div className="flex items-center overflow-hidden rounded-2xl border border-surface-border bg-surface-elevated">
                      <button
                        type="button"
                        onClick={() => setShowNetworkSheet(true)}
                        className="flex h-12 items-center gap-1 border-r border-surface-border pl-3 pr-2 active:bg-surface-hover"
                      >
                        <TelcoLogo provider={biller?.slug || effectiveNetwork} size={28} />
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted" aria-hidden="true">
                          <path d="m6 9 6 6 6-6" />
                        </svg>
                      </button>
                      <KeypadInput
                        type="text"
                        value={phone}
                        onChange={(next) => {
                          setPhone(next.replace(/\D/g, '').slice(0, 13))
                          setManualNetwork(null)
                        }}
                        maxLength={13}
                        keypadTitle="Phone number"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="Enter phone number"
                        className="h-12 min-w-0 w-full bg-transparent px-3 text-sm font-semibold text-primary outline-none placeholder:font-medium placeholder:text-muted"
                      />
                      {biller && (
                        <span className="hidden min-w-0 max-w-[38%] truncate pr-3 text-xs font-medium text-secondary sm:block">
                          {biller.name}
                        </span>
                      )}
                    </div>
                    {phoneDigits.length > 0 && !phoneValid && (
                      <p className="mt-1 text-[11px] text-rose-400">Enter a valid Nigerian number</p>
                    )}
                  </div>
                )}

                {category === 'electricity' && (
                  <>
                    <div>
                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">Meter type</p>
                      <SplitChoice
                        ariaLabel="Meter type"
                        value={meterType}
                        onChange={(next) => {
                          setMeterType(next as 'prepaid' | 'postpaid')
                          setCustomerValid(false)
                          setCustomerName('')
                          setCustomerAddress('')
                        }}
                        options={[
                          { value: 'prepaid', label: 'Prepaid', icon: <IconBolt size={18} /> },
                          { value: 'postpaid', label: 'Postpaid', icon: <IconCard size={18} /> },
                        ]}
                      />
                    </div>
                    <div>
                      <label htmlFor="meter-number" className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-muted">
                        Meter number
                      </label>
                      <div className="flex items-center overflow-hidden rounded-2xl border border-surface-border bg-surface-elevated">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center border-r border-surface-border text-muted"><IconBolt size={16} /></div>
                        <KeypadInput
                          id="meter-number"
                          type="text"
                          value={customerNumber}
                          onChange={(next) => {
                            setCustomerNumber(next.replace(/\D/g, '').slice(0, 20))
                            setCustomerValid(false)
                            setCustomerName('')
                            setCustomerAddress('')
                            setCustomerError('')
                          }}
                          maxLength={20}
                          keypadTitle="Meter number"
                          autoComplete="off"
                          spellCheck={false}
                          placeholder="Enter meter number"
                          className="h-12 min-w-0 w-full bg-transparent px-3 text-sm font-semibold text-primary outline-none placeholder:font-medium placeholder:text-muted"
                        />
                        <div className="shrink-0 pr-3 text-purple-500">
                          {validatingCustomer ? <IconSpinner size={18} /> : customerValid ? <IconCheckCircle size={18} className="text-teal-400" /> : customerError ? <IconXCircle size={18} className="text-rose-400" /> : <span className="block h-[18px] w-[18px]" />}
                        </div>
                      </div>
                      {customerName && (
                        <p className="mt-2 rounded-xl bg-teal-50 px-3 py-2 text-xs font-medium text-teal-700 dark:bg-teal-400/10 dark:text-teal-300">
                          {customerName}{customerAddress ? ` - ${customerAddress}` : ''}
                        </p>
                      )}
                      {customerError && <p className="mt-1 text-[11px] text-rose-400">{customerError}</p>}
                    </div>
                    <div>
                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">Amount</p>
                      <QuickAmountGrid
                        amounts={ELECTRIC_AMOUNTS}
                        selected={amount}
                        onSelect={(value) => {
                          setAmount(value)
                          setCustomAmount('')
                          autoShownRef.current = false
                        }}
                        disabled={!customerValid || !biller}
                      />
                      <div className="mt-3 flex items-center overflow-hidden rounded-2xl border border-surface-border bg-surface-elevated">
                        <div className="flex h-12 min-w-12 shrink-0 items-center justify-center border-r border-surface-border px-3 text-sm font-bold text-secondary">₦</div>
                        <KeypadInput
                          type="text"
                          value={customAmount}
                          onChange={(next) => {
                            setCustomAmount(next)
                            setAmount(null)
                            autoShownRef.current = false
                          }}
                          allowDecimal
                          maxLength={9}
                          keypadTitle="Amount"
                          autoComplete="off"
                          placeholder="Enter amount"
                          disabled={!customerValid || !biller}
                          className="h-12 min-w-0 w-full bg-transparent px-3 text-sm font-semibold text-primary outline-none placeholder:font-medium placeholder:text-muted disabled:opacity-50"
                        />
                        {customerValid && parseFloat(customAmount) >= 500 && !showConfirm && (
                          <button
                            type="button"
                            onClick={() => {
                              autoShownRef.current = true
                              openConfirm()
                            }}
                            className="mr-1 h-9 shrink-0 rounded-lg bg-purple-400 px-3 text-xs font-bold text-white"
                          >
                            Pay
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-[10px] text-muted">Minimum: ₦500</p>
                    </div>
                  </>
                )}

                {category === 'cable' && (
                  <>
                    <div>
                      <label htmlFor="smartcard-number" className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-muted">
                        Smartcard / IUC number
                      </label>
                      <div className="flex items-center overflow-hidden rounded-2xl border border-surface-border bg-surface-elevated">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center border-r border-surface-border text-muted"><IconCard size={16} /></div>
                        <KeypadInput
                          id="smartcard-number"
                          type="text"
                          value={customerNumber}
                          onChange={(next) => {
                            setCustomerNumber(next.replace(/\D/g, '').slice(0, 20))
                            setCustomerValid(false)
                            setCustomerName('')
                            setCustomerAddress('')
                            setCustomerError('')
                          }}
                          maxLength={20}
                          keypadTitle="Smartcard / IUC number"
                          autoComplete="off"
                          spellCheck={false}
                          placeholder="Enter smartcard / IUC number"
                          className="h-12 min-w-0 w-full bg-transparent px-3 text-sm font-semibold text-primary outline-none placeholder:font-medium placeholder:text-muted"
                        />
                        <div className="shrink-0 pr-3 text-purple-500">
                          {validatingCustomer ? <IconSpinner size={18} /> : customerValid ? <IconCheckCircle size={18} className="text-teal-400" /> : customerError ? <IconXCircle size={18} className="text-rose-400" /> : <span className="block h-[18px] w-[18px]" />}
                        </div>
                      </div>
                      {customerName && (
                        <p className="mt-2 rounded-xl bg-teal-50 px-3 py-2 text-xs font-medium text-teal-700 dark:bg-teal-400/10 dark:text-teal-300">
                          {customerName}{customerAddress ? ` - ${customerAddress}` : ''}
                        </p>
                      )}
                      {customerError && <p className="mt-1 text-[11px] text-rose-400">{customerError}</p>}
                    </div>
                    <div>
                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">Bouquet / plan</p>
                      {!biller ? (
                        <p className="rounded-xl bg-surface-elevated p-4 text-center text-xs text-muted">Select a provider to see its packages.</p>
                      ) : (
                        <div className="space-y-3">
                          <PlanTabs
                            tabs={CABLE_TABS}
                            activeTab={cableTab}
                            onSelect={(tab) => {
                              setCableTab(tab)
                              setCableVisibleCount(PLAN_PAGE_SIZE)
                            }}
                          />
                          {loadingProducts ? (
                            <VtuCardSkeleton count={2} />
                          ) : filteredPlans.length === 0 ? (
                            <p className="py-4 text-center text-sm text-muted">No packages available for {biller.name}.</p>
                          ) : (
                            <>
                              <div className="grid grid-cols-3 gap-2">
                                {visiblePlans.map((item) => (
                                  <PlanCard
                                    key={item.id}
                                    plan={{ ...item, label: item.label || cableTab }}
                                    selected={plan?.id === item.id}
                                    disabled={!customerValid}
                                    onSelect={(next) => setPlan(next)}
                                  />
                                ))}
                              </div>
                              {hasMore && (
                                <button
                                  type="button"
                                  onClick={() => setCableVisibleCount((count) => count + PLAN_PAGE_SIZE)}
                                  className="w-full py-2.5 text-sm font-semibold text-purple-600 dark:text-purple-300"
                                >
                                  Load more
                                </button>
                              )}
                              {cableVisibleCount > PLAN_PAGE_SIZE && (
                                <button
                                  type="button"
                                  onClick={() => setCableVisibleCount(PLAN_PAGE_SIZE)}
                                  className="w-full py-2.5 text-sm font-semibold text-muted"
                                >
                                  Show Less
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </>
                )}

                {category === 'airtime' ? (
                  <div>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">Amount</p>
                    <QuickAmountGrid
                      amounts={QUICK_AMOUNTS}
                      selected={amount}
                      onSelect={(value) => {
                        setAmount(value)
                        setCustomAmount('')
                        autoShownRef.current = false
                      }}
                      network={effectiveNetwork}
                      disabled={!phoneValid}
                    />
                    <div className="mt-2 flex items-center overflow-hidden rounded-2xl border border-surface-border bg-surface-elevated">
                      <div className="flex h-12 min-w-12 shrink-0 items-center justify-center border-r border-surface-border px-3 text-sm font-bold text-secondary">₦</div>
                      <KeypadInput
                        type="text"
                        value={customAmount}
                        onChange={(next) => {
                          setCustomAmount(next)
                          setAmount(null)
                          autoShownRef.current = false
                        }}
                        allowDecimal
                        maxLength={9}
                        keypadTitle="Amount"
                        autoComplete="off"
                        placeholder="Enter amount"
                        disabled={!phoneValid}
                        className="h-12 min-w-0 w-full bg-transparent px-3 text-sm font-semibold text-primary outline-none placeholder:font-medium placeholder:text-muted disabled:opacity-50"
                      />
                      {phoneValid && parseFloat(customAmount) >= 50 && !showConfirm && (
                        <button
                          type="button"
                          onClick={() => {
                            autoShownRef.current = true
                            openConfirm()
                          }}
                          className="mr-1 h-9 shrink-0 rounded-lg bg-purple-400 px-3 text-xs font-bold text-white"
                        >
                          Pay
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-[10px] text-muted">Minimum: ₦50</p>
                  </div>
                ) : category === 'data' ? (
                  biller ? (
                    <div className="space-y-3">
                      <PlanTabs
                        tabs={TABS}
                        activeTab={activeTab}
                        onSelect={(tab) => {
                          setActiveTab(tab)
                          setVisiblePlanCount(PLAN_PAGE_SIZE)
                        }}
                      />
                      {loadingProducts ? (
                        <VtuCardSkeleton count={2} />
                      ) : filteredPlans.length === 0 ? (
                        <p className="py-4 text-center text-sm text-muted">No plans available for {biller.name}.</p>
                      ) : (
                        <>
                          <div className="grid grid-cols-3 gap-2">
                            {visiblePlans.map((item) => (
                              <PlanCard
                                key={item.id}
                                plan={{ ...item, label: item.label || PLAN_LABELS[activeTab] }}
                                selected={plan?.id === item.id}
                                disabled={!phoneValid}
                                network={effectiveNetwork}
                                onSelect={(next) => {
                                  if (!phoneValid) {
                                    toast.error('Please enter a valid phone number first')
                                    return
                                  }
                                  setPlan(next)
                                  autoShownRef.current = false
                                }}
                              />
                            ))}
                          </div>
                          {hasMore && (
                            <button
                              type="button"
                              onClick={() => setVisiblePlanCount((count) => count + PLAN_PAGE_SIZE)}
                              className="w-full py-2.5 text-sm font-semibold text-purple-600 dark:text-purple-300"
                            >
                              Load more
                            </button>
                          )}
                          {visiblePlanCount > PLAN_PAGE_SIZE && (
                            <button
                              type="button"
                              onClick={() => setVisiblePlanCount(PLAN_PAGE_SIZE)}
                              className="w-full py-2.5 text-sm font-semibold text-muted"
                            >
                              Show Less
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  ) : (
                    <p className="py-4 text-center text-sm text-muted">Select a network to see its data plans.</p>
                  )
                ) : null}

                <details className="rounded-xl bg-surface-elevated px-3 py-2">
                  <summary className="cursor-pointer text-[11px] font-semibold uppercase tracking-wider text-muted">
                    Business record (optional)
                  </summary>
                  <div className="mt-3 space-y-3 pb-1">
                    <div>
                      <label className="text-[11px] text-muted">Customer name</label>
                      <input
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value.slice(0, 120))}
                        placeholder="Who is buying?"
                        className="mt-1 w-full rounded-xl bg-surface-card px-3 py-2.5 text-sm text-primary outline-none placeholder:text-muted"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-muted">Amount charged to customer</label>
                      <div className="mt-1 flex items-center gap-2 rounded-xl bg-surface-card px-3 py-2">
                        <span className="text-sm font-semibold text-primary">₦</span>
                        <KeypadInput
                          value={sellingPrice}
                          onChange={setSellingPrice}
                          allowDecimal
                          maxLength={9}
                          keypadTitle="Amount charged to customer"
                          placeholder={displayAmount ? displayAmount.toFixed(2) : '0.00'}
                          className="w-full bg-transparent text-sm font-semibold text-primary outline-none placeholder:text-muted"
                        />
                      </div>
                      <p className="mt-1 text-[10px] text-muted">
                        Leave blank to record the sale at face value. {context?.business ? 'Saved to your business ledger.' : ''}
                      </p>
                    </div>
                  </div>
                </details>
              </section>
            )}
          </>
        )}
        </div>

        <DesktopVtuAside
          category={category}
          onChangeCategory={changeCategory}
          balance={availableBalance}
          history={history}
          onOpenHistory={() => setView('history')}
        />
      </div>

      <NetworkSelectorSheet
        isOpen={showNetworkSheet}
        onClose={() => setShowNetworkSheet(false)}
        selected={isUtility ? (biller?.id || '') : (biller?.slug || effectiveNetwork)}
        title={isUtility
          ? (category === 'electricity' ? 'Select electricity provider' : 'Select cable provider')
          : 'Select network'}
        billers={billers}
        onSelect={(next) => {
          setBiller(billers.find((b) => b.id === next.id) || billers.find((b) => b.slug === next.slug) || null)
          if (isUtility) {
            setCustomerValid(false)
            setCustomerNumber('')
            setCustomerName('')
            setCustomerAddress('')
            setCustomerError('')
            setPlan(null)
          } else {
            const detected = detectNetwork(phoneDigits) || next.slug
            setManualNetwork(detected)
          }
          setShowConfirm(false)
          autoShownRef.current = false
        }}
      />

      <ConfirmSheet
        isOpen={showConfirm}
        onClose={() => {
          setShowConfirm(false)
          autoShownRef.current = true
        }}
        onConfirm={() => {
          setShowConfirm(false)
          setShowPinSheet(true)
        }}
        service={SERVICE_LABELS[category]}
        provider={biller?.name || (isUtility ? '' : effectiveNetwork)}
        recipient={recipient}
        amount={displayAmount}
        wallet="Naira Wallet"
        walletBalance={availableBalance}
        estimatedDelivery={category === 'cable' ? 'Instant activation' : 'Instant'}
        trustMessage={category === 'electricity'
          ? 'Electricity units are credited instantly after payment.'
          : category === 'cable'
            ? 'Your cable package is activated instantly after payment.'
            : category === 'data'
              ? 'Data bundle activated instantly after payment.'
              : 'Airtime delivered instantly after payment.'}
      />

      <PinSheet
        isOpen={showPinSheet}
        onClose={() => setShowPinSheet(false)}
        onSubmit={submit}
        reason={`Enter PIN to pay for ${SERVICE_LABELS[category].toLowerCase()}`}
        busy={processing}
      />
    </FeaturePage>
  )
}

function HistoryView({ transactions, onBuy }: { transactions: Transaction[]; onBuy: () => void }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-primary">Recent purchases</p>
        <button type="button" onClick={onBuy} className="text-xs font-semibold text-purple-600 dark:text-purple-300">
          Buy bills
        </button>
      </div>
      {transactions.length === 0 ? (
        <div className="rounded-2xl surface-card card-soft p-6 text-center text-sm text-secondary">
          No purchases yet.
        </div>
      ) : (
        transactions.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-3 rounded-2xl surface-card card-soft p-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-primary">{item.description || 'Bill payment'}</p>
              <p className="mt-0.5 text-[11px] text-muted">{formatDateTime(item.created_at)} · {item.status}</p>
            </div>
            <p className="shrink-0 text-sm font-bold text-primary">{formatNaira((item.amount_kobo ?? 0) / 100)}</p>
          </div>
        ))
      )}
    </div>
  )
}

function DesktopVtuAside({
  category,
  onChangeCategory,
  balance,
  history,
  onOpenHistory,
}: {
  category: VtuCategory
  onChangeCategory: (next: VtuCategory) => void
  balance: number
  history: Transaction[]
  onOpenHistory: () => void
}) {
  return (
    <aside className="hidden lg:sticky lg:top-6 lg:block lg:col-span-1 lg:space-y-4">
      <div className="rounded-3xl border border-surface-border bg-surface-card p-5 card-soft">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Available wallet</p>
        <p className="mt-1 text-2xl font-bold tracking-tight text-primary">{formatNaira(balance)}</p>
        <p className="mt-1 text-xs text-muted">Instant settlement from your Naira wallet</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-surface-elevated p-3">
            <p className="text-[10px] uppercase tracking-wider text-muted">Delivery</p>
            <p className="mt-0.5 text-xs font-semibold text-primary">Instant</p>
          </div>
          <div className="rounded-2xl bg-surface-elevated p-3">
            <p className="text-[10px] uppercase tracking-wider text-muted">Channels</p>
            <p className="mt-0.5 text-xs font-semibold text-primary">4 services</p>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-surface-border bg-surface-card p-5 card-soft">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Switch service</p>
        <div className="mt-3 space-y-1.5">
          {CATEGORY_ITEMS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => onChangeCategory(item.value)}
              className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition ${category === item.value ? 'bg-purple-500/10 text-primary' : 'text-secondary hover:bg-surface-elevated'}`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: `${item.color}1f`, color: item.color }}>
                {CATEGORY_ICONS[item.value as VtuCategory]}
              </span>
              <span className="flex-1 text-sm font-semibold">{item.label}</span>
              {category === item.value && <span className="h-2 w-2 rounded-full bg-purple-500" />}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border border-surface-border bg-surface-card p-5 card-soft">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Recent purchases</p>
          <button type="button" onClick={onOpenHistory} className="text-xs font-semibold text-purple-600 dark:text-purple-300">
            View all
          </button>
        </div>
        {history.length === 0 ? (
          <p className="mt-4 text-xs text-muted">Your bill payments will appear here.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {history.slice(0, 4).map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-primary">{item.description || 'Bill payment'}</p>
                  <p className="mt-0.5 text-[10px] text-muted">{formatDateTime(item.created_at)}</p>
                </div>
                <p className="shrink-0 text-xs font-bold text-primary">{formatNaira((item.amount_kobo ?? 0) / 100)}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}
