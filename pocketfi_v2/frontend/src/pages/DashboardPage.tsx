import React, { useState, useEffect, useMemo } from 'react'
import { GlassCard } from '../components/GlassCard'
import { WealthSummaryCard } from '../components/WealthSummaryCard'
import { GoalsProgressCard } from '../components/GoalsProgressCard'
import { TrendingUp, TrendingDown, Briefcase, Lightbulb, ChevronRight, Loader2 } from 'lucide-react'
import { ResponsiveContainer, PieChart, Pie, Cell, Sector, BarChart, Bar, XAxis, YAxis, Tooltip, AreaChart, Area } from 'recharts'
import { UserProfile, ThemePreset } from '../types'
import { fetchDashboardSummary } from '../services/api'
import {
  getRechartsAxisStroke,
  getRechartsTooltipProps,
  seriesTooltipFormatter,
} from '../utils/chartTheme'

interface DashboardPageProps {
  profile: UserProfile | null
  theme?: ThemePreset
  onNavigate?: (path: string) => void
}

type TimeFilter = 'This Month' | 'Last Month' | '3M' | '6M' | '12M' | 'YTD'

const TIME_FILTER_TO_RANGE: Record<TimeFilter, string> = {
  'This Month': 'this_month',
  'Last Month': 'last_month',
  '3M': '3m',
  '6M': '6m',
  '12M': '12m',
  'YTD': 'ytd',
}

const CATEGORY_COLORS: Record<string, string> = {
  'Food & Dining': '#f97316',
  'Groceries & Essentials': '#84cc16',
  'Housing & Utilities': '#06b6d4',
  'Travel & Transport': '#ef4444',
  'Health & Medical': '#f59e0b',
  'Entertainment & Social': '#10b981',
  'Shopping & Personal': '#ec4899',
  'Bills & Subscriptions': '#6366f1',
  'Education & Learning': '#8b5cf6',
  'Investments & Savings': '#3b82f6',
  'Housing & Rent': '#a855f7',
  'Salary': '#10b981',
  'Other Expense': '#3b82f6',
  'Other Income': '#3b82f6',
  'Miscellaneous': '#64748b',
  // Legacy labels (existing transactions)
  'Food': '#f97316',
  'Household & Utilities': '#06b6d4',
  'Household': '#06b6d4',
  'Transport': '#ef4444',
  'Healthcare': '#f59e0b',
  'Entertainment': '#10b981',
  'Social Life & Entertainment': '#10b981',
  'Shopping': '#ec4899',
  'Shopping & Clothes': '#ec4899',
  'Investments': '#3b82f6',
  'General': '#6366f1',
}

const colorPalette = ['#3b82f6', '#10b981', '#f59e0b', '#a855f7', '#ef4444', '#06b6d4', '#6366f1', '#f97316', '#14b8a6', '#ec4899']

const CHART_HEIGHT = 256
const DONUT_SIZE = 176
const LEGEND_MAX_HEIGHT = 192

interface CategoryLegendItem {
  name: string
  value: number
  color: string
  sharePct: number
}

