// ============================================================
// src/components/layout/FeaturePage.tsx
// Shared page shell for every deep-linked feature screen. A single
// gradient hero (back button + glyph + eyebrow + title + subtitle,
// optional trailing actions like Export) followed by `children`.
// Every feature that used its own hand-rolled header now renders
// through this so cross-app pages stay identical.
// ============================================================
import React from 'react'
import { useUIStore } from '../../store'
import { FEATURE_META } from '../../lib/features'
import { FeatureGlyph, type GlyphName } from '../FeatureGlyph'

interface FeaturePageProps {
  feature: keyof typeof FEATURE_META
  title?: string
  subtitle?: string
  eyebrow?: string
  glyph?: GlyphName
  actions?: React.ReactNode
  children: React.ReactNode
}

export function FeaturePage({
  feature,
  title,
  subtitle,
  eyebrow,
  glyph,
  actions,
  children,
}: FeaturePageProps) {
  const { goHome } = useUIStore()
  const meta = FEATURE_META[feature]

  return (
    <div className="pb-2">
      {/* Unified gradient hero */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#26215C] via-[#2C2470] to-[#3C3489] px-4 hero-flow-top pb-5">
        <div className="absolute top-0 right-0 w-40 h-40 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 left-0 w-28 h-28 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/4" />

        <div className="relative z-10 pt-5">
          <button
            onClick={goHome}
            aria-label="Back"
            className="mb-4 flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white active:bg-white/20 transition"
          >
            <FeatureGlyph name="back" size={18} />
          </button>

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[#CECBF6]">
                <FeatureGlyph name={glyph ?? feature} size={21} />
              </span>
              <div className="min-w-0">
                <p className="text-[#CECBF6] text-[10px] tracking-wider uppercase">{eyebrow ?? meta.eyebrow}</p>
                <h1 className="text-xl font-semibold text-white leading-tight">{title ?? meta.label}</h1>
                {subtitle !== undefined && <p className="text-purple-200 text-xs mt-1">{subtitle}</p>}
                {subtitle === undefined && <p className="text-purple-200 text-xs mt-1">{meta.sub}</p>}
              </div>
            </div>
            {actions && <div className="shrink-0">{actions}</div>}
          </div>
        </div>
      </div>

      {children}
    </div>
  )
}