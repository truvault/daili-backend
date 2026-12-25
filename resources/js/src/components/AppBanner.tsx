import React from 'react'
import bannerImage from '../assets/images/banner.png'

export function AppBanner({ className = '' }: { className?: string }) {
  return (
    <div className={className}>
      <img
        src={bannerImage}
        alt="Daili promotion"
        className="h-auto w-full rounded-2xl"
        draggable={false}
      />
    </div>
  )
}

export default AppBanner
