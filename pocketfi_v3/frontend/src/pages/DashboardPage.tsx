import React, { useState, useEffect, useMemo } from 'react'
import { GlassCard } from '../components/GlassCard'
import { WealthSummaryCard } from '../components/WealthSummaryCard'
import { GoalsProgressCard } from '../components/GoalsProgressCard'
import { TrendingUp, TrendingDown, Briefcase, Lightbulb, Loader2, Sparkles, Target, Lock } from 'lucide-react'
import { ResponsiveContainer, PieChart, Pie, Cell, Sector, BarChart, Bar, XAxis, YAxis, Tooltip, AreaChart, Area, CartesianGrid } from 'recharts'
import { UserProfile, ThemePreset } from '../types'
import { DailyQuestCard } from '../components/engagement/DailyQuestCard'
import { DashboardEngagementHubPanel } from '../components/engagement/DashboardEngagementHub'
import { WeeklyRecapModal } from '../components/engagement/WeeklyRecapModal'
import { LearningCenterModal } from '../components/learning/LearningCenterModal'
import { LoadingState } from '../components/ui/LoadingState'
import { ErrorState } from '../components/ui/ErrorState'
import { DashboardOnboardingHero } from '../components/dashboard/DashboardOnboardingHero'
import { DashboardTimeFilters } from '../components/dashboard/DashboardTimeFilters'
import {
  getRechartsAxisStroke,
  getRechartsGridStroke,
  getRechartsTooltipProps,
  seriesTooltipFormatter,
} from '../utils/chartTheme'
import { CHART_COLORS, resolveCategoryChartColor } from '../utils/chartColors'
import { DashboardKpiCard } from '../components/dashboard/DashboardKpiCard'
import { formatINR, formatINRAxis } from '../utils/formatCurrency'
import { APP_PATHS } from '../routing/paths'
import { PremiumGate } from '../components/billing/PremiumGate'
import { usePremiumAccess } from '../core/billing/usePremiumAccess'
import { openUpgradeModal } from '../components/billing/BillingShell'
import { MobileDashboard } from '../components/dashboard/MobileDashboard'
import { fetchDashboardSummary, fetchDashboardAnalytics } from '../services/api'
import { isFinancialEmpty, floatVal } from '../utils/financialState'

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

const CATEGORY_COLOR_OVERRIDES: Record<string, string> = {
  'Food & Dining': CHART_COLORS.warning,
  'Groceries & Essentials': CHART_COLORS.secondary,
  'Housing & Utilities': CHART_COLORS.investment,
  'Travel & Transport': CHART_COLORS.expense,
  'Health & Medical': CHART_COLORS.warning,
  'Entertainment & Social': CHART_COLORS.tertiary,
  'Shopping & Personal': CHART_COLORS.ai,
  'Bills & Subscriptions': CHART_COLORS.primary,
  'Education & Learning': CHART_COLORS.ai,
  'Investments & Savings': CHART_COLORS.investment,
  'Salary': CHART_COLORS.income,
  'Other Expense': CHART_COLORS.neutral,
  'Other Income': CHART_COLORS.income,
  'Miscellaneous': CHART_COLORS.neutral,
}

