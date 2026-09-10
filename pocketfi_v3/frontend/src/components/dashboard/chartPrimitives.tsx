import React from 'react'
import { Sector } from 'recharts'
import { formatINR } from '../../utils/formatCurrency'
import { formatChartCurrency } from '../../utils/chartTheme'

export interface CategoryLegendItem {
  name: string
  value: number
  color: string
  sharePct: number
}

export const CHART_HEIGHT = 260
export const DONUT_LEGEND_MAX_HEIGHT = 188

export const sanitizeChartId = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, '')

export const renderDonutActiveShape = (props: {
  cx?: number
  cy?: number
  innerRadius?: number
  outerRadius?: number
  startAngle?: number
  endAngle?: number
  fill?: string
}) => (
  <Sector
    cx={props.cx}
    cy={props.cy}
    innerRadius={(props.innerRadius || 58) - 2}
    outerRadius={(props.outerRadius || 82) + 8}
    startAngle={props.startAngle}
    endAngle={props.endAngle}
    fill={props.fill}
    stroke="var(--pf-surface-elevated)"
    strokeWidth={3}
    style={{ filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.18))' }}
  />
)

export const renderDonutInactiveShape = (
  props: {
    cx?: number
    cy?: number
    innerRadius?: number
    outerRadius?: number
    startAngle?: number
    endAngle?: number
    fill?: string
    index?: number
  },
  activeIndex?: number,
) => (
  <Sector
    {...props}
    opacity={activeIndex !== undefined && props.index !== activeIndex ? 0.42 : 1}
  />
)

interface DashboardChartTooltipProps {
  active?: boolean
  payload?: Array<{ name?: string; value?: number; color?: string; dataKey?: string }>
  label?: string
}

export const DashboardChartTooltip: React.FC<DashboardChartTooltipProps> = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null

  return (
    <div className="pf-chart-tooltip rounded-xl border border-border bg-surface-elevated px-3 py-2.5 shadow-elevated min-w-[9rem]">
      {label && <p className="text-[10px] font-bold uppercase tracking-wide pf-text-muted mb-1.5">{label}</p>}
      <div className="space-y-1.5">
        {payload.map((entry) => {
          const name =
            entry.dataKey === 'income'
              ? 'Income'
              : entry.dataKey === 'expenses'
                ? 'Expenses'
                : entry.dataKey === 'net'
                  ? 'Net savings'
                  : entry.name || String(entry.dataKey || 'Value')
          return (
            <div key={`${name}-${entry.value}`} className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs pf-text-secondary">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color || 'var(--pf-brand)' }}
                />
                <span className="truncate max-w-[8rem]">{name}</span>
              </span>
              <span className="text-xs font-bold font-mono pf-text tabular-nums">
                {formatChartCurrency(Number(entry.value))}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export const DonutCenterLabel: React.FC<{
  focusedCategory: CategoryLegendItem | null
  totalLabel: string
  totalValue: number
}> = ({ focusedCategory, totalLabel, totalValue }) => (
  <div className="pf-chart-donut-hub absolute inset-[18%] flex flex-col items-center justify-center pointer-events-none text-center px-2">
    {focusedCategory ? (
      <>
        <span className="text-[9px] uppercase leading-tight pf-text-muted line-clamp-2">{focusedCategory.name}</span>
        <span className="mt-0.5 text-sm font-extrabold font-mono pf-text">{formatINR(focusedCategory.value)}</span>
        <span className="text-[10px] font-bold text-brand">{focusedCategory.sharePct}%</span>
      </>
    ) : (
      <>
        <span className="text-[10px] uppercase tracking-wide pf-text-muted">{totalLabel}</span>
        <span className="mt-0.5 text-sm font-extrabold font-mono pf-text">{formatINR(totalValue)}</span>
      </>
    )}
  </div>
)
