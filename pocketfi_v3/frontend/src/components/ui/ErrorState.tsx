import React from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

export interface ErrorStateProps {
  title?: string
  message?: string
  onRetry?: () => void
  retryLabel?: string
  className?: string
  compact?: boolean
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Something went wrong',
  message = 'We encountered an error while loading this data. Please try again.',
  onRetry,
  retryLabel = 'Try again',
  className = '',
  compact = false,
}) => {
  if (compact) {
    return (
      <div
        className={`p-4 rounded-xl border border-expense/20 bg-expense-bg text-expense flex items-center justify-between gap-3 text-xs ${className}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span className="truncate font-medium">{message}</span>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="shrink-0 flex items-center gap-1 font-semibold underline hover:opacity-80 transition-opacity"
          >
            <RefreshCw className="w-3 h-3" />
            <span>{retryLabel}</span>
          </button>
        )}
      </div>
    )
  }

  return (
    <div
      className={`pf-card-standard flex flex-col items-center justify-center text-center p-8 sm:p-12 min-h-[260px] max-w-lg mx-auto ${className}`}
    >
      <div className="w-14 h-14 rounded-2xl bg-expense-bg text-expense flex items-center justify-center mb-4 shadow-sm">
        <AlertTriangle className="w-7 h-7" />
      </div>
      <h3 className="text-base font-semibold text-text mb-1.5">{title}</h3>
      <p className="text-xs sm:text-sm text-text-muted mb-6 max-w-sm leading-relaxed">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="pf-touch-target flex items-center gap-2 px-5 py-2.5 rounded-xl bg-expense text-white font-semibold text-xs sm:text-sm shadow hover:opacity-90 active:scale-[0.98] transition-all"
        >
          <RefreshCw className="w-4 h-4" />
          <span>{retryLabel}</span>
        </button>
      )}
    </div>
  )
}
