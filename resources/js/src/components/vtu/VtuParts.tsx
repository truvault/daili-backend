import React, { useState } from 'react'
import TelcoLogo from './TelcoLogo'
import { formatNaira } from '../../utils/format'
import OptionDrawer from '../ui/OptionDrawer'

export function IconSmartphone({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="2" width="14" height="20" rx="2" />
      <path d="M12 18h.01" />
    </svg>
  )
}

export function IconWifi({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.55a11 11 0 0 1 14.08 0" />
      <path d="M1.42 9a16 16 0 0 1 21.16 0" />
      <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
      <path d="M12 20h.01" />
    </svg>
  )
}

export function IconZap({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z" />
    </svg>
  )
}

export function IconTv({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="7" width="20" height="15" rx="2" />
      <path d="m17 2-5 5-5-5" />
    </svg>
  )
}

export function IconBolt({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2v4M8 6h8l3 6-7 10-7-10 3-6Z" />
    </svg>
  )
}

export function IconCard({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20" />
    </svg>
  )
}

export function IconCheckCircle({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}

export function IconXCircle({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="m15 9-6 6M9 9l6 6" />
    </svg>
  )
}

export function IconSpinner({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="animate-spin" aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  )
}

function IconChevronDown({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

function IconCheck({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}

function IconClose({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  )
}

function IconClock({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </svg>
  )
}

function IconShield({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}

function IconRefresh({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12a9 9 0 0 1 15.36-6.36L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-15.36 6.36L3 16" />
      <path d="M3 21v-5h5" />
    </svg>
  )
}

function IconArrowRight({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

const LEFT_CLIP = 'polygon(0 0, 51% 0, 49% 100%, 0 100%)'
const RIGHT_CLIP = 'polygon(52% 0, 100% 0, 100% 100%, 50% 100%)'
const DIVIDER_CLIP = 'polygon(51% 0, 52% 0, 50% 100%, 49% 100%)'

export function SplitChoice({
  options,
  value,
  onChange,
  ariaLabel = 'Choose an option',
}: {
  options: readonly [
    { value: string; label: string; icon: React.ReactNode },
    { value: string; label: string; icon: React.ReactNode },
  ]
  value: string
  onChange: (value: string) => void
  ariaLabel?: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="relative h-16 w-full overflow-hidden rounded-2xl border border-surface-border bg-surface-card card-soft-sm"
    >
      {options.map((option, index) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            style={{ clipPath: index === 0 ? LEFT_CLIP : RIGHT_CLIP }}
            className={`absolute inset-0 flex h-full items-center gap-2.5 text-sm font-bold transition-colors ${index === 0 ? 'justify-start pl-5 pr-[54%]' : 'justify-end pl-[54%] pr-5'} ${
              active
                ? 'bg-purple-50 text-purple-700 dark:bg-purple-400/15 dark:text-purple-200'
                : 'text-secondary hover:bg-surface-elevated'
            }`}
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                active
                  ? 'bg-purple-400 text-white'
                  : 'bg-purple-50 text-purple-600 dark:bg-white/[0.06] dark:text-purple-200'
              }`}
            >
              {option.icon}
            </span>
            <span className="min-w-0 truncate">{option.label}</span>
          </button>
        )
      })}
      <span
        aria-hidden="true"
        style={{ clipPath: DIVIDER_CLIP }}
        className="pointer-events-none absolute inset-0 bg-surface-border dark:bg-white/25"
      />
    </div>
  )
}

export function CategoryCard({
  label,
  icon,
  color,
  selected,
  onSelect,
}: {
  label: string
  icon: React.ReactNode
  color: string
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex flex-col items-center justify-center gap-2 rounded-2xl border p-4 transition-all active:scale-[0.97] ${
        selected
          ? 'border-purple-400 bg-purple-50 dark:bg-purple-400/10'
          : 'border-surface-border bg-surface-card hover:bg-surface-elevated'
      }`}
      style={selected ? { borderColor: color, boxShadow: `0 4px 14px ${color}22` } : undefined}
    >
      <span
        className="flex h-11 w-11 items-center justify-center rounded-xl"
        style={{ background: `${color}1A`, color }}
      >
        {icon}
      </span>
      <span className="text-xs font-bold text-primary">{label}</span>
    </button>
  )
}

export const CATEGORY_ITEMS = [
  { value: 'airtime', label: 'Airtime', color: '#7F77DD' },
  { value: 'data', label: 'Data', color: '#0EA5E9' },
  { value: 'electricity', label: 'Electricity', color: '#F59E0B' },
  { value: 'cable', label: 'Cable TV', color: '#EC4899' },
] as const

export const NETWORK_TINTS: Record<string, string> = {
  mtn: '#FFCB05',
  airtel: '#E40000',
  glo: '#00B140',
  '9mobile': '#006B54',
}

export interface QuickAmountOption {
  amount: number
  label?: string
  bottomText?: string
}

export function QuickAmountGrid({
  amounts,
  selected,
  onSelect,
  network,
  disabled = false,
}: {
  amounts: (number | QuickAmountOption)[]
  selected: number | null
  onSelect: (amount: number) => void
  network?: string | null
  disabled?: boolean
}) {
  const tint = network ? NETWORK_TINTS[network.toLowerCase()] : null

  return (
    <div className="relative grid grid-cols-3 gap-2">
      {amounts.map((entry) => {
        const item: QuickAmountOption = typeof entry === 'number' ? { amount: entry } : entry
        const amt = item.amount
        const isSelected = selected === amt
        return (
          <button
            key={amt}
            type="button"
            disabled={disabled}
            onClick={() => !disabled && onSelect(amt)}
            className={`relative flex min-h-[3.5rem] flex-col items-center justify-center rounded-xl border px-2 py-3 text-center transition-all ${
              isSelected ? 'border-purple-400' : 'border-surface-border bg-surface-card dark:bg-white/[0.04] hover:bg-surface-elevated'
            } ${disabled ? 'cursor-not-allowed opacity-50' : 'active:scale-[0.97]'}`}
            style={{
              background: isSelected
                ? tint
                  ? `linear-gradient(135deg, ${tint}18 0%, ${tint}08 100%)`
                  : 'linear-gradient(135deg, rgba(127,119,221,0.12) 0%, rgba(127,119,221,0.04) 100%)'
                : undefined,
              borderColor: isSelected ? tint || '#7F77DD' : undefined,
              boxShadow: isSelected ? `0 4px 12px ${tint || '#7F77DD'}22` : undefined,
            }}
          >
            {item.label && (
              <span className="text-[9px] font-semibold uppercase tracking-wide text-muted">{item.label}</span>
            )}
            <span className={`text-sm font-bold ${isSelected ? 'text-purple-700 dark:text-purple-200' : 'text-primary'}`}>
              ₦{amt.toLocaleString('en-NG')}
            </span>
            {item.bottomText && (
              <span className="text-[9px] font-medium text-muted">{item.bottomText}</span>
            )}
            {isSelected && !disabled && (
              <span
                className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full text-white"
                style={{ background: tint || '#7F77DD' }}
              >
                <IconCheck size={10} />
              </span>
            )}
          </button>
        )
      })}
      {disabled && <div className="pointer-events-none absolute inset-0 z-10 rounded-xl bg-white/50 dark:bg-black/20" />}
    </div>
  )
}

const NETWORK_GRADIENTS: Record<string, string> = {
  mtn: 'linear-gradient(135deg, #FFD700 0%, #FFC107 40%, #FF9800 100%)',
  airtel: 'linear-gradient(135deg, #FF6B6B 0%, #ED1C24 40%, #C41E3A 100%)',
  glo: 'linear-gradient(135deg, #66BB6A 0%, #44B52B 40%, #2E7D32 100%)',
  '9mobile': 'linear-gradient(135deg, #616161 0%, #424242 40%, #212121 100%)',
}

const NETWORK_TEXT_COLORS: Record<string, string> = {
  mtn: '#1A1A1A',
  airtel: '#FFFFFF',
  glo: '#FFFFFF',
  '9mobile': '#FFFFFF',
}

const NETWORK_LABEL_COLORS: Record<string, string> = {
  mtn: 'rgba(0,0,0,0.15)',
  airtel: 'rgba(255,255,255,0.2)',
  glo: 'rgba(255,255,255,0.2)',
  '9mobile': 'rgba(255,255,255,0.2)',
}

export interface Plan {
  id: string
  name: string
  amount: number
  label?: string
  tag?: string
  dataSize?: string
  parsedValidity?: string
  planType?: string
}

export function PlanCard({
  plan,
  selected,
  onSelect,
  disabled,
  network,
}: {
  plan: Plan
  selected: boolean
  onSelect: (plan: Plan) => void
  disabled?: boolean
  network?: string | null
}) {
  const heroText = plan.dataSize || plan.name
  const displayValidity = plan.parsedValidity || undefined
  const displayTag = plan.planType || plan.label || plan.tag || null
  const netKey = (network || plan.name).toLowerCase()
  const key = netKey.includes('mtn')
    ? 'mtn'
    : netKey.includes('airtel')
      ? 'airtel'
      : netKey.includes('glo')
        ? 'glo'
        : netKey.includes('9mobile') || netKey.includes('etisalat')
          ? '9mobile'
          : null
  const gradient = key ? NETWORK_GRADIENTS[key] : null
  const textColor = key ? NETWORK_TEXT_COLORS[key] : undefined
  const labelBg = key ? NETWORK_LABEL_COLORS[key] : undefined
  const onGradient = Boolean(selected && gradient)

  return (
    <button
      type="button"
      data-testid="plan-card"
      disabled={disabled}
      onClick={() => !disabled && onSelect(plan)}
      className={`relative w-full rounded-2xl border p-2 text-center transition-all ${
        selected
          ? 'border-purple-400 bg-purple-50 dark:bg-purple-400/10'
          : 'border-surface-border bg-surface-card dark:bg-white/[0.04] hover:bg-surface-elevated'
      } ${disabled ? 'cursor-not-allowed' : 'active:scale-[0.97]'}`}
      style={{
        borderColor: onGradient ? 'transparent' : undefined,
        background: onGradient ? gradient : undefined,
        boxShadow: selected ? '0 8px 24px rgba(0,0,0,0.16)' : '0 1px 3px rgba(0,0,0,0.04)',
      }}
    >
      {disabled && <div className="absolute inset-0 z-10 rounded-2xl bg-white/60 dark:bg-black/20" />}
      <div className="flex flex-col items-center">
        {displayTag && (
          <span
            className={`mb-1.5 inline-block rounded-full px-2 py-0.5 text-[8px] font-bold uppercase tracking-wider ${
              onGradient ? '' : 'bg-surface-elevated text-secondary'
            }`}
            style={onGradient ? { background: labelBg, color: textColor } : undefined}
          >
            {displayTag}
          </span>
        )}
        <p
          className={`text-sm font-extrabold leading-tight truncate ${onGradient ? '' : 'text-primary'}`}
          style={onGradient ? { color: textColor } : undefined}
        >
          {heroText}
        </p>
        {displayValidity && (
          <p
            className={`mt-0.5 text-[10px] font-medium truncate ${onGradient ? '' : 'text-muted'}`}
            style={onGradient ? { color: `${textColor}99` } : undefined}
          >
            {displayValidity}
          </p>
        )}
        <p
          className={`mt-1.5 text-xs font-bold truncate ${onGradient ? '' : 'text-purple-600 dark:text-purple-300'}`}
          style={onGradient ? { color: textColor } : undefined}
        >
          {formatNaira(plan.amount)}
        </p>
      </div>
      {selected && !disabled && (
        <span
          className="absolute -right-1 -top-1 z-20 flex h-5 w-5 items-center justify-center rounded-full text-white"
          style={{ background: onGradient ? textColor : '#7F77DD' }}
        >
          <IconCheck size={12} />
        </span>
      )}
    </button>
  )
}

export function PlanTabs({
  tabs,
  activeTab,
  onSelect,
}: {
  tabs: string[]
  activeTab: string
  onSelect: (tab: string) => void
}) {
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          onClick={() => onSelect(tab)}
          className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
            tab === activeTab
              ? 'bg-purple-400 text-white shadow-md'
              : 'bg-surface-elevated text-secondary hover:text-primary'
          }`}
        >
          {tab}
        </button>
      ))}
    </div>
  )
}

export function NetworkSelectorSheet({
  isOpen,
  onClose,
  selected,
  billers,
  onSelect,
  title = 'Select network',
}: {
  isOpen: boolean
  onClose: () => void
  selected: string | null
  billers: { id: string; name: string; slug: string }[]
  onSelect: (biller: { id: string; name: string; slug: string }) => void
  title?: string
}) {
  return (
    <OptionDrawer
      open={isOpen}
      onClose={onClose}
      title={title}
      columns={2}
      options={billers.map((biller) => ({
        value: biller.slug || biller.name.toLowerCase(),
        label: biller.name,
        icon: <TelcoLogo provider={biller.slug || biller.name} size={34} />,
      }))}
      selected={selected}
      onSelect={(option) => {
        const biller = billers.find((b) => (b.slug || b.name.toLowerCase()) === option.value)
        if (biller) onSelect(biller)
      }}
    />
  )
}

export function ConfirmSheet({
  isOpen,
  onClose,
  onConfirm,
  service,
  provider,
  recipient,
  amount,
  wallet,
  walletBalance,
  estimatedDelivery = 'Instant',
  trustMessage = 'Delivered instantly after payment.',
}: {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  service: string
  provider: string
  recipient: string
  amount: number
  wallet: string
  walletBalance?: number | null
  estimatedDelivery?: string
  trustMessage?: string
}) {
  const [confirming, setConfirming] = useState(false)
  if (!isOpen) return null

  const handleConfirm = () => {
    setConfirming(true)
    window.setTimeout(() => {
      setConfirming(false)
      onConfirm()
    }, 300)
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-t-3xl bg-surface-card p-5 pb-8 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-base font-bold text-primary">Confirm Payment</h3>
          <button type="button" onClick={onClose} className="p-1 text-muted">
            <IconClose />
          </button>
        </div>
        <div className="mb-4 space-y-3">
          <div className="flex items-center gap-3">
            <TelcoLogo provider={provider} size={32} />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted">Service</p>
              <p className="text-sm font-semibold text-primary">{service}</p>
            </div>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted">Provider</span>
            <span className="font-medium text-primary">{provider || '—'}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted">Recipient</span>
            <span className="font-medium text-primary">{recipient}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted">Amount</span>
            <span className="font-medium text-primary">{formatNaira(amount)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted">Wallet</span>
            <span className="font-medium text-primary">{wallet}</span>
          </div>
          {walletBalance !== undefined && walletBalance !== null && (
            <div className="flex justify-between text-sm">
              <span className="text-muted">Available Balance</span>
              <span className="font-medium text-primary">{formatNaira(walletBalance)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm">
            <span className="text-muted">Delivery</span>
            <span className="flex items-center gap-1 font-medium text-primary">
              <span className="text-teal-400"><IconClock /></span>
              {estimatedDelivery}
            </span>
          </div>
          <div className="flex justify-between border-t border-surface-border pt-3">
            <span className="text-sm font-bold text-primary">Total</span>
            <span className="text-sm font-bold text-purple-600 dark:text-purple-300">{formatNaira(amount)}</span>
          </div>
        </div>
        <div className="mb-5 flex items-center gap-2 rounded-xl bg-purple-50 px-3 py-2.5 dark:bg-purple-400/10">
          <span className="shrink-0 text-purple-600 dark:text-purple-300"><IconShield /></span>
          <p className="text-[11px] font-medium text-purple-700 dark:text-purple-200">{trustMessage}</p>
        </div>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={confirming}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-purple-400 text-sm font-bold text-white active:scale-[0.98] disabled:opacity-50"
        >
          {confirming ? 'Processing…' : 'Pay Now'}
        </button>
      </div>
    </div>
  )
}

export function PinSheet({
  isOpen,
  onClose,
  onSubmit,
  reason = 'Enter your PIN to confirm',
  busy = false,
  error = '',
}: {
  isOpen: boolean
  onClose: () => void
  onSubmit: (pin: string) => void
  reason?: string
  busy?: boolean
  error?: string
}) {
  const [pin, setPin] = useState('')
  if (!isOpen) return null

  const press = (digit: string) => {
    if (busy) return
    const next = (pin + digit).slice(0, 6)
    setPin(next)
    if (next.length === 6) {
      window.setTimeout(() => onSubmit(next), 120)
    }
  }

  const backspace = () => {
    if (busy) return
    setPin((prev) => prev.slice(0, -1))
  }

  const close = () => {
    setPin('')
    onClose()
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={close} />
      <div className="relative w-full max-w-lg rounded-t-3xl bg-surface-card px-6 pb-8 pt-5 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-base font-bold text-primary">Transaction PIN</h3>
          <button type="button" onClick={close} className="p-1 text-muted">
            <IconClose />
          </button>
        </div>
        <p className="text-center text-xs text-secondary">{reason}</p>
        <div className="my-6 flex items-center justify-center gap-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <span
              key={index}
              className={`h-3.5 w-3.5 rounded-full transition-all ${
                index < pin.length ? 'bg-purple-400 scale-110' : 'bg-surface-border'
              }`}
            />
          ))}
        </div>
        {error && <p className="mb-4 text-center text-xs font-medium text-rose-500">{error}</p>}
        <div className="grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={busy}
              onClick={() => press(digit)}
              className="h-14 rounded-2xl bg-surface-elevated text-xl font-semibold text-primary active:scale-[0.96] disabled:opacity-50"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            disabled={busy}
            onClick={backspace}
            className="h-14 rounded-2xl text-sm font-semibold text-secondary active:scale-[0.96]"
          >
            Delete
          </button>
          <button
            key="0"
            type="button"
            disabled={busy}
            onClick={() => press('0')}
            className="h-14 rounded-2xl bg-surface-elevated text-xl font-semibold text-primary active:scale-[0.96] disabled:opacity-50"
          >
            0
          </button>
          <button
            type="button"
            disabled={busy || pin.length !== 6}
            onClick={() => onSubmit(pin)}
            className="h-14 rounded-2xl bg-purple-400 text-sm font-bold text-white active:scale-[0.96] disabled:opacity-40"
          >
            {busy ? '…' : 'Pay'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function SuccessView({
  amount,
  service,
  provider,
  recipient,
  reference,
  wallet,
  completionTime,
  onBuyAgain,
  onDone,
}: {
  amount: number
  service: string
  provider: string
  recipient: string
  reference: string
  wallet: string
  completionTime?: string
  onBuyAgain?: () => void
  onDone?: () => void
}) {
  return (
    <div className="flex flex-col items-center py-8">
      <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-teal-50 text-teal-400 dark:bg-teal-400/15">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </div>
      <div className="mb-6 text-center">
        <p className="text-3xl font-bold text-primary">{formatNaira(amount)}</p>
        <p className="mt-1 text-sm text-muted">Payment Successful</p>
      </div>
      <div className="mb-6 w-full space-y-3 rounded-2xl bg-surface-card p-4 card-soft">
        <div className="flex items-center gap-3 border-b border-surface-border pb-3">
          <TelcoLogo provider={provider} size={32} />
          <div>
            <p className="text-xs text-muted">{service}</p>
            <p className="text-sm font-semibold text-primary">{provider}</p>
          </div>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted">Recipient</span>
          <span className="font-medium text-primary">{recipient}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted">Wallet</span>
          <span className="font-medium text-primary">{wallet}</span>
        </div>
        <div className="flex justify-between border-t border-surface-border pt-3 text-sm">
          <span className="text-muted">Reference</span>
          <span className="max-w-[60%] truncate font-mono text-xs font-medium text-primary">{reference}</span>
        </div>
        {completionTime && (
          <div className="flex justify-between text-sm">
            <span className="text-muted">Completed</span>
            <span className="text-xs font-medium text-primary">{completionTime}</span>
          </div>
        )}
      </div>
      <div className="flex w-full gap-3">
        {onBuyAgain && (
          <button
            type="button"
            onClick={onBuyAgain}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-surface-border bg-surface-card text-sm font-semibold text-purple-600 dark:text-purple-300"
          >
            <IconRefresh /> Buy Again
          </button>
        )}
        {onDone && (
          <button
            type="button"
            onClick={onDone}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-purple-400 text-sm font-semibold text-white"
          >
            Done <IconArrowRight />
          </button>
        )}
      </div>
    </div>
  )
}

export function FailedView({
  message,
  onRetry,
  onContactSupport,
}: {
  message: string
  onRetry: () => void
  onContactSupport: () => void
}) {
  return (
    <div className="flex flex-col items-center py-10 text-center">
      <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-coral-50 text-coral-400 dark:bg-coral-400/15">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 8v4M12 16h.01" />
        </svg>
      </div>
      <p className="text-lg font-semibold text-primary">Payment failed</p>
      <p className="mt-1 max-w-sm text-sm text-secondary">{message}</p>
      <div className="mt-6 flex w-full gap-3">
        <button
          type="button"
          onClick={onContactSupport}
          className="h-11 flex-1 rounded-xl border border-surface-border bg-surface-card text-sm font-semibold text-secondary"
        >
          Contact support
        </button>
        <button
          type="button"
          onClick={onRetry}
          className="h-11 flex-1 rounded-xl bg-purple-400 text-sm font-semibold text-white"
        >
          Try again
        </button>
      </div>
    </div>
  )
}

export function VtuCardSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="h-28 animate-pulse rounded-2xl bg-surface-elevated" />
      ))}
    </div>
  )
}