const CHART_HEIGHT = 220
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
    stroke="var(--pf-surface)"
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

  const resolvedValueColorClass = valueColorClass ?? 'pf-text'
  const legendRowClass = 'bg-surface-muted border border-border-subtle'
  const legendHighlightClass = 'ring-2 ring-brand/40 bg-surface-elevated border-brand/40'

  const handleCategorySelect = (index: number) => {
    setSelectedIndex((prev) => (prev === index ? null : index))
  }

  useEffect(() => {
    setSelectedIndex(null)
    setHoverIndex(null)
  }, [data])

  return (
  <GlassCard elevated className="h-full flex flex-col min-h-[18rem] overflow-hidden">
    <div className="flex items-center justify-between border-b border-border-subtle pb-2 mb-3 flex-shrink-0">
      <h3 className="text-sm font-bold uppercase tracking-wider font-mono truncate pr-2 pf-text">{title}</h3>
      <span className={`text-xs font-mono font-bold flex-shrink-0 ${totalColorClass}`}>
        Total {formatINR(totalValue)}
      </span>
    </div>

    <div className="flex flex-1 flex-col sm:flex-row items-center sm:items-stretch gap-4 min-h-0 overflow-hidden">
      <div
        className="relative flex-shrink-0 mx-auto sm:mx-0 pf-chart-wrap--donut"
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
          <div className="w-full h-full rounded-full border border-dashed border-border-subtle flex items-center justify-center text-[10px] pf-text-muted text-center px-4">
            {emptyMessage}
          </div>
        )}
        {data.length > 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none font-mono z-10 px-2 text-center">
            {focusedCategory ? (
              <>
                <span className="text-[9px] uppercase leading-tight pf-text-muted">
                  {focusedCategory.name}
                </span>
                <span className="text-xs font-extrabold pf-text">
                  {formatINR(focusedCategory.value)}
                </span>
                <span className="text-[9px] pf-text-muted">{focusedCategory.sharePct}%</span>
              </>
            ) : (
              <>
                <span className="text-[10px] uppercase pf-text-muted">{totalLabel}</span>
                <span className="text-xs font-extrabold pf-text">{formatINR(totalValue)}</span>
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
                <span className="font-sans font-medium text-xs truncate pf-text-secondary">{cat.name}</span>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className="pf-text-muted text-[11px]">{cat.sharePct}%</span>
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
  return (
  <GlassCard className="overflow-hidden">
    <div className="border-b border-border-subtle pb-2 mb-3 gap-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold uppercase tracking-wider font-mono pf-text">{title}</h3>
        {headerRight}
      </div>
      {legend}
    </div>
    <div className="w-full overflow-hidden pf-chart-wrap" style={{ height: CHART_HEIGHT }}>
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
  return (
    <GlassCard
      elevated
      className={`p-3 ${onClick ? 'cursor-pointer hover:border-brand/40 transition-all' : ''}`}
      onClick={onClick}
    >
      <div className="flex items-start gap-2.5">
        <div className={`p-2 rounded-lg border flex-shrink-0 ${iconShellClass}`}>{icon}</div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] uppercase font-bold font-mono truncate pf-text-muted">{label}</p>
          <p className={`text-lg font-extrabold font-mono truncate ${valueClass}`}>{value}</p>
          {subtext && <p className="text-[10px] font-sans mt-0.5 truncate pf-text-muted">{subtext}</p>}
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
}> = ({ icon, title, children, tone }) => {
  const shellClass =
    tone === 'amber'
      ? 'pf-banner pf-banner-warning'
      : 'pf-banner pf-banner-ai'
  const iconClass = tone === 'amber' ? 'pf-text-warning' : 'pf-text-ai'

  return (
    <div className={`rounded-xl border text-xs font-sans flex items-start gap-2.5 p-3 ${shellClass}`}>
      <div className={`mt-0.5 flex-shrink-0 ${iconClass}`}>{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="leading-relaxed">
          <strong className="font-bold pf-text">{title}:</strong>{' '}
          <span className="pf-text-secondary">{children}</span>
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
  const [analytics, setAnalytics] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [isLearningOpen, setIsLearningOpen] = useState(false)
  const [isRecapOpen, setIsRecapOpen] = useState(false)

  const loadDashboardData = async (filter: TimeFilter, options?: { silent?: boolean }) => {
    if (!options?.silent) setLoading(true)
    setLoadError('')
    const range = TIME_FILTER_TO_RANGE[filter]
    try {
      const data = await fetchDashboardSummary(range)
      setSummary(data)
      setLoading(false)
      setAnalyticsLoading(true)
      fetchDashboardAnalytics(range)
        .then(setAnalytics)
        .catch(() => setAnalytics(null))
        .finally(() => setAnalyticsLoading(false))
    } catch (err: any) {
      console.error(err)
      setLoadError(err.response?.data?.detail || 'Could not load dashboard data.')
      setSummary(null)
      setAnalytics(null)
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

  const chartSummary = analytics || summary
  const expenseCategoryData = useMemo(() => {
    const items = chartSummary?.expense_by_category || []
    const total = totalRealExpenseSum || items.reduce((sum: number, item: any) => sum + floatVal(item.value), 0)
    return items.map((item: any, idx: number) => {
      const val = floatVal(item.value)
      return {
        name: item.name,
        value: val,
        color: resolveCategoryChartColor(item.name, idx, CATEGORY_COLOR_OVERRIDES),
        sharePct: Math.round((val / Math.max(1, total)) * 100),
      }
    })
  }, [chartSummary, totalRealExpenseSum])

  const incomeCategoryData = useMemo(() => {
    const items = chartSummary?.income_by_category || []
    const total = totalRealIncomeSum || items.reduce((sum: number, item: any) => sum + floatVal(item.value), 0)
    return items.map((item: any, idx: number) => {
      const val = floatVal(item.value)
      return {
        name: item.name,
        value: val,
        color: resolveCategoryChartColor(item.name, idx, CATEGORY_COLOR_OVERRIDES),
        sharePct: Math.round((val / Math.max(1, total)) * 100),
      }
    })
  }, [chartSummary, totalRealIncomeSum])

  const monthlyTrendData = useMemo(
    () =>
      (chartSummary?.monthly_trend || []).map((row: any) => ({
        month: row.month,
        income: floatVal(row.income),
        expenses: floatVal(row.expenses),
      })),
    [chartSummary],
  )

  const topExpenseCategories = expenseCategoryData.slice(0, 6).map((c: any) => c.name)

  const trajectoryCategoryLegend = useMemo(
    () =>
      topExpenseCategories.map((cat: string, idx: number) => ({
        name: cat,
        color: resolveCategoryChartColor(cat, idx, CATEGORY_COLOR_OVERRIDES),
      })),
    [topExpenseCategories, expenseCategoryData],
  )

  const chartTooltip = getRechartsTooltipProps(theme)
  const axisStroke = getRechartsAxisStroke(theme)
  const netWorthColorClass = netWorthValue >= 0 ? 'pf-text-income' : 'pf-text-expense'

  const monthlyAreaSpendingData = useMemo(
    () =>
      (chartSummary?.monthly_trend || []).map((row: any) => {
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

  const showOnboarding = !loading && isFinancialEmpty(summary)

  const gridStroke = getRechartsGridStroke(theme)

  if (loading && !summary) {
    return <LoadingState variant="hero" label="Loading your dashboard…" className="min-h-[50vh]" />
  }

  if (loadError && !summary) {
    return (
      <ErrorState
        message={loadError}
        onRetry={() => loadDashboardData(timeFilter)}
        className="min-h-[50vh]"
      />
    )
  }

  return (
    <>
      {/* Modals for 60s Learning Bites & Weekly Money Date */}
      <WeeklyRecapModal
        isOpen={isRecapOpen}
        onClose={() => setIsRecapOpen(false)}
      />
      <LearningCenterModal
        isOpen={isLearningOpen}
        onClose={() => setIsLearningOpen(false)}
      />

      {/* Mobile-first command center (< lg) */}
      {!showOnboarding && (
        <div className="lg:hidden mb-4">
          <DashboardEngagementHubPanel
            onOpenLearning={() => setIsLearningOpen(true)}
            onNavigateRoute={onNavigate}
          />
        </div>
      )}
      <div className="lg:hidden space-y-4">
        <MobileDashboard
          theme={theme}
          timeFilter={timeFilter}
          onTimeFilterChange={setTimeFilter}
          onNavigate={onNavigate}
          loadError={loadError}
          loading={analyticsLoading && !analytics}
          showOnboarding={showOnboarding}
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
          wealth={chartSummary?.wealth_summary || summary?.wealth_summary || null}
          goalsSummary={chartSummary?.goals_summary || summary?.goals_summary || null}
        />
        <DailyQuestCard
          onOpenLearning={() => setIsLearningOpen(true)}
          onOpenRecap={() => setIsRecapOpen(true)}
          onNavigateRoute={onNavigate}
        />
      </div>

      {/* Desktop dashboard */}
      <div className="hidden lg:block pf-dashboard-shell space-y-4 font-sans">
      {!showOnboarding && (
        <DashboardEngagementHubPanel
          onOpenLearning={() => setIsLearningOpen(true)}
          onNavigateRoute={onNavigate}
        />
      )}
      {/* HEADER TITLE & FILTER PILLS STRIP */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight pf-text">
            Your Financial Command Center
          </h1>
          <p className="text-[11px] pf-text-muted">
            Net worth, income, expenses, and PocketFi Score for {timeFilter}
          </p>
        </div>

        {/* TIME HORIZON FILTER PILLS */}
        <DashboardTimeFilters value={timeFilter} onChange={setTimeFilter} />
      </div>

      {loadError && (
        <div className="p-3 rounded-xl bg-danger-muted border border-danger-border text-danger text-xs">
          {loadError}
        </div>
      )}

      {showOnboarding ? (
        <DashboardOnboardingHero
          onConnectAccount={() => onNavigate?.('/assets')}
          onAddManually={() => onNavigate?.(APP_PATHS.ledger)}
        />
      ) : (
      <>
      <div className="pf-kpi-grid font-mono">
        <DashboardKpiCard
          variant="hero"
          label="Net Worth"
          badge={timeFilter}
          value={formatINR(netWorthValue)}
          icon={<Briefcase className="w-3.5 h-3.5" />}
          footer={
            <>
              <span>Assets: <strong>{formatINR(totalAssetsValue)}</strong></span>
              <span>Liab: <strong>{formatINR(floatVal(summary?.total_liabilities))}</strong></span>
            </>
          }
        />

        <DashboardKpiCard
          variant="income"
          label={`Income (${timeFilter})`}
          value={formatINR(totalRealIncomeSum)}
          icon={<TrendingUp className="w-3.5 h-3.5" />}
          footer={`Inflow ₹${Math.round(monthlyInflow).toLocaleString('en-IN')}/mo`}
        />

        <DashboardKpiCard
          variant="expense"
          label={`Expenses (${timeFilter})`}
          value={formatINR(totalRealExpenseSum)}
          icon={<TrendingDown className="w-3.5 h-3.5" />}
          footer={`${expenseCategoryData.length} categories tracked`}
        />

        {hasHealthScoreAccess ? (
          <DashboardKpiCard
            variant="brand"
            label="PocketFi Score"
            value={healthScore ? `${healthScoreValue}/100` : '—'}
            icon={<Target className="w-3.5 h-3.5" />}
            footer={
              healthScore ? (
                <div className="space-y-1 w-full">
                  <div className="flex items-center justify-between text-[10px] pf-text-muted font-sans">
                    <span className="truncate">{healthScore.grade} · Financial Health</span>
                    <span className="flex-shrink-0">{healthScoreValue}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full overflow-hidden bg-surface-muted border border-border-subtle">
                    <div className="h-full bg-brand transition-all" style={{ width: `${Math.min(100, healthScoreValue)}%` }} />
                  </div>
                </div>
              ) : (
                'Score pending data'
              )
            }
          />
        ) : (
          <DashboardKpiCard
            variant="locked"
            label="PocketFi Score"
            value="🔒 Wealth Score"
            onClick={() => openUpgradeModal()}
            icon={<Lock className="w-3.5 h-3.5" />}
            footer={<span className="text-brand font-bold font-sans">Unlock Score →</span>}
          />
        )}
      </div>

      {/* COMPACT INFO BANNERS */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
        <DashboardInfoBanner
          tone="amber"
          icon={<Lightbulb className="w-4 h-4" />}
          title="Live Data Synced"
        >
          Metrics computed from your ledger and portfolio for {timeFilter}.
        </DashboardInfoBanner>

        <DashboardInfoBanner
          tone="purple"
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
          totalColorClass="pf-text-expense"
          data={expenseCategoryData}
          emptyMessage="No expense data in this period"
          valueColorClass="pf-text-expense"
          theme={theme}
        />
        <DonutChartPanel
          title="Income by Category"
          totalLabel="Total"
          totalValue={totalRealIncomeSum}
          totalColorClass="pf-text-income"
          data={incomeCategoryData}
          emptyMessage="No income data in this period"
          valueColorClass="pf-text-income"
          theme={theme}
        />
      </div>

      {/* WEALTH & GOALS ROW */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
        <WealthSummaryCard
          wealth={chartSummary?.wealth_summary || summary?.wealth_summary || null}
          theme={theme}
          onNavigate={onNavigate}
        />
        <GoalsProgressCard
          goalsSummary={chartSummary?.goals_summary || summary?.goals_summary || null}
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
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm inline-block" style={{ backgroundColor: 'var(--pf-chart-income)' }} /> Income</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm inline-block" style={{ backgroundColor: 'var(--pf-chart-expense)' }} /> Expenses</span>
          </div>
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={monthlyTrendData} margin={{ top: 12, right: 12, left: 4, bottom: 4 }} barGap={4} barCategoryGap="18%">
            <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="month" stroke={axisStroke} fontSize={11} tickLine={false} axisLine={false} />
            <YAxis stroke={axisStroke} fontSize={11} tickFormatter={(val) => formatINRAxis(val)} tickLine={false} axisLine={false} width={52} />
            <Tooltip {...chartTooltip} formatter={seriesTooltipFormatter} cursor={{ fill: 'var(--pf-surface-muted)', opacity: 0.35 }} />
            <Bar dataKey="income" name="Income" fill={CHART_COLORS.income} radius={[6, 6, 0, 0]} maxBarSize={36} />
            <Bar dataKey="expenses" name="Expenses" fill={CHART_COLORS.expense} radius={[6, 6, 0, 0]} maxBarSize={36} />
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
                  className="inline-flex items-center gap-1.5 max-w-full pf-text-secondary"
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
            <p className="mt-3 text-[10px] font-mono pf-text-muted">No category spending in this period</p>
          )
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={monthlyAreaSpendingData} margin={{ top: 12, right: 12, left: 4, bottom: 4 }}>
            <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="month" stroke={axisStroke} fontSize={11} tickLine={false} axisLine={false} />
            <YAxis stroke={axisStroke} fontSize={11} tickFormatter={(val) => formatINRAxis(val)} tickLine={false} axisLine={false} width={52} />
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
                fillOpacity={0.55}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </FixedHeightChartCard>

      <DailyQuestCard
        onOpenLearning={() => setIsLearningOpen(true)}
        onOpenRecap={() => setIsRecapOpen(true)}
        onNavigateRoute={onNavigate}
      />
      </>
      )}
      </div>
    </>
  )
}
