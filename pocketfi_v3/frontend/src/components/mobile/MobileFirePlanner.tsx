import React from 'react'
import { Clock, Flame } from 'lucide-react'
import { formatINR } from '../../utils/formatCurrency'
import { MonteCarloFirePanel } from '../goals/MonteCarloFirePanel'
import { InvestmentCategoryAllocationPanel } from '../goals/InvestmentCategoryAllocationPanel'
import type { InvestmentAllocationRow } from '../../utils/budget503020'
import type { AllocationInsight, LiveAllocationRow } from '../../utils/firePortfolioAllocation'
import { mobileCard, mobileSectionTitle } from './mobileLayout'

export type MobileFirePlannerProps = {
  currentAge: number
  targetRetireAge: number
  fireMonthlyExpense: number
  fireMonthlyInflow: number
  standardFireNumber: number
  totalCurrentPortfolio: number
  fireAchievedPct: number
  yearsToFIRE: number
  investmentAllocations: InvestmentAllocationRow[]
  livePortfolioRows: LiveAllocationRow[]
  livePortfolioTotal: number
  allocationInsights: AllocationInsight[]
  monthlyInvestSurplus: number
  onAgeChange: (age: number) => void
  onRetireAgeChange: (age: number) => void
  onInflowChange: (v: number) => void
  onExpenseChange: (v: number) => void
}

const formatAmount = (n: number) => Math.round(n).toLocaleString('en-IN')

export const MobileFirePlanner: React.FC<MobileFirePlannerProps> = ({
  currentAge,
  targetRetireAge,
  fireMonthlyExpense,
  fireMonthlyInflow,
  standardFireNumber,
  totalCurrentPortfolio,
  fireAchievedPct,
  yearsToFIRE,
  investmentAllocations,
  livePortfolioRows,
  livePortfolioTotal,
  allocationInsights,
  monthlyInvestSurplus,
  onAgeChange,
  onRetireAgeChange,
  onInflowChange,
  onExpenseChange,
}) => (
  <div id="fire" className="mobile-page space-y-4 font-sans scroll-mt-24">
    <section className={`${mobileCard()} border-warning-border space-y-3`}>
      <div className="flex items-center gap-2">
        <Flame className="w-5 h-5 text-warning" />
        <p className="text-sm font-bold pf-text">FIRE target</p>
      </div>
      <p className="text-2xl font-extrabold font-mono text-warning break-all">{formatINR(standardFireNumber)}</p>
      <p className="text-[11px] pf-text-muted">
        Portfolio {formatINR(totalCurrentPortfolio)} · {fireAchievedPct}% of target · {yearsToFIRE}y timeline
      </p>
      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full bg-gradient-to-r from-amber-500 to-success" style={{ width: `${fireAchievedPct}%` }} />
      </div>
      <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
        <label className="space-y-1 min-w-0">
          <span className={mobileSectionTitle()}>Age</span>
          <input
            type="number"
            value={currentAge}
            onChange={(e) => onAgeChange(parseInt(e.target.value, 10) || currentAge)}
            className="pf-field h-9 w-full text-center text-xs"
          />
        </label>
        <label className="space-y-1 min-w-0">
          <span className={mobileSectionTitle()}>Retire at</span>
          <input
            type="number"
            value={targetRetireAge}
            onChange={(e) => onRetireAgeChange(parseInt(e.target.value, 10) || targetRetireAge)}
            className="pf-field h-9 w-full text-center text-xs"
          />
        </label>
        <label className="space-y-1 min-w-0">
          <span className={mobileSectionTitle()}>Inflow/mo</span>
          <input
            type="number"
            value={Math.round(fireMonthlyInflow)}
            onChange={(e) => onInflowChange(parseFloat(e.target.value) || 0)}
            className="pf-field h-9 w-full text-center text-xs text-success"
          />
        </label>
        <label className="space-y-1 min-w-0">
          <span className={mobileSectionTitle()}>Expense/mo</span>
          <input
            type="number"
            value={Math.round(fireMonthlyExpense)}
            onChange={(e) => onExpenseChange(parseFloat(e.target.value) || 0)}
            className="pf-field h-9 w-full text-center text-xs text-danger"
          />
        </label>
      </div>
      <p className="text-[10px] pf-text-muted flex items-center gap-1">
        <Clock className="w-3 h-3 shrink-0" /> Surplus {formatINR(Math.max(0, fireMonthlyInflow - fireMonthlyExpense))}/mo
      </p>
    </section>

    <MonteCarloFirePanel
      defaultExpanded
      currentAge={currentAge}
      onCurrentAgeChange={onAgeChange}
      targetRetireAge={targetRetireAge}
      onTargetRetireAgeChange={onRetireAgeChange}
      portfolioValue={totalCurrentPortfolio}
      monthlyInflow={fireMonthlyInflow}
      onMonthlyInflowChange={onInflowChange}
      monthlyExpense={fireMonthlyExpense}
      onMonthlyExpenseChange={onExpenseChange}
    />

    <InvestmentCategoryAllocationPanel
      liveRows={livePortfolioRows}
      liveTotalAssets={livePortfolioTotal}
      insights={allocationInsights}
      investmentAllocations={investmentAllocations}
      monthlyInvestSurplus={monthlyInvestSurplus}
      formatAmount={formatAmount}
      defaultExpanded
    />
  </div>
)
