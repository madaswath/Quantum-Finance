import React from 'react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { Sparkles, Target, Lock } from 'lucide-react'
import { ThemePreset } from '../../types'
import { formatINR, formatINRAxis } from '../../utils/formatCurrency'
import { getRechartsAxisStroke, getRechartsGridStroke, getRechartsTooltipProps, seriesTooltipFormatter } from '../../utils/chartTheme'
import { Money } from '../ui/Money'
import { Section } from '../ui/Section'
import { openArthurChat } from '../../utils/arthurEvents'
import { APP_PATHS } from '../../routing/paths'
import { usePremiumAccess } from '../../core/billing/usePremiumAccess'
import { openUpgradeModal } from '../billing/BillingShell'
import { CHART_COLORS } from '../../utils/chartColors'
import type { GoalsSummaryData } from '../GoalsProgressCard'
import type { WealthSummaryData } from '../WealthSummaryCard'
import { DashboardTimeFilters, type DashboardTimeFilter } from '../dashboard/DashboardTimeFilters'
import { DashboardOnboardingHero } from '../dashboard/DashboardOnboardingHero'
import { LoadingState } from '../ui/LoadingState'
import { Skeleton } from '../ui/Skeleton'

type CategoryItem = {
  name: string
  value: number
  color: string
  sharePct: number
}

interface MobileDashboardProps {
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
  monthlyInflow: number
  totalAssets: number
  totalLiabilities: number
  expenseCategories: CategoryItem[]
  monthlyTrend: Array<{ month: string; income: number; expenses: number }>
  healthScore: any
  healthScoreValue: number
  arthurInsightText: string
  scoreOpportunity?: { title?: string; detail?: string } | null
  wealth: WealthSummaryData | null
  goalsSummary: GoalsSummaryData | null
}

