import React, { useState, useEffect, useMemo } from 'react'
import { WealthSummaryCard } from '../components/WealthSummaryCard'
import { GoalsProgressCard } from '../components/GoalsProgressCard'
import { TrendingUp, TrendingDown, Briefcase, Lightbulb, Sparkles, Target, Lock } from 'lucide-react'
import { UserProfile, ThemePreset } from '../types'
import { LoadingState } from '../components/ui/LoadingState'
import { ErrorState } from '../components/ui/ErrorState'
import { DashboardOnboardingHero } from '../components/dashboard/DashboardOnboardingHero'
import { DashboardTimeFilters } from '../components/dashboard/DashboardTimeFilters'
import { CHART_COLORS, resolveCategoryChartColor } from '../utils/chartColors'
import { DashboardKpiCard } from '../components/dashboard/DashboardKpiCard'
import { DashboardDonutPanel } from '../components/dashboard/DashboardDonutPanel'
import { DashboardCashFlowChart, DashboardSpendingTrajectoryChart } from '../components/dashboard/DashboardTrendCharts'
import { formatINR } from '../utils/formatCurrency'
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
  const chartSummary = analytics || summary
  const wealthSummary = chartSummary?.wealth_summary || summary?.wealth_summary
  const totalRealIncomeSum = floatVal(summary?.total_income)
  const totalRealExpenseSum = floatVal(summary?.total_expenses)
  const totalAssetsValue = floatVal(summary?.total_assets ?? wealthSummary?.total_assets)
  const totalLiabilitiesValue = floatVal(summary?.total_liabilities ?? wealthSummary?.total_liabilities)
  const netWorthValue = floatVal(summary?.net_worth) || totalAssetsValue - totalLiabilitiesValue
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
    [chartSummary, topExpenseCategories],
  )

  const healthScore = summary?.health_score
  const healthScoreValue = healthScore?.score ?? 0
  const arthurInsightText =
    (summary?.insights && summary.insights[0]?.message)
    || (healthScore
      ? `Savings rate is ${healthScore.inputs?.savings_rate_pct ?? 0}%. Keep tracking goals and cash flow weekly.`
      : 'Add transactions and portfolio data to unlock personalized insights.')

  const showOnboarding = !loading && isFinancialEmpty(summary)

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
          totalLiabilities={totalLiabilitiesValue}
          expenseCategories={expenseCategoryData}
          monthlyTrend={monthlyTrendData}
          healthScore={healthScore}
          healthScoreValue={healthScoreValue}
          arthurInsightText={arthurInsightText}
          scoreOpportunity={healthScore?.top_opportunity}
          wealth={chartSummary?.wealth_summary || summary?.wealth_summary || null}
          goalsSummary={chartSummary?.goals_summary || summary?.goals_summary || null}
        />
      </div>

      {/* Desktop dashboard */}
      <div className="hidden lg:block pf-dashboard-shell space-y-4 font-sans">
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
          valueClassName={netWorthColorClass}
          icon={<Briefcase className="w-3.5 h-3.5" />}
          footer={
            <>
              <span>Assets: <strong>{formatINR(totalAssetsValue)}</strong></span>
              <span>Liab: <strong>{formatINR(totalLiabilitiesValue)}</strong></span>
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
        <DashboardDonutPanel
          title="Expenses by Category"
          subtitle="Interactive breakdown of where money went"
          totalLabel="Total"
          totalValue={totalRealExpenseSum}
          totalColorClass="pf-text-expense"
          data={expenseCategoryData}
          emptyMessage="No expense data in this period"
          valueColorClass="pf-text-expense"
          accentClass="pf-chart-accent-expense"
        />
        <DashboardDonutPanel
          title="Income by Category"
          subtitle="Sources powering your cash flow"
          totalLabel="Total"
          totalValue={totalRealIncomeSum}
          totalColorClass="pf-text-income"
          data={incomeCategoryData}
          emptyMessage="No income data in this period"
          valueColorClass="pf-text-income"
          accentClass="pf-chart-accent-income"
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

      <DashboardCashFlowChart data={monthlyTrendData} theme={theme} />

      <DashboardSpendingTrajectoryChart
        data={monthlyAreaSpendingData}
        legendItems={trajectoryCategoryLegend}
        theme={theme}
      />
      </>
      )}
      </div>
    </>
  )
}
