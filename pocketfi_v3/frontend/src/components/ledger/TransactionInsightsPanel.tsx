import React, { useMemo } from 'react'
import { Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { GlassCard } from '../GlassCard'
import { DashboardDonutPanel } from '../dashboard/DashboardDonutPanel'
import { DashboardCashFlowChart, DashboardSpendingTrajectoryChart } from '../dashboard/DashboardTrendCharts'
import { CHART_COLORS, resolveCategoryChartColor } from '../../utils/chartColors'
import { formatINR, formatINRCompact } from '../../utils/formatCurrency'
import { ledgerPeriodLabel, ledgerPeriodMonthCount } from './LedgerPeriodFilter'

type Props = {
  insights: any
  summary: any
  period: string
  selectedMonth: number
  selectedYear: number
  customStart: string
  customEnd: string
  theme?: 'dark' | 'light'
}

function mapCategoryData(items: Array<{ name: string; value: number }>) {
  const total = items.reduce((s, i) => s + i.value, 0)
  return items.map((item, idx) => ({
    name: item.name,
    value: item.value,
    color: resolveCategoryChartColor(item.name, idx, { Miscellaneous: CHART_COLORS.neutral }),
    sharePct: total > 0 ? Math.round((item.value / total) * 100) : 0,
  }))
}

export const TransactionInsightsPanel: React.FC<Props> = ({
  insights,
  summary,
  period,
  selectedMonth,
  selectedYear,
  customStart,
  customEnd,
  theme = 'dark',
}) => {
  const rangeLabel = ledgerPeriodLabel(period, selectedMonth, selectedYear, customStart, customEnd)
  const expenseItems = (insights?.expense_by_category || []).map((i: any) => ({
    name: i.name,
    value: Number(i.value || 0),
  }))
  const incomeItems = (insights?.income_by_category || []).map((i: any) => ({
    name: i.name,
    value: Number(i.value || 0),
  }))
  const expenseTotal = expenseItems.reduce((s: number, i: { value: number }) => s + i.value, 0)
  const incomeTotal = incomeItems.reduce((s: number, i: { value: number }) => s + i.value, 0)
  const trend = (insights?.monthly_trend || []).map((row: any) => ({
    month: row.month,
    income: Number(row.income || 0),
    expenses: Number(row.expenses || 0),
  }))

  const monthCount = ledgerPeriodMonthCount(period, trend.length)
  const totalIncome = Number(summary?.total_income ?? incomeTotal)
  const totalExpenses = Number(summary?.total_expenses ?? expenseTotal)
  const netFlow = totalIncome - totalExpenses
  const isPos = netFlow >= 0
  const txCount = Number(summary?.transaction_count ?? 0)
  const expensePctOfIncome = totalIncome > 0 ? Math.round((totalExpenses / totalIncome) * 100) : 0
  const savingsRate = totalIncome > 0 ? Math.round((netFlow / totalIncome) * 100) : 0

  const lastUpdated = useMemo(() => {
    if (summary?.end_date) {
      try {
        return `Last updated ${new Date(`${summary.end_date}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
      } catch {
        return undefined
      }
    }
    return undefined
  }, [summary?.end_date])

  const topCats = expenseItems.slice(0, 8).map((c: { name: string }) => c.name)
  const trajectoryData = (insights?.monthly_trend || []).map((row: any) => {
    const record: Record<string, string | number> = { month: row.month }
    topCats.forEach((cat: string) => {
      record[cat] = Number(row.categories?.[cat] || 0)
    })
    return record
  })
  const trajectoryLegend = topCats.map((name: string, idx: number) => ({
    name,
    color: resolveCategoryChartColor(name, idx, {}),
  }))

  const dateRangeCaption =
    summary?.start_date && summary?.end_date
      ? `${summary.start_date} – ${summary.end_date}`
      : rangeLabel

  return (
    <div className="space-y-4 font-sans">
      <div>
        <h2 className="text-base font-extrabold pf-text">Money Insights</h2>
        <p className="text-[11px] pf-text-muted font-mono mt-0.5">
          {dateRangeCaption}
          {lastUpdated ? ` · ${lastUpdated}` : ''}
        </p>
      </div>

      <DashboardDonutPanel
        title={`Expenses by Category · ${rangeLabel}`}
        subtitle={rangeLabel}
        totalLabel="Total"
        totalValue={expenseTotal}
        totalColorClass="pf-text-expense"
        data={mapCategoryData(expenseItems)}
        emptyMessage="No expenses in this period"
        valueColorClass="pf-text-expense"
        accentClass="pf-chart-accent-expense"
      />

      <DashboardDonutPanel
        title={`Income by Category · ${rangeLabel}`}
        subtitle={rangeLabel}
        totalLabel="Total"
        totalValue={incomeTotal}
        totalColorClass="pf-text-income"
        data={mapCategoryData(incomeItems)}
        emptyMessage="No income in this period"
        valueColorClass="pf-text-income"
        accentClass="pf-chart-accent-income"
      />

      {expenseItems.length > 0 ? (
        <GlassCard className="p-4">
          <p className="text-[10px] font-bold uppercase pf-text-muted mb-3">Monthly average by category · {rangeLabel}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2">
            {expenseItems.map((row: { name: string; value: number }, idx: number) => {
              const avg = row.value / monthCount
              const color = resolveCategoryChartColor(row.name, idx, {})
              return (
                <div key={row.name} className="flex items-center justify-between gap-2 text-xs font-mono py-1">
                  <span className="inline-flex items-center gap-2 min-w-0 pf-text truncate">
                    <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: color }} />
                    {row.name}
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="pf-text-muted">{formatINRCompact(avg)}/mo</span>
                    <span className="mx-1 pf-text-muted">·</span>
                    <span className="font-bold">{formatINR(row.value)}</span>
                  </span>
                </div>
              )
            })}
          </div>
        </GlassCard>
      ) : null}

      <GlassCard className="p-3 min-h-[280px]">
        <DashboardCashFlowChart data={trend} theme={theme} />
      </GlassCard>

      {trajectoryLegend.length > 0 ? (
        <GlassCard className="p-3 min-h-[280px]">
          <DashboardSpendingTrajectoryChart
            data={trajectoryData}
            legendItems={trajectoryLegend}
            theme={theme}
            title={`Monthly Spending by Category · ${rangeLabel}`}
            subtitle={`Stacked spending by category · ${rangeLabel.toLowerCase()}`}
          />
        </GlassCard>
      ) : null}
    </div>
  )
}
