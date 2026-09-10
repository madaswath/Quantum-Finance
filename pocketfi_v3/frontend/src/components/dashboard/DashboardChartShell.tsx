import React from 'react'
import { GlassCard } from '../GlassCard'

interface DashboardChartShellProps {
  title: string
  subtitle?: string
  headerRight?: React.ReactNode
  legend?: React.ReactNode
  children: React.ReactNode
  height?: number
  className?: string
}

export const DashboardChartShell: React.FC<DashboardChartShellProps> = ({
  title,
  subtitle,
  headerRight,
  legend,
  children,
  height = 260,
  className = '',
}) => (
  <GlassCard elevated className={`pf-chart-panel overflow-hidden ${className}`}>
    <div className="border-b border-border-subtle pb-3 mb-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-bold uppercase tracking-wider font-mono pf-text truncate">{title}</h3>
          {subtitle && <p className="mt-0.5 text-[10px] pf-text-muted font-sans">{subtitle}</p>}
        </div>
        {headerRight}
      </div>
      {legend}
    </div>
    <div className="pf-chart-wrap pf-chart-wrap--premium relative" style={{ height }}>
      <div className="pf-chart-grid-glow pointer-events-none" aria-hidden />
      {children}
    </div>
  </GlassCard>
)
