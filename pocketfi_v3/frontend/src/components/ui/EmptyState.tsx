import React from 'react'
import { LucideIcon, Inbox } from 'lucide-react'

export interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
  secondaryActionLabel?: string
  onSecondaryAction?: () => void
  className?: string
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  className = '',
}) => {
  return (
    <div
      className={`pf-card-standard flex flex-col items-center justify-center text-center p-8 sm:p-12 min-h-[280px] max-w-lg mx-auto ${className}`}
    >
      <div className="w-14 h-14 rounded-2xl bg-brand-bg text-brand-fg flex items-center justify-center mb-4 shadow-sm">
        <Icon className="w-7 h-7" />
      </div>
      <h3 className="text-base font-semibold text-text mb-1.5">{title}</h3>
      {description && (
        <p className="text-xs sm:text-sm text-text-muted mb-6 max-w-sm leading-relaxed">
          {description}
        </p>
      )}
      {(actionLabel || secondaryActionLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-3 w-full sm:w-auto">
          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="pf-touch-target px-4 py-2.5 rounded-xl border border-border bg-surface text-text font-medium text-xs sm:text-sm hover:bg-surface-muted transition-colors"
            >
              {secondaryActionLabel}
            </button>
          )}
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="pf-touch-target px-5 py-2.5 rounded-xl bg-brand text-brand-fg font-semibold text-xs sm:text-sm shadow hover:opacity-90 active:scale-[0.98] transition-all"
            >
              {actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
