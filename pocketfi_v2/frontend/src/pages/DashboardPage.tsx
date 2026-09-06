import React, { useState, useEffect, useMemo } from 'react'
import { GlassCard } from '../components/GlassCard'
import { WealthSummaryCard } from '../components/WealthSummaryCard'
import { GoalsProgressCard } from '../components/GoalsProgressCard'
import { TrendingUp, TrendingDown, Briefcase, Lightbulb, Loader2, Sparkles, Target, Lock } from 'lucide-react'
import { ResponsiveContainer, PieChart, Pie, Cell, Sector, BarChart, Bar, XAxis, YAxis, Tooltip, AreaChart, Area } from 'recharts'
import { UserProfile, ThemePreset } from '../types'
import { fetchDashboardSummary } from '../services/api'
import {
  getRechartsAxisStroke,
  getRechartsTooltipProps,
  seriesTooltipFormatter,
} from '../utils/chartTheme'
import { formatINR, formatINRAxis } from '../utils/formatCurrency'
import { PremiumGate } from '../components/billing/PremiumGate'
import { usePremiumAccess } from '../core/billing/usePremiumAccess'
import { openUpgradeModal } from '../components/billing/BillingShell'
import { MobileDashboard } from '../components/dashboard/MobileDashboard'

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

const CHART_HEIGHT = 220
const DONUT_SIZE = 160
const LEGEND_MAX_HEIGHT = 168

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
    valueColorClass ?? (theme === 'light' ? 'text-slate-800' : 'pf-text')
  const centerTextClass = theme === 'light' ? 'text-slate-900' : 'pf-text'
  const centerMutedClass = theme === 'light' ? 'text-slate-600' : 'pf-text-muted'
  const headerBorderClass = theme === 'light' ? 'border-slate-200' : 'border-border-subtle'
  const titleClass = theme === 'light' ? 'text-slate-900' : 'pf-text'
  const legendTextClass = theme === 'light' ? 'text-slate-800' : 'text-slate-200'
  const legendRowClass =
    theme === 'light'
      ? 'bg-slate-50 border border-slate-200'
      : 'bg-surface-muted border border-border-subtle'
  const emptyBorderClass = theme === 'light' ? 'border-slate-300' : 'border-border-subtle'
  const emptyTextClass = theme === 'light' ? 'text-slate-600' : 'pf-text-muted'
  const mutedPctClass = theme === 'light' ? 'text-slate-500' : 'pf-text-muted'
  const legendHighlightClass =
    theme === 'light'
      ? 'ring-2 ring-cyan-500/40 bg-white border-brand shadow-sm'
      : 'ring-2 ring-brand/40 bg-surface-muted border-brand/40'

  const handleCategorySelect = (index: number) => {
    setSelectedIndex((prev) => (prev === index ? null : index))
  }

  useEffect(() => {
    setSelectedIndex(null)
    setHoverIndex(null)
  }, [data])

  return (
  <GlassCard elevated className="h-full flex flex-col min-h-[18rem] overflow-hidden">
    <div className={`flex items-center justify-between border-b ${headerBorderClass} pb-2 mb-3 flex-shrink-0`}>
      <h3 className={`text-sm font-bold uppercase tracking-wider font-mono truncate pr-2 ${titleClass}`}>{title}</h3>
      <span className={`text-xs font-mono font-bold flex-shrink-0 ${totalColorClass}`}>
        Total {formatINR(totalValue)}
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
                  {formatINR(focusedCategory.value)}
                </span>
                <span className={`text-[9px] ${centerMutedClass}`}>{focusedCategory.sharePct}%</span>
              </>
            ) : (
              <>
                <span className={`text-[10px] uppercase ${centerMutedClass}`}>{totalLabel}</span>
                <span className={`text-xs font-extrabold ${centerTextClass}`}>{formatINR(totalValue)}</span>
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
                <span className={`font-bold text-xs ${resolvedValueColorClass}`}>{formatINR(cat.value)}</span>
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
  const headerBorderClass = theme === 'light' ? 'border-slate-200' : 'border-border-subtle'
  const titleClass = theme === 'light' ? 'text-slate-900' : 'pf-text'

  return (
  <GlassCard className="overflow-hidden">
    <div className={`border-b ${headerBorderClass} pb-2 mb-3 gap-2`}>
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

const CompactMetricTile: React.FC<{
  label: string
  value: string
  subtext?: string
  icon: React.ReactNode
  iconShellClass: string
  valueClass: string
  theme: ThemePreset
  footer?: React.ReactNode
  onClick?: () => void
}> = ({ label, value, subtext, icon, iconShellClass, valueClass, theme, footer, onClick }) => {
  const isLight = theme === 'light'
  const labelClass = isLight ? 'text-slate-500' : 'pf-text-muted'
  const subtextClass = isLight ? 'text-slate-600' : 'pf-text-muted'

  return (
    <GlassCard
      elevated
      className={`p-3 ${onClick ? 'cursor-pointer hover:border-brand/40 transition-all' : ''}`}
      onClick={onClick}
    >
      <div className="flex items-start gap-2.5">
        <div className={`p-2 rounded-lg border flex-shrink-0 ${iconShellClass}`}>{icon}</div>
        <div className="min-w-0 flex-1">
          <p className={`text-[10px] uppercase font-bold font-mono truncate ${labelClass}`}>{label}</p>
          <p className={`text-lg font-extrabold font-mono truncate ${valueClass}`}>{value}</p>
          {subtext && <p className={`text-[10px] font-sans mt-0.5 truncate ${subtextClass}`}>{subtext}</p>}
          {footer}
        </div>
      </div>
    </GlassCard>
  )
}

const DashboardInfoBanner: React.FC<{
  icon: React.ReactNode
  title: string
  children: React.ReactNode
  tone: 'amber' | 'purple'
  theme: ThemePreset
}> = ({ icon, title, children, tone, theme }) => {
  const isLight = theme === 'light'
  const shellClass =
    tone === 'amber'
      ? isLight
        ? 'bg-amber-50 border-amber-200 text-amber-900'
        : 'bg-warning-muted border-warning-border text-warning'
      : isLight
        ? 'bg-violet-50 border-violet-200 text-violet-900'
        : 'bg-ai-muted border-ai-border text-ai'
  const titleClass = isLight ? (tone === 'amber' ? 'text-amber-950' : 'text-violet-950') : 'pf-text'
  const iconClass =
    tone === 'amber'
      ? isLight
        ? 'text-amber-600'
        : 'text-warning'
      : isLight
        ? 'text-violet-600'
        : 'text-ai'

  return (
    <div className={`p-3 rounded-xl border text-xs font-sans flex items-start gap-2.5 ${shellClass}`}>
      <div className={`mt-0.5 flex-shrink-0 ${iconClass}`}>{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="leading-relaxed">
          <strong className={`font-bold ${titleClass}`}>{title}:</strong>{' '}
          <span className={isLight ? 'text-slate-700' : 'text-slate-200'}>{children}</span>
        </p>
      </div>
    </div>
  )
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ profile, theme = 'dark', onNavigate }) => {
  const { canAccess } = usePremiumAccess()
  const hasArthurInsights = canAccess('proactive_insights')
  const hasHealthScoreAccess = canAccess('advanced_health_score')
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
  const pageTitleClass = isLight ? 'text-slate-900' : 'pf-text'
  const pageMutedClass = isLight ? 'text-slate-600' : 'pf-text-muted'
  const filterShellClass = isLight
    ? 'bg-slate-100 border border-slate-300'
    : 'bg-surface-muted border border-border-subtle'
  const filterActiveClass = isLight
    ? 'bg-white text-slate-900 shadow-sm border border-slate-300 font-bold'
    : 'bg-white/20 text-white shadow border border-border'
  const filterIdleClass = isLight
    ? 'text-slate-600 hover:text-slate-900 border border-transparent'
    : 'pf-text-muted hover:pf-text border border-transparent'
  const scoreTrackClass = isLight ? 'bg-slate-200' : 'bg-white/10'
  const netWorthColorClass =
    netWorthValue >= 0
      ? isLight
        ? 'text-emerald-700'
        : 'text-success'
      : isLight
        ? 'text-rose-700'
        : 'text-danger'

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

  const healthScore = summary?.health_score
  const healthScoreValue = healthScore?.score ?? 0
  const arthurInsightText =
    (summary?.insights && summary.insights[0]?.message)
    || (healthScore
      ? `Savings rate is ${healthScore.inputs?.savings_rate_pct ?? 0}%. Keep tracking goals and cash flow weekly.`
      : 'Add transactions and portfolio data to unlock personalized insights.')

  if (loading && !summary) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center pf-text-muted text-sm gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Loading dashboard from your database…</span>
      </div>
    )
  }

  return (
    <>
      {/* Mobile-first command center (< lg) */}
      <div className="lg:hidden">
        <MobileDashboard
          theme={theme}
          timeFilter={timeFilter}
          onTimeFilterChange={setTimeFilter}
          onNavigate={onNavigate}
          loadError={loadError}
          netWorthValue={netWorthValue}
          totalIncome={totalRealIncomeSum}
          totalExpenses={totalRealExpenseSum}
          monthlyInflow={monthlyInflow}
          totalAssets={totalAssetsValue}
          totalLiabilities={floatVal(summary?.total_liabilities)}
          expenseCategories={expenseCategoryData}
          monthlyTrend={monthlyTrendData}
          healthScore={healthScore}
          healthScoreValue={healthScoreValue}
          arthurInsightText={arthurInsightText}
          scoreOpportunity={healthScore?.top_opportunity}
          wealth={summary?.wealth_summary || null}
          goalsSummary={summary?.goals_summary || null}
        />
      </div>

      {/* Desktop dashboard (unchanged composition) */}
      <div className="hidden lg:block space-y-4 font-sans">
      {/* HEADER TITLE & FILTER PILLS STRIP */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className={`text-xl font-extrabold tracking-tight ${pageTitleClass}`}>
            Your Financial Command Center
          </h1>
          <p className={`text-[11px] ${pageMutedClass}`}>
            Net worth, income, expenses, and PocketFi Score for {timeFilter}
          </p>
        </div>

        {/* TIME HORIZON FILTER PILLS */}
        <div className={`flex flex-wrap items-center gap-1 p-1 rounded-xl text-[11px] font-mono ${filterShellClass}`}>
          {(['This Month', 'Last Month', '3M', '6M', '12M', 'YTD'] as const).map(tf => (
            <button
              key={tf}
              onClick={() => setTimeFilter(tf)}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                timeFilter === tf ? filterActiveClass : filterIdleClass
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {loadError && (
        <div className="p-3 rounded-xl bg-danger-muted border border-danger-border border border-danger-border text-danger text-xs">
          {loadError}
        </div>
      )}

      {!loading && transactionCount === 0 && totalAssetsValue === 0 && (
        <div className="p-3 rounded-xl bg-surface-muted border border-border-subtle pf-text-muted text-xs">
          No transactions or portfolio data yet. Add accounts in Portfolio, import CSV in Ledger, or complete onboarding to populate this dashboard.
        </div>
      )}

      {/* COMPACT METRIC TILES */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
        <CompactMetricTile
          label="Net Worth"
          value={formatINR(netWorthValue)}
          subtext={`Assets ${formatINR(totalAssetsValue)} · Liab ${formatINR(floatVal(summary?.total_liabilities))}`}
          icon={<Briefcase className="w-4 h-4" />}
          iconShellClass={isLight ? 'bg-primary/10 text-primary border-primary/25' : 'bg-brand-muted border border-brand-border text-brand border-brand/30'}
          valueClass={netWorthColorClass}
          theme={theme}
        />
        <CompactMetricTile
          label={`Income (${timeFilter})`}
          value={formatINR(totalRealIncomeSum)}
          subtext={`Inflow ₹${Math.round(monthlyInflow).toLocaleString('en-IN')}/mo`}
          icon={<TrendingUp className="w-4 h-4" />}
          iconShellClass="bg-success-muted border border-success-border text-success border-success-border"
          valueClass={isLight ? 'text-emerald-700' : 'text-success'}
          theme={theme}
        />
        <CompactMetricTile
          label={`Expenses (${timeFilter})`}
          value={formatINR(totalRealExpenseSum)}
          subtext={`${expenseCategoryData.length} categories tracked`}
          icon={<TrendingDown className="w-4 h-4" />}
          iconShellClass="bg-danger-muted border border-danger-border text-danger border-danger-border"
          valueClass={isLight ? 'text-rose-700' : 'text-danger'}
          theme={theme}
        />
        {hasHealthScoreAccess ? (
          <CompactMetricTile
            label="PocketFi Score"
            value={healthScore ? `${healthScoreValue}/100` : '—'}
            subtext={healthScore ? `${healthScore.grade} · Financial health` : 'Score pending data'}
            icon={<Target className="w-4 h-4" />}
            iconShellClass={isLight ? 'bg-primary/10 text-primary border-primary/25' : 'bg-primary/20 text-primary border-primary/30'}
            valueClass="text-primary"
            theme={theme}
            footer={
              healthScore ? (
                <div className={`w-full h-1.5 rounded-full overflow-hidden mt-2 ${scoreTrackClass}`}>
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${Math.min(100, healthScoreValue)}%` }}
                  />
                </div>
              ) : undefined
            }
          />
        ) : (
          <CompactMetricTile
            label="PocketFi Score"
            value="🔒 Wealth"
            subtext="Tap to unlock Score"
            icon={<Lock className="w-4 h-4" />}
            iconShellClass={isLight ? 'bg-amber-500/10 text-amber-800 border-amber-500/25' : 'bg-warning-muted border border-warning-border text-warning'}
            valueClass={isLight ? 'text-amber-800 text-sm font-bold' : 'text-amber-400 text-sm font-bold'}
            theme={theme}
            onClick={openUpgradeModal}
            footer={
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  openUpgradeModal()
                }}
                className="mt-2 text-[10px] font-bold text-primary hover:underline block"
              >
                Unlock Score →
              </button>
            }
          />
        )}
      </div>

      {/* COMPACT INFO BANNERS */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
        <DashboardInfoBanner
          tone="amber"
          theme={theme}
          icon={<Lightbulb className="w-4 h-4" />}
          title="Live Data Synced"
        >
          Metrics computed from your ledger and portfolio for {timeFilter}.
        </DashboardInfoBanner>

        <DashboardInfoBanner
          tone="purple"
          theme={theme}
          icon={<Sparkles className="w-4 h-4" />}
          title="Arthur Insight"
        >
          {hasArthurInsights ? (
            <>
              {arthurInsightText}
              {summary?.insights && summary.insights.length > 1 && (
                <>
                  {' '}
                  {summary.insights
                    .slice(1)
                    .map((insight: { message?: string }) => insight.message)
                    .filter(Boolean)
                    .join(' ')}
                </>
              )}
            </>
          ) : (
            arthurInsightText
          )}
        </DashboardInfoBanner>
      </div>

      {healthScore?.top_opportunity && (
        <PremiumGate feature="advanced_health_score" layout="inline">
          <DashboardInfoBanner
            tone="amber"
            theme={theme}
            icon={<Target className="w-4 h-4" />}
            title="Score Opportunity"
          >
            {healthScore.top_opportunity.title}: {healthScore.top_opportunity.detail}
          </DashboardInfoBanner>
        </PremiumGate>
      )}

      {/* DOUGHNUT CHARTS ROW: EXPENSES BY CATEGORY & INCOME BY CATEGORY */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <DonutChartPanel
          title="Expenses by Category"
          totalLabel="Total"
          totalValue={totalRealExpenseSum}
          totalColorClass="text-danger"
          data={expenseCategoryData}
          emptyMessage="No expense data in this period"
          valueColorClass={isLight ? 'text-rose-600' : 'pf-text'}
          theme={theme}
        />
        <DonutChartPanel
          title="Income by Category"
          totalLabel="Total"
          totalValue={totalRealIncomeSum}
          totalColorClass="text-success"
          data={incomeCategoryData}
          emptyMessage="No income data in this period"
          valueColorClass="text-success"
          theme={theme}
        />
      </div>

      {/* WEALTH & GOALS ROW */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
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
            <YAxis stroke={axisStroke} fontSize={11} tickFormatter={(val) => formatINRAxis(val)} tickLine={false} width={48} />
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
            <YAxis stroke={axisStroke} fontSize={11} tickFormatter={(val) => formatINRAxis(val)} tickLine={false} width={48} />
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
    </>
  )
}

function floatVal(v: any) {
  return parseFloat(v || 0)
}
