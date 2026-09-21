import React, { useState, useEffect, useMemo } from 'react'
import { UserProfile, ThemePreset } from '../types'
import { LoadingState } from '../components/ui/LoadingState'
import { ErrorState } from '../components/ui/ErrorState'
import { CHART_COLORS, resolveCategoryChartColor } from '../utils/chartColors'
import { DashboardHomeLayout } from '../components/dashboard/DashboardHomeLayout'
import { fetchDashboardSummary, fetchDashboardAnalytics, fetchDashboardIntelligence } from '../services/api'
import { isOfflineLiteActive, loadDashboardSnapshot, saveDashboardSnapshot } from '../services/offlineLite'
import { isFinancialEmpty, floatVal } from '../utils/financialState'
import { setDashboardInsight } from '../utils/dashboardInsight'
import { getCategoryBucket } from '../utils/budget503020'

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

export const DashboardPage: React.FC<DashboardPageProps> = ({ profile, theme = 'dark', onNavigate }) => {
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('YTD')
  const [summary, setSummary] = useState<any>(null)
  const [analytics, setAnalytics] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [intelligence, setIntelligence] = useState<any>(null)
  const [offlineSyncedAt, setOfflineSyncedAt] = useState<string | null>(null)

  const loadDashboardData = async (filter: TimeFilter, options?: { silent?: boolean }) => {
    if (!options?.silent) setLoading(true)
    setLoadError('')
    const range = TIME_FILTER_TO_RANGE[filter]
    if (isOfflineLiteActive()) {
      const cached = await loadDashboardSnapshot()
      if (cached?.summary) {
        setSummary(cached.summary)
        setIntelligence(cached.intelligence)
        setOfflineSyncedAt(cached.synced_at)
        setLoading(false)
        return
      }
    }
    try {
      const data = await fetchDashboardSummary(range)
      setSummary(data)
      setOfflineSyncedAt(null)
      setLoading(false)
      setAnalyticsLoading(true)
      fetchDashboardAnalytics(range)
        .then(setAnalytics)
        .catch(() => setAnalytics(null))
        .finally(() => setAnalyticsLoading(false))
      fetchDashboardIntelligence()
        .then(async (intel) => {
          setIntelligence(intel)
          await saveDashboardSnapshot(data, intel)
        })
        .catch(() => setIntelligence(null))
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

  const topExpenseCategories = expenseCategoryData.slice(0, 6).map((c) => c.name)

  const trajectoryCategoryLegend = useMemo(
    () =>
      topExpenseCategories.map((cat: string, idx: number) => ({
        name: cat,
        color: resolveCategoryChartColor(cat, idx, CATEGORY_COLOR_OVERRIDES),
      })),
    [topExpenseCategories, expenseCategoryData],
  )

  const monthlyAreaSpendingData = useMemo(
    () =>
      (chartSummary?.monthly_trend || []).map((row: any) => {
        const record: Record<string, unknown> = { month: row.month }
        topExpenseCategories.forEach((cat: string) => {
          record[cat] = floatVal(row.categories?.[cat])
        })
        return record
      }),
    [chartSummary, topExpenseCategories],
  )

  const healthScore = summary?.health_score
  const healthScoreValue = healthScore?.score ?? 0

  const { needsAllocated, wantsAllocated, savingsAllocated } = useMemo(() => {
    let needs = 0
    let wants = 0
    for (const item of expenseCategoryData) {
      const bucket = getCategoryBucket(item.name)
      if (bucket === 'need') needs += item.value
      else if (bucket === 'want') wants += item.value
    }
    const savings = Math.max(0, totalRealIncomeSum - totalRealExpenseSum)
    return { needsAllocated: needs, wantsAllocated: wants, savingsAllocated: savings }
  }, [expenseCategoryData, totalRealIncomeSum, totalRealExpenseSum])

  const arthurInsightText =
    (summary?.insights && summary.insights[0]?.message)
    || (healthScore
      ? `Savings rate is ${healthScore.inputs?.savings_rate_pct ?? 0}%. Keep tracking goals and cash flow weekly.`
      : 'Add transactions and portfolio data to unlock personalized insights.')

  useEffect(() => {
    if (!summary) {
      setDashboardInsight(null)
      return
    }
    setDashboardInsight({
      text: arthurInsightText,
      scoreOpportunity: healthScore?.top_opportunity ?? null,
    })
  }, [summary, arthurInsightText, healthScore?.top_opportunity])

  const showOnboarding = !loading && isFinancialEmpty(summary)

  useEffect(() => {
    if ((window.location.hash || '').replace(/^#/, '') === 'insights') {
      requestAnimationFrame(() => {
        document.getElementById('insights')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    }
  }, [loading, intelligence])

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
    <DashboardHomeLayout
      theme={theme}
      userName={profile?.name}
      timeFilter={timeFilter}
      onTimeFilterChange={setTimeFilter}
      onNavigate={onNavigate}
      loadError={loadError}
      loading={analyticsLoading && !analytics}
      showOnboarding={showOnboarding}
      netWorthValue={netWorthValue}
      totalIncome={totalRealIncomeSum}
      totalExpenses={totalRealExpenseSum}
      totalAssets={totalAssetsValue}
      totalLiabilities={totalLiabilitiesValue}
      wealthSummary={wealthSummary || null}
      expenseCategories={expenseCategoryData}
      incomeCategories={incomeCategoryData}
      monthlyTrend={monthlyTrendData}
      monthlyAreaSpendingData={monthlyAreaSpendingData}
      trajectoryCategoryLegend={trajectoryCategoryLegend}
      healthScore={healthScore}
      healthScoreValue={healthScoreValue}
      needsAllocated={needsAllocated}
      wantsAllocated={wantsAllocated}
      savingsAllocated={savingsAllocated}
      goalsSummary={chartSummary?.goals_summary || summary?.goals_summary || null}
      intelligence={intelligence}
      offlineSyncedAt={offlineSyncedAt}
    />
  )
}