export const MobileDashboard: React.FC<MobileDashboardProps> = ({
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
  monthlyInflow,
  totalAssets,
  totalLiabilities,
  expenseCategories,
  monthlyTrend,
  healthScore,
  healthScoreValue,
  arthurInsightText,
  scoreOpportunity,
  wealth,
  goalsSummary,
}) => {
  const { canAccess } = usePremiumAccess()
  const hasHealthScoreAccess = canAccess('advanced_health_score')
  const chartTooltip = getRechartsTooltipProps(theme)
  const axisStroke = getRechartsAxisStroke(theme)
  const gridStroke = getRechartsGridStroke(theme)
  const savings = Math.max(0, totalIncome - totalExpenses)
  const savingsRate =
    totalIncome > 0 ? Math.round((savings / totalIncome) * 100) : healthScore?.inputs?.savings_rate_pct ?? 0
  const hasCashFlowData = monthlyTrend.some((row) => row.income > 0 || row.expenses > 0)
  const hasExpenseBreakdown = expenseCategories.length > 0 && totalExpenses > 0
  const goals = (goalsSummary?.goals || []).slice(0, 3)
  const netWealth = (wealth?.total_assets || totalAssets) - (wealth?.total_liabilities || totalLiabilities)
  const hasWealth = (wealth?.total_assets || 0) > 0 || (wealth?.total_liabilities || 0) > 0

  if (showOnboarding) {
    return (
      <div className="mobile-dashboard space-y-4 font-sans pb-2">
        <DashboardTimeFilters value={timeFilter} onChange={onTimeFilterChange} />
        <DashboardOnboardingHero
          onConnectAccount={() => onNavigate?.('/assets')}
          onAddManually={() => onNavigate?.(APP_PATHS.ledger)}
        />
      </div>
    )
  }

  return (
    <div className="mobile-dashboard space-y-6 font-sans pb-2">
      <div className="space-y-1">
        <h1 className="pf-narrative-greeting">
          {getGreeting()}, {userName?.split(' ')[0] || 'there'}
        </h1>
        <p className="pf-narrative-lead">
          {savings > 0
            ? `You saved ${formatINR(savings)} this period — savings rate ${savingsRate}%.`
            : 'Add transactions to see how your money is moving.'}
        </p>
      </div>

      <DashboardTimeFilters value={timeFilter} onChange={onTimeFilterChange} />

      {loadError && <div className="pf-banner pf-banner-danger">{loadError}</div>}

      <div className="pf-hero-networth">
        <Money
          label="Net worth"
          value={netWorthValue}
          delta={savings > 0 ? `Saved ${formatINR(savings)} in period` : undefined}
          deltaTone={netWorthValue >= 0 ? 'income' : 'expense'}
          context={`Assets ${formatINR(totalAssets)} · Liabilities ${formatINR(totalLiabilities)}`}
          size="display"
        />
      </div>

      <Section
        title="Where your money went"
        action={
          onNavigate ? (
            <button type="button" onClick={() => onNavigate(APP_PATHS.ledger)} className="pf-btn-tertiary text-xs min-h-[44px]">
              View cash flow →
            </button>
          ) : undefined
        }
        divider={false}
      >
        <div className="space-y-3 text-sm">
          <div className="flex justify-between"><span className="pf-text-secondary">Income</span><span className="font-semibold pf-text-income tabular-nums">{formatINR(totalIncome)}</span></div>
          <div className="flex justify-between"><span className="pf-text-secondary">Expenses</span><span className="font-semibold pf-text-expense tabular-nums">{formatINR(totalExpenses)}</span></div>
          <div className="flex justify-between border-t border-border-subtle pt-3"><span className="pf-text font-medium">Savings</span><span className="font-bold pf-text tabular-nums">{formatINR(savings)}</span></div>
        </div>
      </Section>

      {hasHealthScoreAccess ? (
        <section className="rounded-xl border border-border-subtle bg-surface-muted px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <p className="pf-section-label">Health</p>
            <span className="text-sm font-extrabold font-mono text-brand">
              {healthScore ? `${healthScoreValue}/100` : '—'}
            </span>
          </div>
          {healthScore ? (
            <>
              <div className="mt-2 h-2 rounded-full overflow-hidden bg-surface-elevated border border-border-subtle">
                <div className="h-full bg-brand" style={{ width: `${Math.min(100, healthScoreValue)}%` }} />
              </div>
              <p className="mt-1 text-xs pf-text-secondary">{healthScore.grade}</p>
            </>
          ) : (
            <p className="mt-2 text-xs pf-text-muted">Add data to calculate score</p>
          )}
        </section>
      ) : (
        <section
          onClick={() => openUpgradeModal()}
          className="rounded-xl border border-warning-border bg-warning-muted px-4 py-3 cursor-pointer transition-all"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 pf-text-warning" />
              <p className="text-xs font-bold uppercase tracking-wider pf-text-warning">PocketFi Score · Wealth</p>
            </div>
            <button type="button" onClick={(e) => { e.stopPropagation(); openUpgradeModal() }} className="text-[11px] font-bold text-brand hover:underline">
              Unlock →
            </button>
          </div>
        </section>
      )}

      <section className="border-t border-border pt-4">
        <div className="flex items-center justify-between mb-2">
          <p className="pf-section-label">Cash Flow</p>
          {hasExpenseBreakdown && onNavigate && (
            <button type="button" onClick={() => onNavigate(APP_PATHS.ledger)} className="text-[11px] font-semibold touch-manipulation min-h-[44px] px-1 pf-text-muted">
              Ledger →
            </button>
          )}
        </div>
        {loading ? (
          <Skeleton variant="chart" className="h-[180px]" />
        ) : !hasCashFlowData ? (
          <div className="rounded-xl border border-dashed border-border-subtle bg-surface-muted px-3 py-4 text-center" style={{ minHeight: 100 }}>
            <p className="text-sm font-mono font-bold pf-text">{formatINR(totalIncome)} income · {formatINR(totalExpenses)} spent</p>
            <p className="mt-1 text-xs pf-text-muted">No trend data for {timeFilter}</p>
            {onNavigate && (
              <button type="button" onClick={() => onNavigate(APP_PATHS.ledger)} className="mt-2 text-xs font-bold text-brand touch-manipulation min-h-[44px]">
                Add your first transaction →
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-border-subtle bg-surface overflow-hidden pf-chart-wrap" style={{ height: 180 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyTrend} margin={{ top: 8, right: 8, left: 4, bottom: 4 }} barGap={3} barCategoryGap="16%">
                <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" stroke={axisStroke} fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke={axisStroke} fontSize={10} tickFormatter={(v) => formatINRAxis(v)} tickLine={false} axisLine={false} width={44} />
                <Tooltip {...chartTooltip} formatter={seriesTooltipFormatter} cursor={{ fill: 'var(--pf-surface-muted)', opacity: 0.35 }} />
                <Bar dataKey="income" name="Income" fill={CHART_COLORS.income} radius={[4, 4, 0, 0]} maxBarSize={14} />
                <Bar dataKey="expenses" name="Expenses" fill={CHART_COLORS.expense} radius={[4, 4, 0, 0]} maxBarSize={14} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="border-t border-border pt-4">
        <div className="flex items-center justify-between mb-2">
          <p className="pf-section-label">Wealth</p>
          {onNavigate && (
            <button type="button" onClick={() => onNavigate('/assets')} className="text-[11px] font-semibold touch-manipulation min-h-[44px] px-1 pf-text-muted">
              View →
            </button>
          )}
        </div>
        {!hasWealth ? (
          <div className="rounded-xl border border-border-subtle bg-surface-muted px-3 py-3" style={{ minHeight: 88 }}>
            <p className="text-xs pf-text-muted">No investments added yet</p>
            {onNavigate && (
              <button type="button" onClick={() => onNavigate('/assets')} className="mt-2 text-xs font-bold text-brand touch-manipulation min-h-[44px]">
                + Add asset
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
            <div className="rounded-lg py-2 bg-income-muted border border-income-border">
              <p className="pf-section-label">Assets</p>
              <p className="mt-1 font-bold pf-text-income">{formatINR(wealth?.total_assets || totalAssets)}</p>
            </div>
            <div className="rounded-lg py-2 bg-expense-muted border border-expense-border">
              <p className="pf-section-label">Liabilities</p>
              <p className="mt-1 font-bold pf-text-expense">{formatINR(wealth?.total_liabilities || totalLiabilities)}</p>
            </div>
            <div className="rounded-lg py-2 bg-surface-muted border border-border-subtle">
              <p className="pf-section-label">Net</p>
              <p className="mt-1 font-bold pf-text">{formatINR(netWealth)}</p>
            </div>
          </div>
        )}
      </section>

      <section className="border-t border-border pt-4">
        <div className="flex items-center justify-between mb-2">
          <p className="pf-section-label">Goals</p>
          {onNavigate && (
            <button type="button" onClick={() => onNavigate('/goals')} className="text-[11px] font-semibold touch-manipulation min-h-[44px] px-1 pf-text-muted">
              All →
            </button>
          )}
        </div>
        {goals.length === 0 ? (
          <div className="rounded-xl border border-border-subtle bg-surface-muted px-3 py-3" style={{ minHeight: 88 }}>
            <p className="text-xs pf-text-muted">Start tracking what you&apos;re building toward.</p>
            {onNavigate && (
              <button type="button" onClick={() => onNavigate('/goals')} className="mt-2 text-xs font-bold text-brand touch-manipulation min-h-[44px]">
                + Create goal
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {goals.map((goal) => (
              <div key={goal.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold truncate pf-text">{goal.title}</p>
                  <span className="text-xs font-mono font-bold text-brand">{goal.progress_pct}%</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden bg-surface-elevated border border-border-subtle">
                  <div className="h-full bg-brand" style={{ width: `${goal.progress_pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="pf-arthur-surface px-4 py-3 rounded-2xl border border-ai-border/40">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="w-4 h-4 pf-text-ai" />
          <p className="text-xs font-bold uppercase tracking-wide pf-text-ai">Arthur Insight</p>
        </div>
        <p className="text-sm leading-relaxed pf-text-secondary">{arthurInsightText}</p>
        {scoreOpportunity?.title && hasHealthScoreAccess && (
          <p className="mt-2 text-xs pf-text-warning">
            <Target className="inline w-3 h-3 mr-1" />
            {scoreOpportunity.title}: {scoreOpportunity.detail}
          </p>
        )}
        <button
          type="button"
          onClick={() => openArthurChat()}
          className="pf-btn pf-btn-secondary mt-3 w-full sm:w-auto"
        >
          Explore insight
        </button>
      </section>
    </div>
  )
}

function getGreeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}
