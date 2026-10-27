import React, { useState, useEffect } from 'react'
import { UserProfile, ThemePreset } from '../types'
import { LoadingState } from '../components/ui/LoadingState'
import { ErrorState } from '../components/ui/ErrorState'
import { DashboardHomeLayout } from '../components/dashboard/DashboardHomeLayout'
import { fetchDashboardSummary, fetchLiabilities, fetchTransactions } from '../services/api'
import { fetchEngagementProfile } from '../services/engagementApi'
import { ONBOARDING_PROMPTED_KEY } from '../utils/engagementEvents'
import { peekConversionIntent } from '../services/conversionIntent'
import { isOfflineLiteActive, loadDashboardSnapshot, saveDashboardSnapshot } from '../services/offlineLite'
import { isFinancialEmpty, floatVal } from '../utils/financialState'
import { setDashboardInsight } from '../utils/dashboardInsight'

import { useRouteScrollTarget } from '../hooks/useRouteScrollTarget'
import { APP_PATHS } from '../routing/paths'

interface DashboardPageProps {
  profile: UserProfile | null
  theme?: ThemePreset
  onNavigate?: (path: string) => void
  locationHash?: string
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  profile,
  theme = 'dark',
  onNavigate,
  locationHash = '',
}) => {
  const [summary, setSummary] = useState<any>(null)
  const [monthSummary, setMonthSummary] = useState<any>(null)
  const [recentTx, setRecentTx] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [offlineSyncedAt, setOfflineSyncedAt] = useState<string | null>(null)
  const [budgetAllocated, setBudgetAllocated] = useState(0)
  const [upcomingBills, setUpcomingBills] = useState<Array<{ name: string; amount: number }>>([])
  const [loggedToday, setLoggedToday] = useState(true)
  const [creditsToNextGoal, setCreditsToNextGoal] = useState<number | null>(null)

  const loadDashboardData = async (options?: { silent?: boolean }) => {
    if (!options?.silent) setLoading(true)
    setLoadError('')
    const range = 'this_month'
    if (isOfflineLiteActive()) {
      const cached = await loadDashboardSnapshot()
      if (cached?.summary) {
        setSummary(cached.summary)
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
      saveDashboardSnapshot(data, null).catch(() => {})
    } catch (err: any) {
      console.error(err)
      setLoadError(err.response?.data?.detail || 'Could not load dashboard data.')
      setSummary(null)
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboardData()
  }, [])

  useEffect(() => {
    const now = new Date()
    Promise.all([
      fetchDashboardSummary('this_month'),
      fetchTransactions(undefined, undefined, 1, 40, now.getMonth() + 1, now.getFullYear(), undefined, undefined, { period: 'month' }),
      fetchEngagementProfile().catch(() => null),
    ])
      .then(([monthData, txData, engagement]) => {
        setMonthSummary(monthData)
        const items = txData?.items || []
        setRecentTx(items.slice(0, 5))
        const today = new Date().toISOString().slice(0, 10)
        setLoggedToday(items.some((tx: { transaction_date?: string }) => String(tx.transaction_date || '').slice(0, 10) === today))
        if (engagement) {
          const target = engagement.credits_target || 100
          const points = engagement.credit_points || 0
          setCreditsToNextGoal(Math.max(0, target - points))
        }
      })
      .catch(() => {
        setMonthSummary(null)
        setRecentTx([])
      })
  }, [summary?.transaction_count])

  useEffect(() => {
    setBudgetAllocated(floatVal(profile?.monthly_take_home))
  }, [profile?.monthly_take_home])

  useEffect(() => {
    fetchLiabilities()
      .then((rows: Array<{ name?: string; emi_amount?: number; liability_type?: string }>) => {
        const bills = (rows || [])
          .map((row) => ({
            name: row.name || row.liability_type || 'Bill',
            amount: floatVal(row.emi_amount),
          }))
          .filter((row) => row.amount > 0)
        setUpcomingBills(bills)
      })
      .catch(() => setUpcomingBills([]))
  }, [])

  const wealthSummary = summary?.wealth_summary
  const monthIncome = floatVal(monthSummary?.total_income)
  const monthExpenses = floatVal(monthSummary?.total_expenses)
  const totalRealIncomeSum = monthIncome
  const totalRealExpenseSum = monthExpenses
  const totalAssetsValue = floatVal(summary?.total_assets ?? wealthSummary?.total_assets)
  const totalLiabilitiesValue = floatVal(summary?.total_liabilities ?? wealthSummary?.total_liabilities)
  const netWorthValue = floatVal(summary?.net_worth) || totalAssetsValue - totalLiabilitiesValue
  const healthScore = summary?.health_score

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
      healthScore: healthScore?.score != null ? { score: healthScore.score, grade: healthScore.grade } : null,
    })
  }, [summary, arthurInsightText, healthScore?.top_opportunity])

  const showOnboarding = !loading && isFinancialEmpty(summary)

  useRouteScrollTarget(APP_PATHS.overview, locationHash, !loading && !!summary)

  if (loading && !summary) {
    return <LoadingState variant="hero" label="Loading your dashboard…" className="min-h-[50vh]" />
  }

  if (loadError && !summary) {
    return (
      <ErrorState
        message={loadError}
        onRetry={() => loadDashboardData()}
        className="min-h-[50vh]"
      />
    )
  }

  return (
    <DashboardHomeLayout
      userName={profile?.name}
      onNavigate={onNavigate}
      loadError={loadError}
      showOnboarding={showOnboarding}
      netWorthValue={netWorthValue}
      totalIncome={totalRealIncomeSum}
      totalExpenses={totalRealExpenseSum}
      totalAssets={totalAssetsValue}
      totalLiabilities={totalLiabilitiesValue}
      wealthSummary={wealthSummary || null}
      budgetAllocated={budgetAllocated}
      budgetSpent={monthExpenses}
      goalsSummary={summary?.goals_summary || null}
      recentTransactions={recentTx}
      loggedToday={loggedToday}
      setupSkipped={Boolean(profile && !profile.onboarding_completed && sessionStorage.getItem(ONBOARDING_PROMPTED_KEY))}
      creditsToNextGoal={creditsToNextGoal}
      calculatorNote={(() => {
        const saved = peekConversionIntent()
        if (!saved?.payload) return null
        if (saved.payload.monthly_sip) return `Use the calculator SIP of ₹${Number(saved.payload.monthly_sip).toLocaleString('en-IN')} when you resume setup.`
        if (saved.payload.fire_number) return `Use the calculator retirement target of ₹${Number(saved.payload.fire_number).toLocaleString('en-IN')} when you resume setup.`
        return 'Use the numbers from the calculator when you resume setup.'
      })()}
      offlineSyncedAt={offlineSyncedAt}
      upcomingBills={upcomingBills}
    />
  )
}
