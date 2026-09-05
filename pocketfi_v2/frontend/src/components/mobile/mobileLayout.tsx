import React from 'react'
import { cn } from '../../utils/cn'
import { ThemePreset } from '../../types'

export const mobileSectionTitle = (light: boolean) =>
  light
    ? 'text-[11px] font-bold uppercase tracking-wider text-slate-500 font-mono'
    : 'text-[11px] font-bold uppercase tracking-wider text-[#86868b] font-mono'

export const mobileCard = (light: boolean) =>
  light ? 'rounded-xl border border-slate-200 bg-white px-3.5 py-3' : 'rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3'

export const MobilePageHeader: React.FC<{
  title: string
  subtitle?: string
  theme?: ThemePreset
}> = ({ title, subtitle, theme = 'dark' }) => {
  const light = theme === 'light'
  return (
    <div className="space-y-0.5">
      <h1 className={`text-lg font-extrabold tracking-tight ${light ? 'text-slate-900' : 'text-white'}`}>{title}</h1>
      {subtitle && <p className={`text-xs ${light ? 'text-slate-500' : 'text-[#86868b]'}`}>{subtitle}</p>}
    </div>
  )
}

export const MobileSection: React.FC<{
  title: string
  action?: React.ReactNode
  children: React.ReactNode
  theme?: ThemePreset
  className?: string
}> = ({ title, action, children, theme = 'dark', className }) => {
  const light = theme === 'light'
  return (
    <section className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className={mobileSectionTitle(light)}>{title}</p>
        {action}
      </div>
      {children}
    </section>
  )
}

export const MobileEmptyState: React.FC<{
  title: string
  hint?: string
  actionLabel?: string
  onAction?: () => void
  theme?: ThemePreset
}> = ({ title, hint, actionLabel, onAction, theme = 'dark' }) => {
  const light = theme === 'light'
  return (
    <div
      className={cn(
        'rounded-xl border border-dashed px-3 py-4 text-center',
        light ? 'border-slate-300 bg-slate-50' : 'border-white/15 bg-white/[0.02]',
      )}
      style={{ minHeight: 'var(--mobile-empty-height, 100px)' }}
    >
      <p className={`text-sm font-semibold ${light ? 'text-slate-800' : 'text-white'}`}>{title}</p>
      {hint && <p className={`mt-1 text-xs ${light ? 'text-slate-500' : 'text-[#86868b]'}`}>{hint}</p>}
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
}

export const MobileActionRow: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex flex-wrap gap-2">{children}</div>
)

export const mobileActionBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold touch-manipulation min-h-[44px]'

export const MobileChipBar: React.FC<{
  items: { id: string; label: string; active?: boolean; onClick: () => void }[]
  theme?: ThemePreset
}> = ({ items, theme = 'dark' }) => {
  const light = theme === 'light'
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={item.onClick}
          className={cn(
            'flex-shrink-0 rounded-full px-3 py-2 text-xs font-bold border touch-manipulation min-h-[44px]',
            item.active
              ? light
                ? 'bg-[#2d5a41] text-white border-[#2d5a41]'
                : 'bg-primary text-[#0a0f0c] border-primary'
              : light
                ? 'bg-white text-slate-600 border-slate-200'
                : 'bg-white/[0.04] text-[#86868b] border-white/10',
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
