import React from 'react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts'
import { ArrowRight, ChevronRight, Sparkles, Target, TrendingDown, TrendingUp } from 'lucide-react'
import { ThemePreset } from '../../types'
import { formatINR, formatINRAxis } from '../../utils/formatCurrency'
import { getRechartsAxisStroke, getRechartsTooltipProps, seriesTooltipFormatter } from '../../utils/chartTheme'
import { openArthurChat } from '../../utils/arthurEvents'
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

const sectionTitleClass = (light: boolean) =>
  light
    ? 'text-[11px] font-bold uppercase tracking-wider text-slate-500 font-mono'
    : 'text-[11px] font-bold uppercase tracking-wider text-[#86868b] font-mono'

const dividerClass = (light: boolean) => (light ? 'border-slate-200' : 'border-white/10')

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

  const monthLabel = new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

  const filterShell = isLight ? 'bg-slate-100 border-slate-300' : 'bg-black/40 border-white/10'
  const filterActive = isLight
    ? 'bg-white text-slate-900 border-slate-300 shadow-sm'
    : 'bg-white/15 text-white border-white/20'
  const filterIdle = isLight ? 'text-slate-600 border-transparent' : 'text-[#86868b] border-transparent'

  return (
    <div className="mobile-dashboard space-y-4 font-sans pb-2">
      {/* Compact header + filters */}
      <div className="space-y-2">
        <div>
          <h1 className={`text-lg font-extrabold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
            Financial Command Center
          </h1>
          <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-[#86868b]'}`}>{monthLabel}</p>
        </div>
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
      </div>

      {loadError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {loadError}
        </div>
      )}

      {/* Hero: Net worth */}
      <section className={`rounded-2xl border px-4 py-3 ${isLight ? 'border-slate-200 bg-white' : 'border-white/10 bg-white/[0.03]'}`}>
        <p className={sectionTitleClass(isLight)}>Net Worth</p>
        <p
          className={`mt-1 text-3xl font-extrabold font-mono tracking-tight ${
            netWorthValue >= 0
              ? isLight
                ? 'text-emerald-700'
                : 'text-emerald-400'
              : isLight
                ? 'text-rose-700'
                : 'text-rose-400'
          }`}
        >
          {formatINR(netWorthValue)}
        </p>
        <p className={`mt-1 text-xs font-mono ${isLight ? 'text-slate-500' : 'text-[#86868b]'}`}>
          Assets {formatINR(totalAssets)} · Liabilities {formatINR(totalLiabilities)}
        </p>
      </section>

      {/* Income / Expenses */}
      <section className="grid grid-cols-2 gap-3">
        <div className={`rounded-xl border px-3 py-3 min-h-[80px] ${isLight ? 'border-slate-200 bg-white' : 'border-white/10 bg-white/[0.03]'}`}>
          <div className="flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            <p className={sectionTitleClass(isLight)}>Income</p>
          </div>
          <p className={`mt-1 text-lg font-extrabold font-mono ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
            {formatINR(totalIncome)}
          </p>
          <p className={`text-[10px] font-mono mt-0.5 ${isLight ? 'text-slate-500' : 'text-[#86868b]'}`}>
            Inflow ₹{Math.round(monthlyInflow).toLocaleString('en-IN')}/mo
          </p>
        </div>
        <div className={`rounded-xl border px-3 py-3 min-h-[80px] ${isLight ? 'border-slate-200 bg-white' : 'border-white/10 bg-white/[0.03]'}`}>
          <div className="flex items-center gap-1.5">
            <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
            <p className={sectionTitleClass(isLight)}>Expenses</p>
          </div>
          <p className={`mt-1 text-lg font-extrabold font-mono ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
            {formatINR(totalExpenses)}
          </p>
          <p className={`text-[10px] font-mono mt-0.5 ${isLight ? 'text-slate-500' : 'text-[#86868b]'}`}>
            Savings {formatINR(savings)} · {savingsRate}%
          </p>
        </div>
      </section>

      {/* Financial health */}
      <section className={`rounded-xl border px-4 py-3 ${isLight ? 'border-slate-200 bg-white' : 'border-white/10 bg-white/[0.03]'}`}>
        <div className="flex items-center justify-between gap-2">
          <p className={sectionTitleClass(isLight)}>Financial Health</p>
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
          <p className={`mt-2 text-xs ${isLight ? 'text-slate-500' : 'text-[#86868b]'}`}>Add data to calculate score</p>
        )}
      </section>

      {/* Arthur briefing */}
      <section
        className={`rounded-xl border px-4 py-3 ${
          isLight ? 'border-violet-200 bg-violet-50' : 'border-purple-500/30 bg-purple-500/10'
        }`}
      >
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className={`w-4 h-4 ${isLight ? 'text-violet-600' : 'text-purple-300'}`} />
          <p className={`text-xs font-bold uppercase tracking-wide ${isLight ? 'text-violet-900' : 'text-purple-200'}`}>
            Arthur · Financial Briefing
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
            isLight ? 'text-violet-700' : 'text-cyanAccent'
          }`}
        >
          Ask Arthur <ChevronRight className="w-4 h-4" />
        </button>
      </section>

      {/* Cash flow */}
      <section className={`border-t pt-4 ${dividerClass(isLight)}`}>
        <div className="flex items-center justify-between mb-2">
          <p className={sectionTitleClass(isLight)}>Cash Flow</p>
          {hasExpenseBreakdown && onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('/ledger')}
              className={`text-[11px] font-semibold touch-manipulation min-h-[44px] px-1 ${
                isLight ? 'text-slate-600' : 'text-[#86868b]'
              }`}
            >
              View ledger →
            </button>
          )}
        </div>

        {!hasCashFlowData ? (
          <div
            className={`rounded-xl border border-dashed px-3 py-4 text-center ${
              isLight ? 'border-slate-300 bg-slate-50' : 'border-white/15 bg-white/[0.02]'
            }`}
            style={{ minHeight: 100 }}
          >
            <p className={`text-sm font-mono font-bold ${isLight ? 'text-slate-800' : 'text-white'}`}>
              {formatINR(totalIncome)} income · {formatINR(totalExpenses)} spent
            </p>
            <p className={`mt-1 text-xs ${isLight ? 'text-slate-500' : 'text-[#86868b]'}`}>No trend data for {timeFilter}</p>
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
            className={`rounded-xl border overflow-hidden ${isLight ? 'border-slate-200 bg-white' : 'border-white/10 bg-white/[0.02]'}`}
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
      <section className={`border-t pt-4 ${dividerClass(isLight)}`}>
        <div className="flex items-center justify-between mb-2">
          <p className={sectionTitleClass(isLight)}>Wealth</p>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('/assets')}
              className={`text-[11px] font-semibold touch-manipulation min-h-[44px] px-1 ${
                isLight ? 'text-slate-600' : 'text-[#86868b]'
              }`}
            >
              View →
            </button>
          )}
        </div>
        {!hasWealth ? (
          <div
            className={`rounded-xl px-3 py-3 ${isLight ? 'bg-slate-50 border border-slate-200' : 'bg-white/[0.02] border border-white/10'}`}
            style={{ minHeight: 88 }}
          >
            <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-[#86868b]'}`}>No investments added yet</p>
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
            <div className={`rounded-lg py-2 ${isLight ? 'bg-emerald-50' : 'bg-emerald-500/10'}`}>
              <p className={sectionTitleClass(isLight)}>Assets</p>
              <p className={`mt-1 font-bold ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                {formatINR(wealth?.total_assets || totalAssets)}
              </p>
            </div>
            <div className={`rounded-lg py-2 ${isLight ? 'bg-rose-50' : 'bg-rose-500/10'}`}>
              <p className={sectionTitleClass(isLight)}>Liabilities</p>
              <p className={`mt-1 font-bold ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
                {formatINR(wealth?.total_liabilities || totalLiabilities)}
              </p>
            </div>
            <div className={`rounded-lg py-2 ${isLight ? 'bg-slate-50' : 'bg-white/[0.04]'}`}>
              <p className={sectionTitleClass(isLight)}>Net</p>
              <p className={`mt-1 font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>{formatINR(netWealth)}</p>
            </div>
          </div>
        )}
      </section>

      {/* Goals */}
      <section className={`border-t pt-4 ${dividerClass(isLight)}`}>
        <div className="flex items-center justify-between mb-2">
          <p className={sectionTitleClass(isLight)}>Goals</p>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('/goals')}
              className={`text-[11px] font-semibold touch-manipulation min-h-[44px] px-1 ${
                isLight ? 'text-slate-600' : 'text-[#86868b]'
              }`}
            >
              View all →
            </button>
          )}
        </div>
        {goals.length === 0 ? (
          <div
            className={`rounded-xl px-3 py-3 ${isLight ? 'bg-slate-50 border border-slate-200' : 'bg-white/[0.02] border border-white/10'}`}
            style={{ minHeight: 88 }}
          >
            <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-[#86868b]'}`}>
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
                  <p className={`text-sm font-semibold truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    {goal.title}
                  </p>
                  <span className="text-xs font-mono font-bold text-primary">{goal.progress_pct}%</span>
                </div>
                <div className={`h-1.5 rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-white/10'}`}>
                  <div className="h-full bg-primary" style={{ width: `${goal.progress_pct}%` }} />
                </div>
                <p className={`text-[10px] font-mono ${isLight ? 'text-slate-500' : 'text-[#86868b]'}`}>
                  {formatINR(goal.current_amount)} / {formatINR(goal.adjusted_target_amount)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {onNavigate && (
        <button
          type="button"
          onClick={() => onNavigate('/budget')}
          className={`w-full flex items-center justify-between rounded-xl border px-4 py-3 touch-manipulation min-h-[48px] ${
            isLight ? 'border-slate-200 bg-white text-slate-800' : 'border-white/10 bg-white/[0.03] text-slate-200'
          }`}
        >
          <span className="text-sm font-semibold">Budget & 50/30/20</span>
          <ArrowRight className="w-4 h-4 opacity-60" />
        </button>
      )}
    </div>
  )
}
