import React from 'react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts'
import { ChevronRight, Sparkles, Target, TrendingDown, TrendingUp, Lock } from 'lucide-react'
import { ThemePreset } from '../../types'
import { formatINR, formatINRAxis } from '../../utils/formatCurrency'
import { getRechartsAxisStroke, getRechartsTooltipProps, seriesTooltipFormatter } from '../../utils/chartTheme'
import { openArthurChat } from '../../utils/arthurEvents'
import { usePremiumAccess } from '../../core/billing/usePremiumAccess'
import { openUpgradeModal } from '../billing/BillingShell'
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

const dividerClass = () => 'border-[var(--pf-border)]'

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
  const isLight = theme === 'light'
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

  const filterShell = 'pf-filter-bar'
  const filterActive = 'pf-filter-active border shadow-sm'
  const filterIdle = 'pf-filter-idle border-transparent'

  return (
    <div className="mobile-dashboard space-y-4 font-sans pb-2">
      {/* Time filters */}
      <div className={`flex items-center gap-1 p-1 rounded-xl border text-[11px] font-mono overflow-x-auto ${filterShell}`}>
          {MOBILE_FILTERS.map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => onTimeFilterChange(tf)}
              className={`flex-shrink-0 px-3 py-2 min-h-[44px] rounded-lg font-bold border transition-all touch-manipulation ${
                timeFilter === tf ? filterActive : filterIdle
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

      {loadError && (
        <div className="rounded-xl border border-danger-border bg-danger-muted px-3 py-2 text-xs text-danger">
          {loadError}
        </div>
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
        <div className={`rounded-xl border px-3 py-3 min-h-[80px] ${isLight ? 'border-slate-200 bg-white' : 'border-border-subtle bg-surface-muted'}`}>
          <div className="flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-success" />
            <p className="pf-section-label">Income</p>
          </div>
          <p className={`mt-1 text-lg font-extrabold font-mono ${isLight ? 'text-emerald-700' : 'text-success'}`}>
            {formatINR(totalIncome)}
          </p>
          <p className={`text-[10px] font-mono mt-0.5 ${isLight ? 'text-slate-500' : 'pf-text-muted'}`}>
            Inflow ₹{Math.round(monthlyInflow).toLocaleString('en-IN')}/mo
          </p>
        </div>
        <div className={`rounded-xl border px-3 py-3 min-h-[80px] ${isLight ? 'border-slate-200 bg-white' : 'border-border-subtle bg-surface-muted'}`}>
          <div className="flex items-center gap-1.5">
            <TrendingDown className="w-3.5 h-3.5 text-danger" />
            <p className="pf-section-label">Expenses</p>
          </div>
          <p className={`mt-1 text-lg font-extrabold font-mono ${isLight ? 'text-rose-700' : 'text-danger'}`}>
            {formatINR(totalExpenses)}
          </p>
          <p className={`text-[10px] font-mono mt-0.5 ${isLight ? 'text-slate-500' : 'pf-text-muted'}`}>
            Savings {formatINR(savings)} · {savingsRate}%
          </p>
        </div>
      </section>

      {/* Financial health */}
      {hasHealthScoreAccess ? (
        <section className={`rounded-xl border px-4 py-3 ${isLight ? 'border-slate-200 bg-white' : 'border-border-subtle bg-surface-muted'}`}>
          <div className="flex items-center justify-between gap-2">
            <p className="pf-section-label">Health</p>
            <span className="text-sm font-extrabold font-mono text-primary">
              {healthScore ? `${healthScoreValue}/100` : '—'}
            </span>
          </div>
          {healthScore ? (
            <>
              <div className={`mt-2 h-2 rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-white/10'}`}>
                <div className="h-full bg-primary" style={{ width: `${Math.min(100, healthScoreValue)}%` }} />
              </div>
              <p className={`mt-1 text-xs ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>{healthScore.grade}</p>
            </>
          ) : (
            <p className={`mt-2 text-xs ${isLight ? 'text-slate-500' : 'pf-text-muted'}`}>Add data to calculate score</p>
          )}
        </section>
      ) : (
        <section
          onClick={openUpgradeModal}
          className={`rounded-xl border px-4 py-3 cursor-pointer transition-all ${
            isLight ? 'border-amber-200 bg-amber-50/60' : 'border-warning-border bg-warning-muted'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className={`w-3.5 h-3.5 ${isLight ? 'text-amber-800' : 'text-warning'}`} />
              <p className={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-amber-800' : 'text-warning'}`}>
                PocketFi Score · Wealth
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                openUpgradeModal()
              }}
              className="text-[11px] font-bold text-primary hover:underline"
            >
              Unlock →
            </button>
          </div>
          <p className={`mt-1.5 text-xs ${isLight ? 'text-slate-700' : 'pf-text-secondary'}`}>
            Unlock your 5-pillar financial health score & priority recommendations.
          </p>
        </section>
      )}

      {/* Arthur briefing */}
      <section
        className={`rounded-xl border px-4 py-3 ${
          isLight ? 'border-violet-200 bg-violet-50' : 'border-ai-border bg-ai-muted'
        }`}
      >
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className={`w-4 h-4 ${isLight ? 'text-violet-600' : 'text-ai'}`} />
          <p className={`text-xs font-bold uppercase tracking-wide ${isLight ? 'text-violet-900' : 'text-ai'}`}>
            Arthur
          </p>
        </div>
        <p className={`text-sm leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>{arthurInsightText}</p>
        {scoreOpportunity?.title && (
          <p className={`mt-2 text-xs ${isLight ? 'text-amber-800' : 'text-amber-200'}`}>
            <Target className="inline w-3 h-3 mr-1" />
            {scoreOpportunity.title}: {scoreOpportunity.detail}
          </p>
        )}
        <button
          type="button"
          onClick={openArthurChat}
          className={`mt-3 inline-flex items-center gap-1 text-xs font-bold touch-manipulation min-h-[44px] ${
            isLight ? 'text-violet-700' : 'text-brand'
          }`}
        >
          Ask Arthur <ChevronRight className="w-4 h-4" />
        </button>
      </section>

      {/* Cash flow */}
      <section className={`border-t pt-4 ${dividerClass()}`}>
        <div className="flex items-center justify-between mb-2">
          <p className="pf-section-label">Cash Flow</p>
          {hasExpenseBreakdown && onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('/ledger')}
              className={`text-[11px] font-semibold touch-manipulation min-h-[44px] px-1 ${
                isLight ? 'text-slate-600' : 'pf-text-muted'
              }`}
            >
              Ledger →
            </button>
          )}
        </div>

        {!hasCashFlowData ? (
          <div
            className={`rounded-xl border border-dashed px-3 py-4 text-center ${
              isLight ? 'border-slate-300 bg-slate-50' : 'border-border-subtle bg-surface-muted'
            }`}
            style={{ minHeight: 100 }}
          >
            <p className={`text-sm font-mono font-bold ${isLight ? 'text-slate-800' : 'pf-text'}`}>
              {formatINR(totalIncome)} income · {formatINR(totalExpenses)} spent
            </p>
            <p className={`mt-1 text-xs ${isLight ? 'text-slate-500' : 'pf-text-muted'}`}>No trend data for {timeFilter}</p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('/ledger')}
                className="mt-2 text-xs font-bold text-primary touch-manipulation min-h-[44px]"
              >
                Add your first transaction →
              </button>
            )}
          </div>
        ) : (
          <div
            className={`rounded-xl border overflow-hidden ${isLight ? 'border-slate-200 bg-white' : 'border-border-subtle bg-surface-muted'}`}
            style={{ height: 180 }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyTrend} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <XAxis dataKey="month" stroke={axisStroke} fontSize={10} tickLine={false} />
                <YAxis stroke={axisStroke} fontSize={10} tickFormatter={(v) => formatINRAxis(v)} tickLine={false} width={42} />
                <Tooltip {...chartTooltip} formatter={seriesTooltipFormatter} />
                <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} barSize={10} />
                <Bar dataKey="expenses" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} barSize={10} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {hasExpenseBreakdown && (
          <div className="mt-3 space-y-2">
            {expenseCategories.slice(0, 3).map((cat) => (
              <div key={cat.name} className="flex items-center justify-between gap-2 text-xs font-mono">
                <span className={`truncate ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>{cat.name}</span>
                <span className={isLight ? 'text-slate-900 font-bold' : 'text-white font-bold'}>
                  {formatINR(cat.value)} · {cat.sharePct}%
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Wealth */}
      <section className={`border-t pt-4 ${dividerClass()}`}>
        <div className="flex items-center justify-between mb-2">
          <p className="pf-section-label">Wealth</p>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('/assets')}
              className={`text-[11px] font-semibold touch-manipulation min-h-[44px] px-1 ${
                isLight ? 'text-slate-600' : 'pf-text-muted'
              }`}
            >
              View →
            </button>
          )}
        </div>
        {!hasWealth ? (
          <div
            className={`rounded-xl px-3 py-3 ${isLight ? 'bg-slate-50 border border-slate-200' : 'bg-surface-muted border border-border-subtle'}`}
            style={{ minHeight: 88 }}
          >
            <p className={`text-xs ${isLight ? 'text-slate-600' : 'pf-text-muted'}`}>No investments added yet</p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('/assets')}
                className="mt-2 text-xs font-bold text-primary touch-manipulation min-h-[44px]"
              >
                + Add asset
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
            <div className={`rounded-lg py-2 ${isLight ? 'bg-emerald-50' : 'bg-success-muted'}`}>
              <p className="pf-section-label">Assets</p>
              <p className={`mt-1 font-bold ${isLight ? 'text-emerald-700' : 'text-success'}`}>
                {formatINR(wealth?.total_assets || totalAssets)}
              </p>
            </div>
            <div className={`rounded-lg py-2 ${isLight ? 'bg-rose-50' : 'bg-danger-muted'}`}>
              <p className="pf-section-label">Liabilities</p>
              <p className={`mt-1 font-bold ${isLight ? 'text-rose-700' : 'text-danger'}`}>
                {formatINR(wealth?.total_liabilities || totalLiabilities)}
              </p>
            </div>
            <div className={`rounded-lg py-2 ${isLight ? 'bg-slate-50' : 'bg-surface-muted'}`}>
              <p className="pf-section-label">Net</p>
              <p className={`mt-1 font-bold ${isLight ? 'text-slate-900' : 'pf-text'}`}>{formatINR(netWealth)}</p>
            </div>
          </div>
        )}
      </section>

      {/* Goals */}
      <section className={`border-t pt-4 ${dividerClass()}`}>
        <div className="flex items-center justify-between mb-2">
          <p className="pf-section-label">Goals</p>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('/goals')}
              className={`text-[11px] font-semibold touch-manipulation min-h-[44px] px-1 ${
                isLight ? 'text-slate-600' : 'pf-text-muted'
              }`}
            >
              All →
            </button>
          )}
        </div>
        {goals.length === 0 ? (
          <div
            className={`rounded-xl px-3 py-3 ${isLight ? 'bg-slate-50 border border-slate-200' : 'bg-surface-muted border border-border-subtle'}`}
            style={{ minHeight: 88 }}
          >
            <p className={`text-xs ${isLight ? 'text-slate-600' : 'pf-text-muted'}`}>
              Start tracking what you&apos;re building toward.
            </p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('/goals')}
                className="mt-2 text-xs font-bold text-primary touch-manipulation min-h-[44px]"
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
                  <p className={`text-sm font-semibold truncate ${isLight ? 'text-slate-900' : 'pf-text'}`}>
                    {goal.title}
                  </p>
                  <span className="text-xs font-mono font-bold text-primary">{goal.progress_pct}%</span>
                </div>
                <div className={`h-1.5 rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-white/10'}`}>
                  <div className="h-full bg-primary" style={{ width: `${goal.progress_pct}%` }} />
                </div>
                <p className={`text-[10px] font-mono ${isLight ? 'text-slate-500' : 'pf-text-muted'}`}>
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
