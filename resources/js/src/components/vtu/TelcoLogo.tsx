// ============================================================
// src/components/vtu/TelcoLogo.tsx
// Local brand registry for Nigerian telcos. Renders a self-contained
// badge so VTU works offline and never depends on remote logo assets.
// Unknown providers fall back to a neutral initials badge.
// ============================================================
import React from 'react'

interface TelcoBrand {
  name: string
  short: string
  bg: string
  fg: string
}

const TELCO_BRANDS: Record<string, TelcoBrand> = {
  mtn: { name: 'MTN', short: 'MTN', bg: '#FFCB05', fg: '#111111' },
  airtel: { name: 'Airtel', short: 'airtel', bg: '#E40000', fg: '#ffffff' },
  glo: { name: 'Glo', short: 'glo', bg: '#00B140', fg: '#ffffff' },
  '9mobile': { name: '9mobile', short: '9mobile', bg: '#006B54', fg: '#ffffff' },
  ntel: { name: 'NTEL', short: 'NTEL', bg: '#0B5FA5', fg: '#ffffff' },
}

export function telcoBrand(nameOrSlug: string | null | undefined): TelcoBrand {
  const key = (nameOrSlug ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')

  if (TELCO_BRANDS[key]) return TELCO_BRANDS[key]

  const name = (nameOrSlug ?? 'Network').trim() || 'Network'
  const short = name.length <= 8 ? name : name.slice(0, 2).toUpperCase()

  return { name, short, bg: 'rgba(127, 119, 221, 0.18)', fg: 'var(--text-primary)' }
}

export default function TelcoLogo({
  provider,
  size = 44,
  className = '',
}: {
  provider: string | null | undefined
  size?: number
  className?: string
}) {
  const brand = telcoBrand(provider)
  const fontSize = Math.max(9, Math.round(size * (brand.short.length > 5 ? 0.19 : 0.26)))

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-xl font-extrabold tracking-tight ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: brand.bg,
        color: brand.fg,
        fontSize,
      }}
      aria-label={brand.name}
    >
      {brand.short}
    </span>
  )
}
