import React, { useId, useMemo } from 'react'
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts'
import { ThemePreset } from '../../types'
import { CHART_COLORS } from '../../utils/chartColors'
import {
  getRechartsAxisStroke,
  getRechartsGridStroke,
  seriesTooltipFormatter,
} from '../../utils/chartTheme'
import { formatINR, formatINRAxis } from '../../utils/formatCurrency'
import { DashboardChartShell } from './DashboardChartShell'
import { DashboardChartTooltip, sanitizeChartId } from './chartPrimitives'

interface MonthlyTrendRow {
  month: string
  income: number
  expenses: number
}

interface TrajectoryLegendItem {
  name: string
  color: string
}

interface DashboardCashFlowChartProps {
  data: MonthlyTrendRow[]
  theme: ThemePreset
}

export const DashboardCashFlowChart: React.FC<DashboardCashFlowChartProps> = ({ data, theme }) => {
  const chartId = sanitizeChartId(useId())
  const axisStroke = getRechartsAxisStroke(theme)
  const gridStroke = getRechartsGridStroke(theme)

  const enrichedData = useMemo(
    () =>
      data.map((row) => ({
        ...row,
        net: row.income - row.expenses,
      })),
    [data],
  )

  const totals = useMemo(() => {
    const income = data.reduce((sum, row) => sum + row.income, 0)
    const expenses = data.reduce((sum, row) => sum + row.expenses, 0)
    return { income, expenses, net: income - expenses }
  }, [data])

  return (
    <DashboardChartShell
      title="Monthly Trend • Income vs Expenses"
      subtitle="Bars show cash flow; line tracks net savings each month"
      headerRight={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="pf-chart-stat-chip pf-chart-stat-chip--income">{formatINR(totals.income)} in</span>
          <span className="pf-chart-stat-chip pf-chart-stat-chip--expense">{formatINR(totals.expenses)} out</span>
          <span className={`pf-chart-stat-chip ${totals.net >= 0 ? 'pf-chart-stat-chip--income' : 'pf-chart-stat-chip--expense'}`}>
            {formatINR(totals.net)} net
          </span>
        </div>
      }
      legend={
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-3 text-[10px] font-mono">
          <span className="inline-flex items-center gap-1.5 pf-text-secondary">
            <span className="pf-chart-legend-swatch pf-chart-legend-swatch--income" /> Income
          </span>
          <span className="inline-flex items-center gap-1.5 pf-text-secondary">
            <span className="pf-chart-legend-swatch pf-chart-legend-swatch--expense" /> Expenses
          </span>
          <span className="inline-flex items-center gap-1.5 pf-text-secondary">
            <span className="pf-chart-legend-swatch pf-chart-legend-swatch--net" /> Net savings
          </span>
        </div>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={enrichedData} margin={{ top: 16, right: 12, left: 0, bottom: 4 }} barGap={6} barCategoryGap="20%">
          <defs>
            <linearGradient id={`${chartId}-income`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART_COLORS.income} stopOpacity={0.95} />
              <stop offset="100%" stopColor={CHART_COLORS.income} stopOpacity={0.35} />
            </linearGradient>
            <linearGradient id={`${chartId}-expense`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART_COLORS.expense} stopOpacity={0.95} />
              <stop offset="100%" stopColor={CHART_COLORS.expense} stopOpacity={0.35} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={gridStroke} strokeDasharray="4 4" vertical={false} />
          <XAxis dataKey="month" stroke={axisStroke} fontSize={11} tickLine={false} axisLine={false} dy={6} />
          <YAxis
            stroke={axisStroke}
            fontSize={11}
            tickFormatter={(val) => formatINRAxis(val)}
            tickLine={false}
            axisLine={false}
            width={56}
          />
          <Tooltip content={<DashboardChartTooltip />} formatter={seriesTooltipFormatter} cursor={{ fill: 'var(--pf-surface-muted)', opacity: 0.28 }} />
          <Bar dataKey="income" name="Income" fill={`url(#${chartId}-income)`} radius={[8, 8, 2, 2]} maxBarSize={34} />
          <Bar dataKey="expenses" name="Expenses" fill={`url(#${chartId}-expense)`} radius={[8, 8, 2, 2]} maxBarSize={34} />
          <Line
            type="monotone"
            dataKey="net"
            name="Net savings"
            stroke={CHART_COLORS.investment}
            strokeWidth={2.5}
            dot={{ r: 3, strokeWidth: 2, fill: 'var(--pf-surface-elevated)' }}
            activeDot={{ r: 5, strokeWidth: 0, fill: CHART_COLORS.investment }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </DashboardChartShell>
  )
}

interface DashboardSpendingTrajectoryChartProps {
  data: Record<string, string | number>[]
  legendItems: TrajectoryLegendItem[]
  theme: ThemePreset
  title?: string
  subtitle?: string
}

export const DashboardSpendingTrajectoryChart: React.FC<DashboardSpendingTrajectoryChartProps> = ({
  data,
  legendItems,
  theme,
  title = 'Monthly Spending by Category • Trajectory',
  subtitle = 'Stacked areas reveal where spending momentum is building',
}) => {
  const chartId = sanitizeChartId(useId())
  const axisStroke = getRechartsAxisStroke(theme)
  const gridStroke = getRechartsGridStroke(theme)

  return (
    <DashboardChartShell
      title={title}
      subtitle={subtitle}
      legend={
        legendItems.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3 text-[10px] font-mono">
            {legendItems.map((item) => (
              <span key={item.name} className="inline-flex items-center gap-1.5 max-w-full pf-text-secondary">
                <span className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ backgroundColor: item.color }} />
                <span className="truncate">{item.name}</span>
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-[10px] font-mono pf-text-muted">No category spending in this period</p>
        )
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 16, right: 12, left: 0, bottom: 4 }}>
          <defs>
            {legendItems.map((item, index) => (
              <linearGradient key={item.name} id={`${chartId}-area-${index}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={item.color} stopOpacity={0.62} />
                <stop offset="100%" stopColor={item.color} stopOpacity={0.04} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid stroke={gridStroke} strokeDasharray="4 4" vertical={false} />
          <XAxis dataKey="month" stroke={axisStroke} fontSize={11} tickLine={false} axisLine={false} dy={6} />
          <YAxis
            stroke={axisStroke}
            fontSize={11}
            tickFormatter={(val) => formatINRAxis(val)}
            tickLine={false}
            axisLine={false}
            width={56}
          />
          <Tooltip content={<DashboardChartTooltip />} formatter={seriesTooltipFormatter} />
          {legendItems.map((item, index) => (
            <Area
              key={item.name}
              type="monotone"
              dataKey={item.name}
              name={item.name}
              stackId="1"
              stroke={item.color}
              strokeWidth={1.5}
              fill={`url(#${chartId}-area-${index})`}
              fillOpacity={1}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </DashboardChartShell>
  )
}