const renderPieActiveShape = (props: {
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
    innerRadius={props.innerRadius}
    outerRadius={(props.outerRadius || 76) + 6}
    startAngle={props.startAngle}
    endAngle={props.endAngle}
    fill={props.fill}
    stroke="#ffffff"
    strokeWidth={2}
  />
)

const renderPieInactiveShape = (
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
    opacity={activeIndex !== undefined && props.index !== activeIndex ? 0.35 : 1}
  />
)

const DonutChartPanel: React.FC<{
  title: string
  totalLabel: string
  totalValue: number
  totalColorClass: string
  data: CategoryLegendItem[]
  emptyMessage: string
  valueColorClass?: string
  theme: ThemePreset
}> = ({
  title,
  totalLabel,
  totalValue,
  totalColorClass,
  data,
  emptyMessage,
  valueColorClass,
  theme,
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const activeIndex = selectedIndex ?? hoverIndex ?? undefined
  const focusedCategory = activeIndex !== undefined ? data[activeIndex] : null

  const resolvedValueColorClass =
    valueColorClass ?? (theme === 'light' ? 'text-slate-800' : 'text-white')
  const centerTextClass = theme === 'light' ? 'text-slate-900' : 'text-white'
  const centerMutedClass = theme === 'light' ? 'text-slate-600' : 'text-[#86868b]'
  const headerBorderClass = theme === 'light' ? 'border-slate-200' : 'border-white/10'
  const titleClass = theme === 'light' ? 'text-slate-900' : 'text-white'
  const legendTextClass = theme === 'light' ? 'text-slate-800' : 'text-slate-200'
  const legendRowClass =
    theme === 'light'
      ? 'bg-slate-50 border border-slate-200'
      : 'bg-white/[0.02] border border-white/5'
  const emptyBorderClass = theme === 'light' ? 'border-slate-300' : 'border-white/10'
  const emptyTextClass = theme === 'light' ? 'text-slate-600' : 'text-[#86868b]'
  const mutedPctClass = theme === 'light' ? 'text-slate-500' : 'text-[#86868b]'
  const legendHighlightClass =
    theme === 'light'
      ? 'ring-2 ring-cyan-500/40 bg-white border-cyan-400 shadow-sm'
      : 'ring-2 ring-cyanAccent/40 bg-white/[0.08] border-cyanAccent/40'

  const handleCategorySelect = (index: number) => {
    setSelectedIndex((prev) => (prev === index ? null : index))
  }

  useEffect(() => {
    setSelectedIndex(null)
    setHoverIndex(null)
  }, [data])

  return (
  <GlassCard elevated className="h-full flex flex-col min-h-[22rem] overflow-hidden">
    <div className={`flex items-center justify-between border-b ${headerBorderClass} pb-3 mb-4 flex-shrink-0`}>
      <h3 className={`text-sm font-bold uppercase tracking-wider font-mono truncate pr-2 ${titleClass}`}>{title}</h3>
      <span className={`text-xs font-mono font-bold flex-shrink-0 ${totalColorClass}`}>
        Total ₹{formatIndianLakhs(totalValue)}
      </span>
    </div>

    <div className="flex flex-1 flex-col sm:flex-row items-center sm:items-stretch gap-4 min-h-0 overflow-hidden">
      <div
        className="relative flex-shrink-0 mx-auto sm:mx-0"
        style={{ width: DONUT_SIZE, height: DONUT_SIZE }}
      >
        {data.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                innerRadius={52}
                outerRadius={76}
                paddingAngle={3}
                dataKey="value"
                nameKey="name"
                activeIndex={activeIndex}
                activeShape={renderPieActiveShape}
                inactiveShape={(props) => renderPieInactiveShape(props, activeIndex)}
                onMouseEnter={(_, index) => setHoverIndex(index)}
                onMouseLeave={() => setHoverIndex(null)}
                onClick={(_, index) => handleCategorySelect(index)}
                style={{ cursor: 'pointer' }}
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${entry.name}-${index}`} fill={entry.color} stroke="transparent" />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className={`w-full h-full rounded-full border border-dashed ${emptyBorderClass} flex items-center justify-center text-[10px] ${emptyTextClass} text-center px-4`}>
            {emptyMessage}
          </div>
        )}
        {data.length > 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none font-mono z-10 px-2 text-center">
            {focusedCategory ? (
              <>
                <span className={`text-[9px] uppercase leading-tight ${centerMutedClass}`}>
                  {focusedCategory.name}
                </span>
                <span className={`text-xs font-extrabold ${centerTextClass}`}>
                  ₹{formatIndianLakhs(focusedCategory.value)}
                </span>
                <span className={`text-[9px] ${centerMutedClass}`}>{focusedCategory.sharePct}%</span>
              </>
            ) : (
              <>
                <span className={`text-[10px] uppercase ${centerMutedClass}`}>{totalLabel}</span>
                <span className={`text-xs font-extrabold ${centerTextClass}`}>₹{formatIndianLakhs(totalValue)}</span>
              </>
            )}
          </div>
        )}
      </div>

      <div
        className="flex-1 w-full min-h-0 overflow-y-auto pr-1 space-y-2 font-mono text-xs"
        style={{ maxHeight: LEGEND_MAX_HEIGHT }}
      >
        {data.length === 0 ? (
          <p className={`${emptyTextClass} text-center py-6`}>{emptyMessage}</p>
        ) : (
          data.map((cat, index) => {
            const isHighlighted = activeIndex === index
            return (
            <div
              key={cat.name}
              role="button"
              tabIndex={0}
              onClick={() => handleCategorySelect(index)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  handleCategorySelect(index)
                }
              }}
              className={`flex items-center justify-between gap-2 p-2 rounded-xl cursor-pointer transition-all ${legendRowClass} ${
                isHighlighted ? legendHighlightClass : ''
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color }} />
                <span className={`font-sans font-medium text-xs truncate ${legendTextClass}`}>{cat.name}</span>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className={`${mutedPctClass} text-[11px]`}>{cat.sharePct}%</span>
                <span className={`font-bold text-xs ${resolvedValueColorClass}`}>₹{formatIndianLakhs(cat.value)}</span>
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

const FixedHeightChartCard: React.FC<{
  title: string
  headerRight?: React.ReactNode
  legend?: React.ReactNode
  children: React.ReactNode
  theme?: ThemePreset
}> = ({ title, headerRight, legend, children, theme = 'dark' }) => {
  const headerBorderClass = theme === 'light' ? 'border-slate-200' : 'border-white/10'
  const titleClass = theme === 'light' ? 'text-slate-900' : 'text-white'

  return (
  <GlassCard className="overflow-hidden">
    <div className={`border-b ${headerBorderClass} pb-3 mb-4 gap-3`}>
      <div className="flex items-center justify-between gap-3">
        <h3 className={`text-sm font-bold uppercase tracking-wider font-mono ${titleClass}`}>{title}</h3>
        {headerRight}
      </div>
      {legend}
    </div>
    <div className="w-full overflow-hidden" style={{ height: CHART_HEIGHT }}>
      {children}
    </div>
  </GlassCard>
  )
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ profile, theme = 'dark', onNavigate }) => {
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('YTD')
  const [summary, setSummary] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const loadDashboardData = async (filter: TimeFilter, options?: { silent?: boolean }) => {
    if (!options?.silent) setLoading(true)
    setLoadError('')
    try {
      const data = await fetchDashboardSummary(TIME_FILTER_TO_RANGE[filter])
      setSummary(data)
    } catch (err: any) {
      console.error(err)
      setLoadError(err.response?.data?.detail || 'Could not load dashboard data.')
      setSummary(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboardData(timeFilter)
  }, [timeFilter])

  const monthlyInflow = floatVal(summary?.monthly_take_home ?? profile?.monthly_take_home) || 350000
  const totalRealIncomeSum = floatVal(summary?.total_income)
  const totalRealExpenseSum = floatVal(summary?.total_expenses)
  const totalAssetsValue = floatVal(summary?.total_assets)
  const netWorthValue = floatVal(summary?.net_worth)
  const transactionCount = summary?.transaction_count || 0

  const expenseCategoryData = useMemo(() => {
    const items = summary?.expense_by_category || []
    const total = totalRealExpenseSum || items.reduce((sum: number, item: any) => sum + floatVal(item.value), 0)
    return items.map((item: any, idx: number) => {
      const val = floatVal(item.value)
      return {
        name: item.name,
        value: val,
        color: CATEGORY_COLORS[item.name] || colorPalette[idx % colorPalette.length],
        sharePct: Math.round((val / Math.max(1, total)) * 100),
      }
    })
  }, [summary, totalRealExpenseSum])

  const incomeCategoryData = useMemo(() => {
    const items = summary?.income_by_category || []
    const total = totalRealIncomeSum || items.reduce((sum: number, item: any) => sum + floatVal(item.value), 0)
    return items.map((item: any, idx: number) => {
      const val = floatVal(item.value)
      return {
        name: item.name,
        value: val,
        color: CATEGORY_COLORS[item.name] || colorPalette[idx % colorPalette.length],
        sharePct: Math.round((val / Math.max(1, total)) * 100),
      }
    })
  }, [summary, totalRealIncomeSum])

  const monthlyTrendData = useMemo(
    () =>
      (summary?.monthly_trend || []).map((row: any) => ({
        month: row.month,
        income: floatVal(row.income),
        expenses: floatVal(row.expenses),
      })),
    [summary],
  )

  const topExpenseCategories = expenseCategoryData.slice(0, 6).map((c: any) => c.name)

  const trajectoryCategoryLegend = useMemo(
    () =>
      topExpenseCategories.map((cat: string, idx: number) => ({
        name: cat,
        color: CATEGORY_COLORS[cat] || expenseCategoryData[idx]?.color || colorPalette[idx % colorPalette.length],
      })),
    [topExpenseCategories, expenseCategoryData],
  )

  const chartTooltip = getRechartsTooltipProps(theme)
  const axisStroke = getRechartsAxisStroke(theme)
  const isLight = theme === 'light'
  const pageTitleClass = isLight ? 'text-slate-900' : 'text-white'
  const pageMutedClass = isLight ? 'text-slate-600' : 'text-[#86868b]'
  const filterShellClass = isLight
    ? 'bg-slate-100 border border-slate-300'
    : 'bg-black/40 border border-white/10'
  const filterActiveClass = isLight
    ? 'bg-white text-slate-900 shadow-sm border border-slate-300 font-bold'
    : 'bg-white/20 text-white shadow border border-white/20'
  const filterIdleClass = isLight
    ? 'text-slate-600 hover:text-slate-900 border border-transparent'
    : 'text-[#86868b] hover:text-white border border-transparent'

  const monthlyAreaSpendingData = useMemo(
    () =>
      (summary?.monthly_trend || []).map((row: any) => {
        const record: Record<string, any> = { month: row.month }
        topExpenseCategories.forEach((cat: string) => {
          record[cat] = floatVal(row.categories?.[cat])
        })
        return record
      }),
    [summary, topExpenseCategories],
  )

  if (loading && !summary) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-[#86868b] text-sm gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Loading dashboard from your database…</span>
      </div>
    )
  }

  return (
    <div className="space-y-6 font-sans">
      {/* HEADER TITLE & FILTER PILLS STRIP */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className={`text-2xl font-extrabold tracking-tight flex items-center gap-2 ${pageTitleClass}`}>
            <span>Money Insights & Portfolio Dashboard</span>
          </h1>
          <p className={`text-xs ${pageMutedClass}`}>Dynamic User Metrics, Income/Expense Trends & Portfolio Distribution</p>
        </div>

        {/* TIME HORIZON FILTER PILLS */}
        <div className={`flex flex-wrap items-center gap-1.5 p-1 rounded-xl text-xs font-mono ${filterShellClass}`}>
          {(['This Month', 'Last Month', '3M', '6M', '12M', 'YTD'] as const).map(tf => (
            <button
              key={tf}
              onClick={() => setTimeFilter(tf)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                timeFilter === tf ? filterActiveClass : filterIdleClass
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {loadError && (
        <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs">
          {loadError}
        </div>
      )}

      {!loading && transactionCount === 0 && totalAssetsValue === 0 && (
        <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 text-[#86868b] text-xs">
          No transactions or portfolio data yet. Add accounts in Portfolio, import CSV in Ledger, or complete onboarding to populate this dashboard.
        </div>
      )}

      {/* TOP 3 SUMMARY METRIC CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono">
        {/* TOTAL INCOME CARD */}
        <GlassCard elevated className="bg-gradient-to-br from-emerald-500/10 via-white/[0.02] to-transparent">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] text-[#86868b] uppercase font-bold">Total Income ({timeFilter})</p>
              <p className="text-2xl font-extrabold text-emerald-400">
                ₹{formatIndianLakhs(totalRealIncomeSum)}
              </p>
            </div>
          </div>
          <p className="text-xs text-[#86868b] font-sans">
            Monthly Inflow: ₹{Math.round(monthlyInflow).toLocaleString('en-IN')}/mo
          </p>
        </GlassCard>

        {/* TOTAL EXPENSES CARD */}
        <GlassCard elevated className="bg-gradient-to-br from-rose-500/10 via-white/[0.02] to-transparent">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2.5 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/30">
              <TrendingDown className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] text-[#86868b] uppercase font-bold">Total Expenses ({timeFilter})</p>
              <p className="text-2xl font-extrabold text-rose-400">
                ₹{formatIndianLakhs(totalRealExpenseSum)}
              </p>
            </div>
          </div>
          <p className="text-xs text-[#86868b] font-sans">
            Across {expenseCategoryData.length} User Categories
          </p>
        </GlassCard>

        {/* TOTAL INVESTED / ASSET PORTFOLIO CARD */}
        <GlassCard elevated className="bg-gradient-to-br from-cyan-500/10 via-purple-500/10 to-transparent border-cyan-500/20">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] text-[#86868b] uppercase font-bold">Net Worth (Portfolio)</p>
              <p className="text-2xl font-extrabold text-cyanAccent">
                ₹{formatIndianLakhs(netWorthValue)}
              </p>
            </div>
          </div>
          <p className="text-xs text-cyan-300 font-sans">
            Assets ₹{formatIndianLakhs(totalAssetsValue)} • Liabilities ₹{formatIndianLakhs(floatVal(summary?.total_liabilities))}
          </p>
        </GlassCard>
      </div>

      {/* INSIGHT WARNING CALLOUT BANNER */}
      <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-sans flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Lightbulb className="w-5 h-5 text-amber-400 flex-shrink-0" />
          <span>
            <strong className="font-bold text-white">Live Data Synced:</strong> Metrics computed from your ledger and portfolio for {timeFilter}.
          </span>
        </div>
        <ChevronRight className="w-4 h-4 text-amber-400 cursor-pointer" />
      </div>

      {/* DOUGHNUT CHARTS ROW: EXPENSES BY CATEGORY & INCOME BY CATEGORY */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <DonutChartPanel
          title="Expenses by Category"
          totalLabel="Total"
          totalValue={totalRealExpenseSum}
          totalColorClass="text-rose-400"
          data={expenseCategoryData}
          emptyMessage="No expense data in this period"
          valueColorClass={isLight ? 'text-rose-600' : 'text-white'}
          theme={theme}
        />
        <DonutChartPanel
          title="Income by Category"
          totalLabel="Total"
          totalValue={totalRealIncomeSum}
          totalColorClass="text-emerald-400"
          data={incomeCategoryData}
          emptyMessage="No income data in this period"
          valueColorClass="text-emerald-400"
          theme={theme}
        />
      </div>

      {/* WEALTH & GOALS ROW */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        <WealthSummaryCard
          wealth={summary?.wealth_summary || null}
          theme={theme}
          onNavigate={onNavigate}
        />
        <GoalsProgressCard
          goalsSummary={summary?.goals_summary || null}
          theme={theme}
          onNavigate={onNavigate}
        />
      </div>

      {/* MONTHLY TREND: INCOME VS EXPENSES (BAR CHART) */}
      <FixedHeightChartCard
        title="Monthly Trend • Income vs Expenses"
        theme={theme}
        headerRight={
          <div className="flex items-center gap-4 text-xs font-mono flex-shrink-0">
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-emerald-500 inline-block" /> Income</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-rose-500 inline-block" /> Expenses</span>
          </div>
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={monthlyTrendData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
            <XAxis dataKey="month" stroke={axisStroke} fontSize={11} tickLine={false} />
            <YAxis stroke={axisStroke} fontSize={11} tickFormatter={(val) => `₹${formatIndianShort(val)}`} tickLine={false} width={48} />
            <Tooltip {...chartTooltip} formatter={seriesTooltipFormatter} />
            <Bar dataKey="income" name="Income" fill="#10b981" radius={[6, 6, 0, 0]} />
            <Bar dataKey="expenses" name="Expenses" fill="#f43f5e" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </FixedHeightChartCard>

      {/* MONTHLY SPENDING BY CATEGORY (STACKED AREA CHART) */}
      <FixedHeightChartCard
        title="Monthly Spending by Category • Trajectory"
        theme={theme}
        legend={
          trajectoryCategoryLegend.length > 0 ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3 text-[10px] font-mono">
              {trajectoryCategoryLegend.map((item) => (
                <span
                  key={item.name}
                  className={`inline-flex items-center gap-1.5 max-w-full ${isLight ? 'text-slate-700' : 'text-slate-300'}`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-sm flex-shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate">{item.name}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className={`mt-3 text-[10px] font-mono ${pageMutedClass}`}>No category spending in this period</p>
          )
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={monthlyAreaSpendingData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
            <XAxis dataKey="month" stroke={axisStroke} fontSize={11} tickLine={false} />
            <YAxis stroke={axisStroke} fontSize={11} tickFormatter={(val) => `₹${formatIndianShort(val)}`} tickLine={false} width={48} />
            <Tooltip {...chartTooltip} formatter={seriesTooltipFormatter} />
            {trajectoryCategoryLegend.map((item) => (
              <Area
                key={item.name}
                type="monotone"
                dataKey={item.name}
                name={item.name}
                stackId="1"
                stroke={item.color}
                fill={item.color}
                fillOpacity={0.6}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </FixedHeightChartCard>
    </div>
  )
}

function floatVal(v: any) {
  return parseFloat(v || 0)
}

function formatIndianLakhs(val: number) {
  if (val >= 10000000) {
    return `${(val / 10000000).toFixed(2)}Cr`
  } else if (val >= 100000) {
    return `${(val / 100000).toFixed(2)}L`
  } else if (val >= 1000) {
    return `${(val / 1000).toFixed(1)}K`
  }
  return val.toFixed(0)
}

function formatIndianShort(val: number) {
  if (val >= 10000000) {
    return `${(val / 10000000).toFixed(1)}Cr`
  } else if (val >= 100000) {
    return `${(val / 100000).toFixed(1)}L`
  } else if (val >= 1000) {
    return `${(val / 1000).toFixed(0)}K`
  }
  return val.toFixed(0)
}
