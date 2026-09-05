import React from 'react'

type LogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

interface PocketFiLogoProps {
  size?: LogoSize
  showWordmark?: boolean
  tagline?: string
  className?: string
}

const sizeMap: Record<LogoSize, { box: string; icon: number; word: string; tag: string }> = {
  xs: { box: 'w-8 h-8', icon: 32, word: 'text-sm', tag: 'text-[9px]' },
  sm: { box: 'w-9 h-9', icon: 36, word: 'text-base', tag: 'text-[10px]' },
  md: { box: 'w-10 h-10', icon: 40, word: 'text-lg', tag: 'text-[10px]' },
  lg: { box: 'w-12 h-12', icon: 48, word: 'text-2xl', tag: 'text-xs' },
  xl: { box: 'w-14 h-14', icon: 56, word: 'text-3xl', tag: 'text-xs' },
}

const LogoMark: React.FC<{ pixelSize: number; className?: string }> = ({ pixelSize, className }) => (
  <svg
    width={pixelSize}
    height={pixelSize}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden
  >
    <defs>
      <linearGradient id="pf-logo-bg" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
        <stop stopColor="#22d3ee" />
        <stop offset="1" stopColor="#a855f7" />
      </linearGradient>
      <linearGradient id="pf-logo-shine" x1="20" y1="14" x2="44" y2="50" gradientUnits="userSpaceOnUse">
        <stop stopColor="#ffffff" stopOpacity="0.35" />
        <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="18" fill="url(#pf-logo-bg)" />
    <rect x="10" y="10" width="44" height="44" rx="14" fill="url(#pf-logo-shine)" />
    <path
      d="M22 18h12.5c6.9 0 12.5 4.4 12.5 11.5S41.4 41 34.5 41H30v9h-8V18Z"
      fill="#09090b"
    />
    <path
      d="M30 26h4.2c3.1 0 5.3 1.8 5.3 4.8 0 3-2.2 4.7-5.3 4.7H30V26Z"
      fill="#22d3ee"
    />
    <circle cx="46" cy="46" r="5" fill="#09090b" stroke="#f8fafc" strokeWidth="1.5" />
  </svg>
)

export const PocketFiLogo: React.FC<PocketFiLogoProps> = ({
  size = 'md',
  showWordmark = true,
  tagline,
  className = '',
}) => {
  const dims = sizeMap[size]

  return (
    <div className={`flex items-center gap-2.5 min-w-0 ${className}`}>
      <div
        className={`${dims.box} flex-shrink-0 rounded-2xl shadow-lg shadow-cyan-500/20 overflow-hidden`}
        aria-hidden
      >
        <LogoMark pixelSize={dims.icon} className="w-full h-full" />
      </div>
      {showWordmark && (
        <div className="min-w-0">
          <p className={`${dims.word} font-extrabold tracking-tight text-white leading-none`}>
            PocketFi
          </p>
          {tagline && (
            <p className={`${dims.tag} text-[#86868b] font-medium truncate mt-0.5`}>{tagline}</p>
          )}
        </div>
      )}
    </div>
  )
}

export const PocketFiLogoMark: React.FC<{ size?: LogoSize; className?: string }> = ({
  size = 'md',
  className = '',
}) => {
  const dims = sizeMap[size]
  return (
    <div className={`${dims.box} flex-shrink-0 rounded-2xl shadow-lg shadow-cyan-500/20 overflow-hidden ${className}`}>
      <LogoMark pixelSize={dims.icon} className="w-full h-full" />
    </div>
  )
}
