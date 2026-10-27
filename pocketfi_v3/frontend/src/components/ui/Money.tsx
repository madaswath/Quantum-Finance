import React from 'react'
import { cn } from '../../utils/cn'
import { formatINR } from '../../utils/formatCurrency'

type MoneyProps = {
  value: number | string | null | undefined
  label?: string
  delta?: string
  deltaTone?: 'income' | 'expense' | 'neutral'
  context?: string
  explanation?: string
  size?: 'display' | 'hero' | 'md'
  className?: string
}

export const Money: React.FC<MoneyProps> = ({
  value,
  label,
  delta,
  deltaTone = 'neutral',
  context,
  explanation,
  size = 'hero',
  className,
}) => {
  const sizeClass =
    size === 'display' ? 'text-4xl sm:text-5xl' : size === 'hero' ? 'text-3xl sm:text-4xl' : 'text-xl'

  const deltaClass =
    deltaTone === 'income' ? 'pf-text-income' : deltaTone === 'expense' ? 'pf-text-expense' : 'pf-text-secondary'

  return (
    <div className={cn('pf-money tabular-nums', className)}>
      {label ? <p className="text-xs font-semibold uppercase tracking-wide pf-text-muted mb-1">{label}</p> : null}
      <p className={cn('font-extrabold tracking-tight pf-text', sizeClass)}>{formatINR(value)}</p>
      {delta ? <p className={cn('mt-1 text-sm font-semibold', deltaClass)}>{delta}</p> : null}
      {context ? <p className="mt-0.5 text-xs pf-text-muted">{context}</p> : null}
      {explanation ? <p className="mt-2 text-sm pf-text-secondary leading-relaxed">{explanation}</p> : null}
    </div>
  )
}
