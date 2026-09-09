import React from 'react'

export type StatusVariant = 'income' | 'expense' | 'warning' | 'info' | 'neutral' | 'brand'

export interface StatusIndicatorProps {
  status: StatusVariant
  label?: string
  pulse?: boolean
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const variantStyles: Record<StatusVariant, { dot: string; pill: string }> = {
  income: {
    dot: 'bg-income',
    pill: 'bg-income-bg text-income-fg border-income/20',
  },
  expense: {
    dot: 'bg-expense',
    pill: 'bg-expense-bg text-expense-fg border-expense/20',
  },
  warning: {
    dot: 'bg-warning',
    pill: 'bg-warning-bg text-warning-fg border-warning/20',
  },
  info: {
    dot: 'bg-info',
    pill: 'bg-info-bg text-info-fg border-info/20',
  },
  brand: {
    dot: 'bg-brand',
    pill: 'bg-brand-bg text-brand-fg border-brand/20',
  },
  neutral: {
    dot: 'bg-text-muted',
    pill: 'bg-surface-muted text-text-muted border-border',
  },
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  status,
  label,
  pulse = false,
  size = 'md',
  className = '',
}) => {
  const styles = variantStyles[status] || variantStyles.neutral

  const dotSize = size === 'sm' ? 'w-1.5 h-1.5' : size === 'lg' ? 'w-2.5 h-2.5' : 'w-2 h-2'
  const pillPadding = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : size === 'lg' ? 'px-3.5 py-1 text-xs' : 'px-2.5 py-0.5 text-xs'

  if (!label) {
    return (
      <span className={`relative inline-flex items-center justify-center ${dotSize} ${className}`}>
        {pulse && (
          <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${styles.dot}`} />
        )}
        <span className={`relative inline-flex rounded-full ${dotSize} ${styles.dot}`} />
      </span>
    )
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${pillPadding} ${styles.pill} ${className}`}
    >
      <span className={`relative inline-flex items-center justify-center ${dotSize}`}>
        {pulse && (
          <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${styles.dot}`} />
        )}
        <span className={`relative inline-flex rounded-full ${dotSize} ${styles.dot}`} />
      </span>
      <span>{label}</span>
    </span>
  )
}
