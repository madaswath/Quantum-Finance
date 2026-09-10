import React, { useEffect, useId, useState } from 'react'
import { ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { GlassCard } from '../GlassCard'
import { formatINR } from '../../utils/formatCurrency'
import {
  CategoryLegendItem,
  DONUT_LEGEND_MAX_HEIGHT,
  DonutCenterLabel,
  renderDonutActiveShape,
  renderDonutInactiveShape,
  sanitizeChartId,
} from './chartPrimitives'

interface DashboardDonutPanelProps {
  title: string
  subtitle?: string
  totalLabel: string
  totalValue: number
  totalColorClass: string
  data: CategoryLegendItem[]
  emptyMessage: string
  valueColorClass?: string
  accentClass?: string
}

export const DashboardDonutPanel: React.FC<DashboardDonutPanelProps> = ({
  title,
  subtitle,
  totalLabel,
  totalValue,
  totalColorClass,
  data,
  emptyMessage,
  valueColorClass,
  accentClass = 'pf-chart-accent-brand',
}) => {
  const chartId = sanitizeChartId(useId())
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const activeIndex = selectedIndex ?? hoverIndex ?? undefined
  const focusedCategory = activeIndex !== undefined ? data[activeIndex] : null
  const resolvedValueColorClass = valueColorClass ?? 'pf-text'

  const handleCategorySelect = (index: number) => {
    setSelectedIndex((prev) => (prev === index ? null : index))
  }

  useEffect(() => {
    setSelectedIndex(null)
    setHoverIndex(null)
  }, [data])

  return (
    <GlassCard elevated className={`pf-chart-panel h-full flex flex-col min-h-[20rem] overflow-hidden ${accentClass}`}>
      <div className="flex items-start justify-between border-b border-border-subtle pb-3 mb-3 flex-shrink-0 gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-bold uppercase tracking-wider font-mono truncate pf-text">{title}</h3>
          {subtitle && <p className="mt-0.5 text-[10px] pf-text-muted font-sans">{subtitle}</p>}
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-[10px] uppercase tracking-wide pf-text-muted">Total</p>
          <p className={`text-sm font-mono font-extrabold ${totalColorClass}`}>{formatINR(totalValue)}</p>
        </div>
      </div>

      <div className="flex flex-1 flex-col sm:flex-row items-center sm:items-stretch gap-5 min-h-0 overflow-hidden">
        <div className="relative flex-shrink-0 mx-auto sm:mx-0 pf-chart-wrap--donut pf-chart-wrap--donut-premium">
          {data.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <defs>
                    {data.map((entry, index) => (
                      <linearGradient
                        key={`${entry.name}-grad`}
                        id={`${chartId}-slice-${index}`}
                        x1="0"
                        y1="0"
                        x2="1"
                        y2="1"
                      >
                        <stop offset="0%" stopColor={entry.color} stopOpacity={1} />
                        <stop offset="100%" stopColor={entry.color} stopOpacity={0.62} />
                      </linearGradient>
                    ))}
                    <radialGradient id={`${chartId}-track`} cx="50%" cy="50%" r="50%">
                      <stop offset="68%" stopColor="transparent" />
                      <stop offset="69%" stopColor="var(--pf-border-subtle)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--pf-border-subtle)" stopOpacity={0.12} />
                    </radialGradient>
                  </defs>
                  <Pie
                    data={[{ value: 1 }]}
                    dataKey="value"
                    cx="50%"
                    cy="50%"
                    innerRadius={84}
                    outerRadius={88}
                    fill={`url(#${chartId}-track)`}
                    stroke="none"
                    isAnimationActive={false}
                  />
                  <Pie
                    data={data}
                    innerRadius={58}
                    outerRadius={82}
                    paddingAngle={2.5}
                    dataKey="value"
                    nameKey="name"
                    activeIndex={activeIndex}
                    activeShape={renderDonutActiveShape}
                    inactiveShape={(props) => renderDonutInactiveShape(props, activeIndex)}
                    onMouseEnter={(_, index) => setHoverIndex(index)}
                    onMouseLeave={() => setHoverIndex(null)}
                    onClick={(_, index) => handleCategorySelect(index)}
                    style={{ cursor: 'pointer' }}
                    animationBegin={0}
                    animationDuration={700}
                  >
                    {data.map((entry, index) => (
                      <Cell
                        key={`cell-${entry.name}-${index}`}
                        fill={`url(#${chartId}-slice-${index})`}
                        stroke="var(--pf-surface-elevated)"
                        strokeWidth={1}
                      />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <DonutCenterLabel
                focusedCategory={focusedCategory}
                totalLabel={totalLabel}
                totalValue={totalValue}
              />
            </>
          ) : (
            <div className="w-full h-full rounded-full border border-dashed border-border-subtle flex items-center justify-center text-[10px] pf-text-muted text-center px-4">
              {emptyMessage}
            </div>
          )}
        </div>

        <div
          className="flex-1 w-full min-h-0 overflow-y-auto pr-1 space-y-2 font-mono text-xs"
          style={{ maxHeight: DONUT_LEGEND_MAX_HEIGHT }}
        >
          {data.length === 0 ? (
            <p className="pf-text-muted text-center py-6">{emptyMessage}</p>
          ) : (
            data.map((cat, index) => {
              const isHighlighted = activeIndex === index
              return (
                <div
                  key={cat.name}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleCategorySelect(index)}
                  onMouseEnter={() => setHoverIndex(index)}
                  onMouseLeave={() => setHoverIndex(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleCategorySelect(index)
                    }
                  }}
                  className={`rounded-xl border p-2.5 cursor-pointer transition-all ${
                    isHighlighted
                      ? 'border-brand/40 bg-surface-elevated ring-2 ring-brand/20 shadow-sm'
                      : 'border-border-subtle bg-surface-muted/70 hover:border-border-strong'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0 ring-2 ring-surface-elevated"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="font-sans font-medium text-xs truncate pf-text-secondary">{cat.name}</span>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="pf-text-muted text-[11px] tabular-nums">{cat.sharePct}%</span>
                      <span className={`font-bold text-xs tabular-nums ${resolvedValueColorClass}`}>
                        {formatINR(cat.value)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full overflow-hidden bg-surface-elevated border border-border-subtle">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(cat.sharePct, 4)}%`, backgroundColor: cat.color }}
                    />
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </GlassCard>
  )
}
