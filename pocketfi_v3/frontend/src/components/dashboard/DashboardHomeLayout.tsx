import React, { useState } from 'react'
import { ChevronDown, ChevronRight, Lock } from 'lucide-react'
import { ThemePreset } from '../../types'
import { formatINR } from '../../utils/formatCurrency'
import { Section } from '../ui/Section'
import { APP_PATHS } from '../../routing/paths'
import { usePremiumAccess } from '../../core/billing/usePremiumAccess'
import { openUpgradeModal } from '../billing/BillingShell'
import type { GoalsSummaryData } from '../GoalsProgressCard'
import type { WealthAccountItem, WealthSummaryData } from '../WealthSummaryCard'
import { DashboardTimeFilters, type DashboardTimeFilter } from './DashboardTimeFilters'
import { DashboardOnboardingHero } from './DashboardOnboardingHero'
import { DashboardDonutPanel } from './DashboardDonutPanel'
import { DashboardCashFlowChart, DashboardSpendingTrajectoryChart } from './DashboardTrendCharts'
import { Skeleton } from '../ui/Skeleton'
import { Budget503020Bar } from '../budget/Budget503020Bar'
import { PremiumGate } from '../billing/PremiumGate'
import { DecisionSupportPanel } from './DecisionSupportPanel'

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
  wealthSummary: WealthSummaryData | null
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
  goalsSummary: GoalsSummaryData | null
  intelligence?: any
  offlineSyncedAt?: string | null
}

function dashboardGreeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function MetricCard({
  label,
  value,
  hint,
  footer,
  valueClass = 'pf-text',
}: {
  label: string
  value: React.ReactNode
  hint?: string
  footer?: React.ReactNode
  valueClass?: string
}) {
  return (
    <div className="pf-surface-level-2 p-4 lg:p-5 min-h-[108px] flex flex-col justify-between">
      <p className="text-[10px] font-bold uppercase tracking-wider pf-text-muted">{label}</p>
      <p className={`mt-2 text-2xl lg:text-3xl font-bold tabular-nums ${valueClass}`}>{value}</p>
      {footer ? <div className="mt-1.5 space-y-0.5">{footer}</div> : null}
      {hint ? <p className={`text-xs pf-text-secondary ${footer ? 'mt-1' : 'mt-1'}`}>{hint}</p> : null}
    </div>
  )
}

