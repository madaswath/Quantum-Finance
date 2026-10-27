import React, { useId } from 'react'

/** Brand "P" mark — navy stem, growth gradient bowl, bars, upward swoosh (PocketFi brand guide). */
export const PocketFiMark: React.FC<{ className?: string; title?: string }> = ({
  className = '',
  title = 'PocketFi',
}) => {
  const uid = useId().replace(/:/g, '')
  const navy = `pf-mark-navy-${uid}`
  const growth = `pf-mark-growth-${uid}`

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id={navy} x1="12" y1="8" x2="22" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0B2D4A" />
          <stop offset="1" stopColor="#13466e" />
        </linearGradient>
        <linearGradient id={growth} x1="16" y1="52" x2="54" y2="10" gradientUnits="userSpaceOnUse">
          <stop stopColor="#059669" />
          <stop offset="0.45" stopColor="#10B981" />
          <stop offset="1" stopColor="#84cc16" />
        </linearGradient>
      </defs>
      {/* P bowl — growth */}
      <path
        d="M22 14h11.2c9.4 0 16.8 6.5 16.8 15.2S42.6 44.4 33.2 44.4H26V14h-4Z"
        fill={`url(#${growth})`}
      />
      {/* Stem — trust navy */}
      <path d="M13 8h10v48h-10V8Z" fill={`url(#${navy})`} />
      {/* Bar chart inside bowl */}
      <rect x="25" y="31" width="3.5" height="9" rx="0.75" fill="#0B2D4A" fillOpacity="0.55" />
      <rect x="30" y="27" width="3.5" height="13" rx="0.75" fill="#0B2D4A" fillOpacity="0.72" />
      <rect x="35" y="23" width="3.5" height="17" rx="0.75" fill="#0B2D4A" fillOpacity="0.88" />
      {/* Leaf swoosh + arrow */}
      <path
        d="M14 50.5c10 8.5 22 9.5 34 2.5 4.5-2.8 7.5-5.5 9.5-8.5"
        stroke={`url(#${growth})`}
        strokeWidth="3.2"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M49.5 41.5 55 38.5 51.5 46.2 49.5 41.5Z" fill="#10B981" />
    </svg>
  )
}
