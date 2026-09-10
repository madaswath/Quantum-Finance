import React from 'react'
import { Lock } from 'lucide-react'
import { ThemePreset } from '../../types'
import { formatINR } from '../../utils/formatCurrency'
import { Money } from '../ui/Money'
import { Section } from '../ui/Section'
import { APP_PATHS } from '../../routing/paths'
import { usePremiumAccess } from '../../core/billing/usePremiumAccess'
import { openUpgradeModal } from '../billing/BillingShell'
import type { GoalsSummaryData } from '../GoalsProgressCard'
import type { WealthSummaryData } from '../WealthSummaryCard'
import { DashboardTimeFilters, type DashboardTimeFilter } from './DashboardTimeFilters'
import { DashboardOnboardingHero } from './DashboardOnboardingHero'
import { DashboardDonutPanel } from './DashboardDonutPanel'
import { DashboardCashFlowChart, DashboardSpendingTrajectoryChart } from './DashboardTrendCharts'
import { WealthSummaryCard } from '../WealthSummaryCard'
import { GoalsProgressCard } from '../GoalsProgressCard'
import { Skeleton } from '../ui/Skeleton'
import { Budget503020Bar } from '../budget/Budget503020Bar'
import { PremiumGate } from '../billing/PremiumGate'

type CategoryItem = {
  name: string
  value: number
  color: string
  sharePct: number
}

export interface DashboardHomeLayoutProps {
  theme: ThemePreset
  userName?: string
  timeFilter: DashboardTimeFilter
  onTimeFilterChange: (filter: DashboardTimeFilter) => void
  onNavigate?: (path: string) => void
  loadError: string
  loading?: boolean
  showOnboarding?: boolean
  netWorthValue: number
  totalIncome: number
  totalExpenses: number
  totalAssets: number
  totalLiabilities: number
  expenseCategories: CategoryItem[]
  incomeCategories: CategoryItem[]
  monthlyTrend: Array<{ month: string; income: number; expenses: number }>
  monthlyAreaSpendingData: Array<Record<string, string | number>>
  trajectoryCategoryLegend: Array<{ name: string; color: string }>
  healthScore: any
  healthScoreValue: number
  needsAllocated: number
  wantsAllocated: number
  savingsAllocated: number
  wealth: WealthSummaryData | null
  goalsSummary: GoalsSummaryData | null
}

function dashboardGreeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

