import React from 'react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts'
import { ChevronRight, Sparkles, Target, TrendingDown, TrendingUp, Lock } from 'lucide-react'
import { ThemePreset } from '../../types'
import { formatINR, formatINRAxis } from '../../utils/formatCurrency'
import { getRechartsAxisStroke, getRechartsTooltipProps, seriesTooltipFormatter } from '../../utils/chartTheme'
import { openArthurChat } from '../../utils/arthurEvents'
import { usePremiumAccess } from '../../core/billing/usePremiumAccess'
import { openUpgradeModal } from '../billing/BillingShell'
import { CHART_COLORS } from '../../utils/chartColors'
import type { GoalsSummaryData } from '../GoalsProgressCard'
import type { WealthSummaryData } from '../WealthSummaryCard'

type TimeFilter = 'This Month' | 'Last Month' | '3M' | '6M' | '12M' | 'YTD'

type CategoryItem = {
  name: string
  value: number
  color: string
  sharePct: number
}

interface MobileDashboardProps {
  theme: ThemePreset
  timeFilter: TimeFilter
  onTimeFilterChange: (filter: TimeFilter) => void
  onNavigate?: (path: string) => void
  loadError: string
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

const MOBILE_FILTERS: TimeFilter[] = ['This Month', '3M', '6M', 'YTD']

export const MobileDashboard: React.FC<MobileDashboardProps> = ({
  theme,
  timeFilter,
  onTimeFilterChange,
  onNavigate,
  loadError,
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
  const savings = Math.max(0, totalIncome - totalExpenses)
  const savingsRate =
    totalIncome > 0 ? Math.round((savings / totalIncome) * 100) : healthScore?.inputs?.savings_rate_pct ?? 0
  const hasCashFlowData = monthlyTrend.some((row) => row.income > 0 || row.expenses > 0)
  const hasExpenseBreakdown = expenseCategories.length > 0 && totalExpenses > 0
  const goals = (goalsSummary?.goals || []).slice(0, 3)
  const netWealth = (wealth?.total_assets || totalAssets) - (wealth?.total_liabilities || totalLiabilities)
  const hasWealth = (wealth?.total_assets || 0) > 0 || (wealth?.total_liabilities || 0) > 0

  return (
    <div className="mobile-dashboard space-y-4 font-sans pb-2">
      {/* Time filters */}
      <div className="flex items-center gap-1 p-1 rounded-xl border text-[11px] font-mono overflow-x-auto pf-filter-bar">
        {MOBILE_FILTERS.map((tf) => (
          <button
            key={tf}
            type="button"
            onClick={() => onTimeFilterChange(tf)}
            className={`flex-shrink-0 px-3 py-2 min-h-[44px] rounded-lg font-bold border transition-all touch-manipulation ${
              timeFilter === tf ? 'pf-filter-active border shadow-sm' : 'pf-filter-idle border-transparent'
            }`}
          >
            {tf}
          </button>
        ))}
      </div>

      {loadError && (
        <div className="pf-banner pf-banner-danger">{loadError}</div>
      )}

      {/* Hero: Net worth */}
      <section className="pf-surface-card px-4 py-3">
        <p className="pf-section-label">Net Worth</p>
        <p
          className={`mt-1 text-3xl font-extrabold font-mono tracking-tight ${
            netWorthValue >= 0 ? 'pf-amount-income' : 'pf-amount-expense'
          }`}
        >
          {formatINR(netWorthValue)}
        </p>
        <p className="mt-1 text-xs font-mono pf-text-muted">
          Assets {formatINR(totalAssets)} · Liabilities {formatINR(totalLiabilities)}
        </p>
      </section>

      {/* Income / Expenses */}
      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-border-subtle bg-surface-muted px-3 py-3 min-h-[80px]">
          <div className="flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 pf-text-income" />
            <p className="pf-section-label">Income</p>
          </div>
          <p className="mt-1 text-lg font-extrabold font-mono pf-text-income">
            {formatINR(totalIncome)}
          </p>
          <p className="text-[10px] font-mono mt-0.5 pf-text-muted">
            Inflow ₹{Math.round(monthlyInflow).toLocaleString('en-IN')}/mo
          </p>
        </div>
        <div className="rounded-xl border border-border-subtle bg-surface-muted px-3 py-3 min-h-[80px]">
          <div className="flex items-center gap-1.5">
            <TrendingDown className="w-3.5 h-3.5 pf-text-expense" />
            <p className="pf-section-label">Expenses</p>
          </div>
          <p className="mt-1 text-lg font-extrabold font-mono pf-text-expense">
            {formatINR(totalExpenses)}
          </p>
          <p className="text-[10px] font-mono mt-0.5 pf-text-muted">
            Savings {formatINR(savings)} · {savingsRate}%
          </p>
        </div>
      </section>

      {/* Financial health */}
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
          onClick={openUpgradeModal}
          className="rounded-xl border border-warning-border bg-warning-muted px-4 py-3 cursor-pointer transition-all"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 pf-text-warning" />
              <p className="text-xs font-bold uppercase tracking-wider pf-text-warning">
                PocketFi Score · Wealth
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                openUpgradeModal()
              }}
              className="text-[11px] font-bold text-brand hover:underline"
            >
              Unlock →
            </button>
          </div>
          <p className="mt-1.5 text-xs pf-text-secondary">
            Unlock your 5-pillar financial health score &amp; priority recommendations.
          </p>
        </section>
      )}

      {/* Arthur briefing */}
      <section className="pf-banner pf-banner-ai rounded-xl px-4 py-3">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="w-4 h-4 pf-text-ai" />
          <p className="text-xs font-bold uppercase tracking-wide pf-text-ai">
            Arthur
          </p>
        </div>
        <p className="text-sm leading-relaxed pf-text-secondary">{arthurInsightText}</p>
        {scoreOpportunity?.title && (
          <p className="mt-2 text-xs pf-text-warning">
            <Target className="inline w-3 h-3 mr-1" />
            {scoreOpportunity.title}: {scoreOpportunity.detail}
          </p>
        )}
        <button
          type="button"
          onClick={openArthurChat}
          className="mt-3 inline-flex items-center gap-1 text-xs font-bold touch-manipulation min-h-[44px] pf-text-ai"
        >
          Ask Arthur <ChevronRight className="w-4 h-4" />
        </button>
      </section>

      {/* Cash flow */}
      <section className="border-t border-border pt-4">
        <div className="flex items-center justify-between mb-2">
          <p className="pf-section-label">Cash Flow</p>
          {hasExpenseBreakdown && onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('/ledger')}
              className="text-[11px] font-semibold touch-manipulation min-h-[44px] px-1 pf-text-muted"
            >
              Ledger →
            </button>
          )}
        </div>

        {!hasCashFlowData ? (
          <div
            className="rounded-xl border border-dashed border-border-subtle bg-surface-muted px-3 py-4 text-center"
            style={{ minHeight: 100 }}
          >
            <p className="text-sm font-mono font-bold pf-text">
              {formatINR(totalIncome)} income · {formatINR(totalExpenses)} spent
            </p>
            <p className="mt-1 text-xs pf-text-muted">No trend data for {timeFilter}</p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('/ledger')}
                className="mt-2 text-xs font-bold text-brand touch-manipulation min-h-[44px]"
              >
                Add your first transaction →
              </button>
            )}
          </div>
        ) : (
          <div
            className="rounded-xl border border-border-subtle bg-surface-muted overflow-hidden"
            style={{ height: 180 }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyTrend} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <XAxis dataKey="month" stroke={axisStroke} fontSize={10} tickLine={false} />
                <YAxis stroke={axisStroke} fontSize={10} tickFormatter={(v) => formatINRAxis(v)} tickLine={false} width={42} />
                <Tooltip {...chartTooltip} formatter={seriesTooltipFormatter} />
                <Bar dataKey="income" name="Income" fill={CHART_COLORS.income} radius={[4, 4, 0, 0]} barSize={10} />
                <Bar dataKey="expenses" name="Expenses" fill={CHART_COLORS.expense} radius={[4, 4, 0, 0]} barSize={10} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {hasExpenseBreakdown && (
          <div className="mt-3 space-y-2">
            {expenseCategories.slice(0, 3).map((cat) => (
              <div key={cat.name} className="flex items-center justify-between gap-2 text-xs font-mono">
                <span className="truncate pf-text-secondary">{cat.name}</span>
                <span className="pf-text font-bold">
                  {formatINR(cat.value)} · {cat.sharePct}%
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Wealth */}
      <section className="border-t border-border pt-4">
        <div className="flex items-center justify-between mb-2">
          <p className="pf-section-label">Wealth</p>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('/assets')}
              className="text-[11px] font-semibold touch-manipulation min-h-[44px] px-1 pf-text-muted"
            >
              View →
            </button>
          )}
        </div>
        {!hasWealth ? (
          <div
            className="rounded-xl border border-border-subtle bg-surface-muted px-3 py-3"
            style={{ minHeight: 88 }}
          >
            <p className="text-xs pf-text-muted">No investments added yet</p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('/assets')}
                className="mt-2 text-xs font-bold text-brand touch-manipulation min-h-[44px]"
              >
                + Add asset
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
            <div className="rounded-lg py-2 bg-income-muted border border-income-border">
              <p className="pf-section-label">Assets</p>
              <p className="mt-1 font-bold pf-text-income">
                {formatINR(wealth?.total_assets || totalAssets)}
              </p>
            </div>
            <div className="rounded-lg py-2 bg-expense-muted border border-expense-border">
              <p className="pf-section-label">Liabilities</p>
              <p className="mt-1 font-bold pf-text-expense">
                {formatINR(wealth?.total_liabilities || totalLiabilities)}
              </p>
            </div>
            <div className="rounded-lg py-2 bg-surface-muted border border-border-subtle">
              <p className="pf-section-label">Net</p>
              <p className="mt-1 font-bold pf-text">{formatINR(netWealth)}</p>
            </div>
          </div>
        )}
      </section>

      {/* Goals */}
      <section className="border-t border-border pt-4">
        <div className="flex items-center justify-between mb-2">
          <p className="pf-section-label">Goals</p>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('/goals')}
              className="text-[11px] font-semibold touch-manipulation min-h-[44px] px-1 pf-text-muted"
            >
              All →
            </button>
          )}
        </div>
        {goals.length === 0 ? (
          <div
            className="rounded-xl border border-border-subtle bg-surface-muted px-3 py-3"
            style={{ minHeight: 88 }}
          >
            <p className="text-xs pf-text-muted">
              Start tracking what you&apos;re building toward.
            </p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('/goals')}
                className="mt-2 text-xs font-bold text-brand touch-manipulation min-h-[44px]"
              >
                + Create goal
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {goals.map((goal) => (
              <div key={goal.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold truncate pf-text">
                    {goal.title}
                  </p>
                  <span className="text-xs font-mono font-bold text-brand">{goal.progress_pct}%</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden bg-surface-elevated border border-border-subtle">
                  <div className="h-full bg-brand" style={{ width: `${goal.progress_pct}%` }} />
                </div>
                <p className="text-[10px] font-mono pf-text-muted">
                  {formatINR(goal.current_amount)} / {formatINR(goal.adjusted_target_amount)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
