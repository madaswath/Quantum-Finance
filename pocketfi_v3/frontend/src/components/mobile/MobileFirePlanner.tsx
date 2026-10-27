import React from 'react'
import { formatINR } from '../../utils/formatCurrency'
import { MonteCarloFirePanel } from '../goals/MonteCarloFirePanel'
import { InvestmentCategoryAllocationPanel } from '../goals/InvestmentCategoryAllocationPanel'
import type { InvestmentAllocationRow } from '../../utils/budget503020'
import type { AllocationInsight, LiveAllocationRow } from '../../utils/firePortfolioAllocation'
import { mobileCard } from './mobileLayout'
import type { HouseholdPlan } from '../../utils/householdPlan'

export type MobileFirePlannerProps = {
  plan: HouseholdPlan
  currentAge: number
  targetRetireAge: number
  fireMonthlyExpense: number
  fireMonthlyInflow: number
  monthlyInvestment: number
  standardFireNumber: number
  totalCurrentPortfolio: number
  fireAchievedPct: number
  yearsToFIRE: number
  investmentAllocations: InvestmentAllocationRow[]
  livePortfolioRows: LiveAllocationRow[]
  livePortfolioTotal: number
  allocationInsights: AllocationInsight[]
  monthlyInvestSurplus: number
}

const formatAmount = (n: number) => Math.round(n).toLocaleString('en-IN')

export const MobileFirePlanner: React.FC<MobileFirePlannerProps> = ({
  plan,
  currentAge,
  targetRetireAge,
  fireMonthlyExpense,
  fireMonthlyInflow,
  monthlyInvestment,
  standardFireNumber,
  totalCurrentPortfolio,
  fireAchievedPct,
  yearsToFIRE,
  investmentAllocations,
  livePortfolioRows,
  livePortfolioTotal,
  allocationInsights,
  monthlyInvestSurplus,
}) => (
  <div id="fire" className="mobile-page space-y-4 font-sans scroll-mt-24">
    <section className={`${mobileCard()} space-y-3`}>
      <p className="text-sm font-bold pf-text">FIRE target</p>
      <p className="text-2xl font-extrabold font-mono text-warning break-all">{formatINR(standardFireNumber)}</p>
      <p className="text-[11px] pf-text-muted">
        {formatINR(totalCurrentPortfolio)} after the reserve · {fireAchievedPct}% · {yearsToFIRE || '—'} years
      </p>
      <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
        <div className="h-full bg-brand" style={{ width: `${fireAchievedPct}%` }} />
      </div>
    </section>

    <MonteCarloFirePanel
      defaultExpanded
      ready={plan.canProject}
      monthlyInvestment={monthlyInvestment}
      currentAge={currentAge}
      targetRetireAge={targetRetireAge}
      portfolioValue={totalCurrentPortfolio}
      monthlyInflow={fireMonthlyInflow}
      monthlyExpense={fireMonthlyExpense}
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
