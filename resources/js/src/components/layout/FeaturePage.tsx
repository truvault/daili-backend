import React from 'react'
import { useUIStore } from '../../store'
import { FEATURE_META } from '../../lib/features'
import { FeatureGlyph, type GlyphName } from '../FeatureGlyph'
import { TenantSwitcher } from '../tenancy/TenantSwitcher'

interface FeaturePageProps {
  feature: keyof typeof FEATURE_META
  title?: string
  subtitle?: string
  eyebrow?: string
  glyph?: GlyphName
  actions?: React.ReactNode
  actionsPlacement?: 'right' | 'below'
  headerRight?: React.ReactNode
  children: React.ReactNode
}

export function FeaturePage({
  feature,
  title,
  actions,
  headerRight,
  children,
}: FeaturePageProps) {
  const { goHome } = useUIStore()
  const meta = FEATURE_META[feature]
  const heading = title ?? meta.label

  return (
    <div className="pb-2 lg:pb-10">
      <div className="relative overflow-hidden bg-gradient-to-br from-purple-900 via-purple-700 to-purple-800 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-3.5 lg:mx-6 lg:mt-4 lg:flex lg:items-center lg:justify-between lg:gap-4 lg:rounded-2xl lg:px-5 lg:py-2.5 lg:pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              onClick={goHome}
              aria-label="Back"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white transition active:bg-white/20 lg:hover:bg-white/20"
            >
              <FeatureGlyph name="back" size={17} />
            </button>
            <h1 className="min-w-0 truncate text-lg font-semibold text-white lg:text-base">{heading}</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <TenantSwitcher onDark />
            {headerRight}
          </div>
        </div>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center justify-end gap-2 px-4 pt-3 lg:mx-6 lg:px-0">
          {actions}
        </div>
      )}

      {children}
    </div>
  )
}
