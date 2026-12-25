import React from 'react'
import { bankColor, bankInitials, logosByCode } from './bankLogos'

interface BankLogoProps {
  /** Bank code. */
  code?: string | null
  /** Bank display name (used for badge initials/fallback). */
  name?: string | null
  size?: number
  className?: string
}

/**
 * Renders a bank logo: a bundled brand image when an entry exists in
 * `logosByCode`, otherwise a colored initial badge. Always renders crisply.
 */
export function BankLogo({ code, name, size = 36, className }: BankLogoProps) {
  const c = code ?? ''
  const label = name || c
  const imgUrl = logosByCode[c]
  const isImg = Boolean(imgUrl)

  const style: React.CSSProperties = {
    width: size,
    height: size,
    borderRadius: size / 2,
    backgroundColor: isImg ? '#fff' : bankColor(c),
    color: '#fff',
    fontSize: Math.max(11, size * 0.36),
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    overflow: 'hidden',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    padding: isImg ? Math.max(2, size * 0.13) : 0,
  }

  return (
    <div style={style} className={className} aria-label={label || 'bank'}>
      {imgUrl ? (
        <img src={imgUrl} alt={label} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
      ) : (
        <span>{bankInitials(label)}</span>
      )}
    </div>
  )
}
