import React, { useEffect, useId, useState } from 'react'
import { ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { GlassCard } from '../GlassCard'
import { formatINR } from '../../utils/formatCurrency'
import {
  CategoryLegendItem,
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
  embedded?: boolean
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
  embedded = false,
}) => {
  const chartId = sanitizeChartId(useId())
  const titleId = `${chartId}-title`
  const summaryId = `${chartId}-summary`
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

  const Shell: React.FC<{ className: string; children: React.ReactNode }> = ({ className, children }) =>
    embedded ? <div className={className}>{children}</div> : <GlassCard elevated className={className}>{children}</GlassCard>

  return (
    <Shell className={`pf-chart-panel h-full flex flex-col overflow-hidden ${accentClass}`}>
      <div className="pf-chart-header flex-shrink-0">
        <div className="min-w-0">
          <h3 id={titleId} className="text-sm font-semibold pf-text">{title}</h3>
          {subtitle && <p className="mt-1 text-xs pf-text-muted font-sans">{subtitle}</p>}
        </div>
        <div className="text-left sm:text-right">
          <p className="text-[11px] uppercase tracking-wide pf-text-muted">{totalLabel}</p>
          <p className={`text-sm font-mono font-extrabold tabular-nums ${totalColorClass}`}>{formatINR(totalValue)}</p>
        </div>
      </div>

      <div className="pf-donut-layout">
        <figure
          className="relative pf-chart-wrap--donut pf-chart-wrap--donut-premium justify-self-center sm:justify-self-start"
          aria-labelledby={titleId}
          aria-describedby={data.length > 0 ? summaryId : undefined}
        >
          {data.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart accessibilityLayer>
                  <Pie
                    data={data}
                    innerRadius={64}
                    outerRadius={92}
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
                    animationDuration={500}
                  >
                    {data.map((entry, index) => (
                      <Cell
                        key={`cell-${entry.name}-${index}`}
                        fill={entry.color}
                        stroke="var(--pf-surface-elevated)"
                        strokeWidth={1.5}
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
              <table id={summaryId} className="sr-only">
                <caption>{`${title} — ${totalLabel} ${formatINR(totalValue)}`}</caption>
                <thead>
                  <tr>
                    <th scope="col">Category</th>
                    <th scope="col">Share</th>
                    <th scope="col">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((row) => (
                    <tr key={row.name}>
                      <td>{row.name}</td>
                      <td>{row.sharePct}%</td>
                      <td>{formatINR(row.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <div className="w-full h-full rounded-full border border-dashed border-border-subtle flex items-center justify-center text-xs pf-text-muted text-center px-4">
              {emptyMessage}
            </div>
          )}
        </figure>

        <div className="pf-donut-legend font-mono text-xs">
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
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0 ring-2 ring-surface-elevated border border-border-subtle"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden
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
    </Shell>
  )
}
