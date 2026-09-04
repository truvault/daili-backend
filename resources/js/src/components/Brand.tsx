import React from 'react'
import { useThemeStore } from '../context/ThemeContext'
import logoBlack from '../assets/images/logo-black.png'
import logoWhite from '../assets/images/logo-white.png'

interface BrandProps {
  className?: string
  style?: React.CSSProperties
  alt?: string
  forceTheme?: 'black' | 'white'
}

export default function Brand({ className, style, alt = 'Daili logo', forceTheme }: BrandProps) {
  const theme = useThemeStore((s) => s.theme)
  const resolve = forceTheme ?? (theme === 'dark' ? 'white' : 'black')
  return <img src={resolve === 'black' ? logoBlack : logoWhite} alt={alt} className={className} style={style} draggable={false} />
}
