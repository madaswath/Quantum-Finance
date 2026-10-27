import React from 'react'
import { Loader2 } from 'lucide-react'
import { Skeleton } from './Skeleton'

export interface LoadingStateProps {
  label?: string
  variant?: 'inline' | 'card' | 'metric' | 'chart' | 'hero'
  className?: string
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  label = 'Loading…',
  variant = 'inline',
  className = '',
}) => {
  if (variant === 'inline') {
    return (
      <div
        className={`flex items-center justify-center gap-2 py-8 text-xs font-medium pf-text-muted ${className}`}
        role="status"
        aria-live="polite"
      >
        <Loader2 className="w-4 h-4 animate-spin text-brand" aria-hidden />
        <span>{label}</span>
      </div>
    )
  }

  if (variant === 'hero') {
    return (
      <div className={`pf-card-standard p-6 sm:p-8 space-y-4 ${className}`} role="status" aria-live="polite">
        <Skeleton variant="text" className="h-3 w-28" />
        <Skeleton variant="text" className="h-10 w-48" />
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
          <Skeleton variant="metric" />
          <Skeleton variant="metric" />
          <Skeleton variant="metric" className="hidden sm:block" />
        </div>
        <span className="sr-only">{label}</span>
      </div>
    )
  }

  const skeletonVariant = variant === 'card' ? 'card' : variant === 'chart' ? 'chart' : 'metric'

  return (
    <div className={className} role="status" aria-live="polite">
      <Skeleton variant={skeletonVariant} />
      <span className="sr-only">{label}</span>
    </div>
  )
}
