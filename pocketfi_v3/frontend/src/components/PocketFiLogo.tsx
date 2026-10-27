import React from 'react'
import { PocketFiMark } from './brand/PocketFiMark'

type LogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

interface PocketFiLogoProps {
  size?: LogoSize
  showWordmark?: boolean
  tagline?: string
  className?: string
}

const sizeMap: Record<LogoSize, { box: string; word: string; tag: string; motto: string }> = {
  xs: { box: 'w-8 h-8', word: 'text-sm', tag: 'text-[9px]', motto: 'text-[8px]' },
  sm: { box: 'w-9 h-9', word: 'text-base', tag: 'text-[10px]', motto: 'text-[9px]' },
  md: { box: 'w-10 h-10', word: 'text-lg', tag: 'text-[10px]', motto: 'text-[9px]' },
  lg: { box: 'w-12 h-12', word: 'text-2xl', tag: 'text-xs', motto: 'text-[10px]' },
  xl: { box: 'w-14 h-14', word: 'text-3xl', tag: 'text-xs', motto: 'text-[10px]' },
}

function Wordmark({ wordClass, tagClass, mottoClass, tagline }: { wordClass: string; tagClass: string; mottoClass: string; tagline?: string }) {
  return (
    <div className="min-w-0">
      <p className={`${wordClass} font-serif font-bold tracking-tight leading-none`}>
        <span className="pf-logo-word-trust">Pocket</span>
        <span className="pf-logo-word-fi">Fi</span>
      </p>
      <p className={`${mottoClass} pf-logo-motto font-sans font-semibold tracking-[0.22em] uppercase mt-1`}>
        Plan · Track · Grow
      </p>
      {tagline ? (
        <p className={`${tagClass} pf-text-muted font-sans font-medium truncate mt-0.5`}>{tagline}</p>
      ) : null}
    </div>
  )
}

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
        className={`${dims.box} pf-logo-icon-shell flex-shrink-0 rounded-2xl overflow-hidden p-1.5`}
        aria-hidden
      >
        <PocketFiMark className="w-full h-full" />
      </div>
      {showWordmark && (
        <Wordmark wordClass={dims.word} tagClass={dims.tag} mottoClass={dims.motto} tagline={tagline} />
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
    <div
      className={`${dims.box} pf-logo-icon-shell flex-shrink-0 rounded-2xl overflow-hidden p-1.5 ${className}`}
    >
      <PocketFiMark className="w-full h-full" />
    </div>
  )
}