function PortfolioAccountSection({
  label,
  total,
  items,
  valueClass,
  emptyMessage,
}: {
  label: string
  total: number
  items: WealthAccountItem[]
  valueClass: string
  emptyMessage: string
}) {
  const [open, setOpen] = useState(false)

  return (
    <div className="rounded-xl border border-border-subtle overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left touch-manipulation min-h-[44px] hover:bg-surface-muted/60 transition-colors"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2 min-w-0">
          {open ? (
            <ChevronDown className="w-4 h-4 shrink-0 pf-text-muted" />
          ) : (
            <ChevronRight className="w-4 h-4 shrink-0 pf-text-muted" />
          )}
          <span className="text-sm font-semibold pf-text">{label}</span>
          {items.length > 0 ? (
            <span className="text-[10px] font-mono pf-text-muted">({items.length})</span>
          ) : null}
        </span>
        <span className={`text-sm font-bold tabular-nums shrink-0 ${valueClass}`}>{formatINR(total)}</span>
      </button>
      {open ? (
        <div className="border-t border-border-subtle bg-surface-muted/30 px-3 py-2 space-y-2">
          {items.length === 0 ? (
            <p className="text-xs pf-text-muted py-1">{emptyMessage}</p>
          ) : (
            items.map((item) => (
              <div key={`${label}-${item.name}`} className="flex items-center justify-between gap-3 text-xs">
                <p className="font-semibold pf-text truncate min-w-0">{item.name}</p>
                <span className={`font-mono font-bold tabular-nums shrink-0 ${valueClass}`}>{formatINR(item.value)}</span>
              </div>
            ))
          )}
        </div>
      ) : null}
    </div>
  )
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
  wealthSummary,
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
  goalsSummary,
  intelligence,
  offlineSyncedAt,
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
  const assetAccounts = wealthSummary?.asset_accounts || []
  const liabilityAccounts = wealthSummary?.liability_accounts || []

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

      {offlineSyncedAt ? (
        <div className="pf-banner pf-banner-warning text-sm">
          You&apos;re offline. Showing data last synced at {new Date(offlineSyncedAt).toLocaleString()}.
        </div>
      ) : null}

      <DecisionSupportPanel intelligence={intelligence} onNavigate={onNavigate} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        <MetricCard
          label="Net worth"
          value={formatINR(netWorthValue)}
          footer={
            <p className="text-xs tabular-nums">
              <span className="pf-text-secondary">Assets </span>
              <span className="font-semibold pf-text-income">{formatINR(totalAssets)}</span>
              <span className="mx-1.5 pf-text-muted">·</span>
              <span className="pf-text-secondary">Liabilities </span>
              <span className="font-semibold pf-text-expense">{formatINR(totalLiabilities)}</span>
            </p>
          }
        />
        <MetricCard label="Income" value={formatINR(totalIncome)} valueClass="pf-text-income" />
        <MetricCard label="Expenses" value={formatINR(totalExpenses)} valueClass="pf-text-expense" />
        {hasHealthScoreAccess ? (
          <MetricCard
            label="Financial score"
            value={healthScore ? `${healthScoreValue}/100` : '—'}
            hint={healthScore?.grade || 'Pending data'}
            valueClass="text-brand"
          />
        ) : (
          <button type="button" onClick={() => openUpgradeModal()} className="pf-surface-level-2 p-4 lg:p-5 text-left min-h-[108px]">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 pf-text-warning shrink-0" />
              <p className="text-[10px] font-bold uppercase tracking-wider pf-text-muted">Financial score</p>
            </div>
            <p className="mt-2 text-sm font-bold pf-text-warning">Unlock score</p>
            <p className="mt-1 text-xs pf-text-muted">PocketFi health metric</p>
          </button>
        )}
      </div>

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
          title="Portfolio"
          divider={false}
          className="pf-surface-level-2 p-5"
          action={
            onNavigate ? (
              <button type="button" onClick={() => onNavigate(APP_PATHS.assets)} className="pf-btn-tertiary text-xs min-h-[44px]">
                View portfolio →
              </button>
            ) : undefined
          }
        >
          <div className="space-y-2">
            <PortfolioAccountSection
              label="Assets"
              total={totalAssets}
              items={assetAccounts}
              valueClass="pf-text-income"
              emptyMessage="No asset accounts yet. Add holdings or cash accounts in Portfolio."
            />
            <PortfolioAccountSection
              label="Liabilities"
              total={totalLiabilities}
              items={liabilityAccounts}
              valueClass="pf-text-expense"
              emptyMessage="No liabilities yet. Add loans or credit cards in Portfolio."
            />
          </div>
        </Section>

        <Section
          title="Goal progress"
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
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate pf-text">{goal.title}</p>
                      <p className="text-[11px] pf-text-muted tabular-nums">
                        Target {goal.target_year} · {goal.years_left}y left
                      </p>
                    </div>
                    <span className="text-xs font-mono font-bold text-brand tabular-nums shrink-0">{goal.progress_pct}%</span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden bg-surface-muted border border-border-subtle">
                    <div className="h-full bg-brand transition-all" style={{ width: `${Math.min(100, goal.progress_pct)}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                    <span className="pf-text-muted">{formatINR(goal.current_amount)}</span>
                    <span className="pf-text-muted">→</span>
                    <span className="text-brand">{formatINR(goal.adjusted_target_amount)}</span>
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
