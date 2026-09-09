import React from 'react'
import { cn } from '../../utils/cn'

export type DashboardKpiVariant = 'hero' | 'income' | 'expense' | 'brand' | 'warning' | 'locked'

interface DashboardKpiCardProps {
  variant: DashboardKpiVariant
  label: string
  value: string
  footer?: React.ReactNode
  badge?: string
  icon?: React.ReactNode
  onClick?: () => void
  className?: string
  valueClassName?: string
}

export const DashboardKpiCard: React.FC<DashboardKpiCardProps> = ({
  variant,
  label,
  value,
  footer,
  badge,
  icon,
  onClick,
  className,
  valueClassName,
}) => {
  const isHero = variant === 'hero'
  const valueTone =
    valueClassName ??
    (variant === 'income'
      ? 'pf-text-income'
      : variant === 'expense'
        ? 'pf-text-expense'
        : variant === 'brand'
          ? 'text-brand'
          : variant === 'warning' || variant === 'locked'
            ? 'pf-text-warning'
            : isHero
              ? 'pf-hero-title'
              : 'pf-text')

  const Wrapper = onClick ? 'button' : 'article'

  const iconShellClass =
    variant === 'hero'
      ? 'pf-kpi-card__icon--hero'
      : variant === 'income'
        ? 'bg-income-muted border border-income-border pf-text-income'
        : variant === 'expense'
          ? 'bg-expense-muted border border-expense-border pf-text-expense'
          : variant === 'brand'
            ? 'bg-brand-muted border border-brand-border text-brand'
            : variant === 'warning' || variant === 'locked'
              ? 'bg-warning-muted border border-warning-border pf-text-warning'
              : ''

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'pf-kpi-card',
        variant !== 'locked' && variant !== 'warning' && `pf-kpi-card--${variant}`,
        variant === 'warning' && 'pf-kpi-card--brand',
        onClick && 'pf-kpi-card--interactive cursor-pointer text-left w-full',
        isHero && 'pf-hero-wealth',
        className,
      )}
    >
      <header className="pf-kpi-card__head">
        <div className="pf-kpi-card__label-wrap">
          {icon && (
            <span className={cn('pf-kpi-card__icon', iconShellClass, !isHero && 'border')}>{icon}</span>
          )}
          <span className={cn('pf-kpi-card__label', isHero && 'pf-hero-subtext')}>{label}</span>
        </div>
        {badge && (
          <span className={cn('pf-kpi-card__badge', isHero && 'pf-kpi-card__badge--hero')}>{badge}</span>
        )}
      </header>

      <p className={cn('pf-kpi-card__value', valueTone)} title={value}>
        {value}
      </p>

      {footer && (
        <footer
          className={cn(
            'pf-kpi-card__foot',
            isHero && 'pf-kpi-card__foot--hero',
            typeof footer === 'string' && 'truncate',
          )}
        >
          {footer}
        </footer>
      )}
    </Wrapper>
  )
}
