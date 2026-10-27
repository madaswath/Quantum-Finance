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
    <div className="pf-chart-header">
      <div className="min-w-0">
        <h3 className="text-sm font-semibold pf-text">{title}</h3>
        {subtitle && <p className="mt-1 text-xs pf-text-muted font-sans leading-snug">{subtitle}</p>}
      </div>
      {headerRight ? <div className="pf-chart-header-stats">{headerRight}</div> : null}
      {legend ? <div className="pf-chart-header-legend">{legend}</div> : null}
    </div>
    <div className="pf-chart-wrap pf-chart-wrap--premium relative" style={{ height }}>
      <div className="pf-chart-grid-glow pointer-events-none" aria-hidden />
      {children}
    </div>
  </GlassCard>
)
