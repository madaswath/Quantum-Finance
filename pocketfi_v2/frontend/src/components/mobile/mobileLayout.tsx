import React from 'react'
import { cn } from '../../utils/cn'

export const mobileSectionTitle = () => 'pf-section-label'

export const mobileCard = () => 'pf-surface-card px-3.5 py-3'

export const MobilePageHeader: React.FC<{
  title: string
  subtitle?: string
}> = ({ title, subtitle }) => (
  <div className="space-y-0.5">
    <h1 className="text-lg font-extrabold tracking-tight pf-text">{title}</h1>
    {subtitle && <p className="text-xs pf-text-muted">{subtitle}</p>}
  </div>
)

export const MobileSection: React.FC<{
  title: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}> = ({ title, action, children, className }) => (
  <section className={cn('space-y-2', className)}>
    <div className="flex items-center justify-between gap-2">
      <p className={mobileSectionTitle()}>{title}</p>
      {action}
    </div>
    {children}
  </section>
)

export const MobileEmptyState: React.FC<{
  title: string
  hint?: string
  actionLabel?: string
  onAction?: () => void
}> = ({ title, hint, actionLabel, onAction }) => (
  <div
    className="pf-surface-card rounded-xl border border-dashed px-3 py-4 text-center"
    style={{ minHeight: 'var(--mobile-empty-height, 100px)' }}
  >
    <p className="text-sm font-semibold pf-text">{title}</p>
    {hint && <p className="mt-1 text-xs pf-text-muted">{hint}</p>}
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-2 text-xs font-bold text-primary touch-manipulation min-h-[44px]"
      >
        {actionLabel}
      </button>
    )}
  </div>
)

export const MobileActionRow: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex flex-wrap gap-2">{children}</div>
)

export const mobileActionBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold touch-manipulation min-h-[44px]'

export const MobileChipBar: React.FC<{
  items: { id: string; label: string; active?: boolean; onClick: () => void }[]
}> = ({ items }) => (
  <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none">
    {items.map((item) => (
      <button
        key={item.id}
        type="button"
        onClick={item.onClick}
        className={cn(
          'flex-shrink-0 rounded-full px-3 py-2 text-xs font-bold border touch-manipulation min-h-[44px]',
          item.active
            ? 'bg-primary text-primary-foreground border-primary'
            : 'pf-surface-card pf-text-muted border-[var(--pf-surface-card-border)]',
        )}
      >
        {item.label}
      </button>
    ))}
  </div>
)