export const DashboardHomeLayout: React.FC<DashboardHomeLayoutProps> = ({
  theme,
  userName,
  timeFilter,
  onTimeFilterChange,
  onNavigate,
  loadError,
  loading = false,
  showOnboarding = false,
  netWorthValue,
  totalIncome,
  totalExpenses,
  totalAssets,
  totalLiabilities,
  expenseCategories,
  incomeCategories,
  monthlyTrend,
  monthlyAreaSpendingData,
  trajectoryCategoryLegend,
  healthScore,
  healthScoreValue,
  needsAllocated,
  wantsAllocated,
  savingsAllocated,
  wealth,
  goalsSummary,
}) => {
  const { canAccess } = usePremiumAccess()
  const hasHealthScoreAccess = canAccess('advanced_health_score')
  const savings = Math.max(0, totalIncome - totalExpenses)
  const savingsRate =
    totalIncome > 0 ? Math.round((savings / totalIncome) * 100) : healthScore?.inputs?.savings_rate_pct ?? 0
  const targetSavingsRate = 20
  const savingsDelta = savingsRate - targetSavingsRate
  const firstName = userName?.split(' ')[0] || 'there'
  const goals = (goalsSummary?.goals || []).slice(0, 2)
  const periodLabel = timeFilter.toLowerCase()

  const narrativeLead =
    totalIncome > 0 || totalExpenses > 0
      ? `Here's what changed with your money ${periodLabel === 'this month' ? 'this month' : `in ${periodLabel}`}.`
      : 'Add transactions to see how your money is moving.'

  const healthNote =
    savingsDelta >= 0
      ? `You're saving ${Math.abs(savingsDelta)}% more than your 20% target.`
      : `You're ${Math.abs(savingsDelta)}% below your 20% savings target.`

  if (showOnboarding) {
    return (
      <div className="pf-home-layout space-y-5 font-sans">
        <DashboardTimeFilters value={timeFilter} onChange={onTimeFilterChange} className="w-full lg:w-auto" />
        <DashboardOnboardingHero
          onConnectAccount={() => onNavigate?.('/assets')}
          onAddManually={() => onNavigate?.(APP_PATHS.ledger)}
        />
      </div>
    )
  }

  return (
    <div className="pf-home-layout space-y-6 font-sans max-w-6xl mx-auto">
      <header className="pf-home-header flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1 min-w-0">
          <h1 className="pf-narrative-greeting">
            {dashboardGreeting()}, {firstName}
          </h1>
          <p className="pf-narrative-lead">{narrativeLead}</p>
        </div>
        <DashboardTimeFilters value={timeFilter} onChange={onTimeFilterChange} className="w-full lg:w-auto lg:max-w-xl shrink-0" />
      </header>

      {loadError ? <div className="pf-banner pf-banner-danger">{loadError}</div> : null}

      <section className="pf-surface-level-1 pf-home-hero">
        <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_180px] gap-4 lg:gap-6 items-end">
          <Money
            label="Net worth"
            value={netWorthValue}
            context={`Assets ${formatINR(totalAssets)} · Liabilities ${formatINR(totalLiabilities)}`}
            size="display"
          />
          <div className="rounded-xl border border-border-subtle bg-surface-muted/60 p-4 min-h-[88px] flex flex-col justify-center">
            {hasHealthScoreAccess ? (
              <>
                <p className="text-[10px] font-bold uppercase tracking-wider pf-text-muted">PocketFi Score</p>
                <p className="mt-1 text-2xl font-extrabold font-mono text-brand tabular-nums">
                  {healthScore ? `${healthScoreValue}/100` : '—'}
                </p>
                <div className="mt-2 h-1.5 rounded-full overflow-hidden bg-surface border border-border-subtle">
                  <div
                    className="h-full bg-brand transition-all"
                    style={{ width: `${Math.min(100, healthScore ? healthScoreValue : 0)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] pf-text-secondary truncate">
                  {healthScore ? healthScore.grade : 'Pending data'}
                </p>
              </>
            ) : (
              <button
                type="button"
                onClick={() => openUpgradeModal()}
                className="text-left w-full"
              >
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 pf-text-warning shrink-0" />
                  <p className="text-sm font-bold pf-text-warning">Unlock score</p>
                </div>
                <p className="mt-1 text-[11px] pf-text-muted">PocketFi health metric</p>
              </button>
            )}
          </div>
        </div>
      </section>

      <Section title={timeFilter} className="pt-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:gap-4">
          <div className="pf-surface-level-2 p-4 lg:p-5">
            <p className="text-[10px] font-bold uppercase tracking-wider pf-text-muted">Money in</p>
            <p className="mt-2 text-2xl lg:text-3xl font-bold pf-text-income tabular-nums">{formatINR(totalIncome)}</p>
            <p className="mt-1 text-xs pf-text-secondary">Income recorded {periodLabel}</p>
          </div>
          <div className="pf-surface-level-2 p-4 lg:p-5">
            <p className="text-[10px] font-bold uppercase tracking-wider pf-text-muted">Money out</p>
            <p className="mt-2 text-2xl lg:text-3xl font-bold pf-text-expense tabular-nums">{formatINR(totalExpenses)}</p>
            <p className="mt-1 text-xs pf-text-secondary">Expenses recorded {periodLabel}</p>
          </div>
        </div>
      </Section>

      {totalIncome > 0 ? (
        <Section
          title="Your financial health"
          divider={false}
          className="pf-surface-level-2 p-5"
          action={
            onNavigate ? (
              <button type="button" onClick={() => onNavigate(APP_PATHS.budget)} className="pf-btn-tertiary text-xs min-h-[44px]">
                Budget details →
              </button>
            ) : undefined
          }
        >
          <Budget503020Bar
            monthlyTakeHome={totalIncome}
            needsAllocated={needsAllocated}
            wantsAllocated={wantsAllocated}
            savingsAllocated={savingsAllocated}
          />
          <p className="mt-3 text-sm pf-text-secondary">{healthNote}</p>
        </Section>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-5">
        <Section
          title="Cash flow summary"
          divider={false}
          className="pf-surface-level-2 p-5"
          action={
            onNavigate ? (
              <button type="button" onClick={() => onNavigate(APP_PATHS.ledger)} className="pf-btn-tertiary text-xs min-h-[44px]">
                View ledger →
              </button>
            ) : undefined
          }
        >
          <div className="space-y-3 text-sm">
            <div className="flex justify-between gap-3">
              <span className="pf-text-secondary">Savings</span>
              <span className="font-bold pf-text tabular-nums">{formatINR(savings)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="pf-text-secondary">Savings rate</span>
              <span className="font-semibold text-brand tabular-nums">{savingsRate}%</span>
            </div>
          </div>
        </Section>

        <Section
          title="Your progress"
          divider={false}
          className="pf-surface-level-2 p-5"
          action={
            onNavigate ? (
              <button type="button" onClick={() => onNavigate(APP_PATHS.goals)} className="pf-btn-tertiary text-xs min-h-[44px]">
                All goals →
              </button>
            ) : undefined
          }
        >
          {goals.length === 0 ? (
            <p className="text-sm pf-text-muted">Create a goal to track what you&apos;re building toward.</p>
          ) : (
            <div className="space-y-4">
              {goals.map((goal) => (
                <div key={goal.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold truncate pf-text">{goal.title}</p>
                    <span className="text-xs font-mono font-bold text-brand tabular-nums">{goal.progress_pct}%</span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden bg-surface-muted border border-border-subtle">
                    <div className="h-full bg-brand transition-all" style={{ width: `${Math.min(100, goal.progress_pct)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>

      <Section title="Category breakdown" className="pt-0">
        <div className="grid grid-cols-2 gap-2 sm:gap-4 items-stretch pf-home-category-grid">
          <DashboardDonutPanel
            title="Expenses"
            subtitle="By category"
            totalLabel="Total"
            totalValue={totalExpenses}
            totalColorClass="pf-text-expense"
            data={expenseCategories}
            emptyMessage="No expense data"
            valueColorClass="pf-text-expense"
            accentClass="pf-chart-accent-expense"
          />
          <DashboardDonutPanel
            title="Income"
            subtitle="By category"
            totalLabel="Total"
            totalValue={totalIncome}
            totalColorClass="pf-text-income"
            data={incomeCategories}
            emptyMessage="No income data"
            valueColorClass="pf-text-income"
            accentClass="pf-chart-accent-income"
          />
        </div>
      </Section>

      <Section title="Portfolio & goals" className="pt-0">
        <div className="grid grid-cols-2 gap-2 sm:gap-4 items-stretch pf-home-split-grid">
          <WealthSummaryCard wealth={wealth} theme={theme} onNavigate={onNavigate} />
          <GoalsProgressCard goalsSummary={goalsSummary} theme={theme} onNavigate={onNavigate} />
        </div>
      </Section>

      <Section title="Trends" className="pt-2">
        <div className="space-y-5">
          {loading ? (
            <Skeleton variant="chart" className="h-[240px]" />
          ) : (
            <>
              <DashboardCashFlowChart data={monthlyTrend} theme={theme} />
              {monthlyAreaSpendingData.length > 0 ? (
                <PremiumGate feature="advanced_health_score" layout="inline">
                  <DashboardSpendingTrajectoryChart
                    data={monthlyAreaSpendingData}
                    legendItems={trajectoryCategoryLegend}
                    theme={theme}
                  />
                </PremiumGate>
              ) : null}
            </>
          )}
        </div>
      </Section>
    </div>
  )
}
