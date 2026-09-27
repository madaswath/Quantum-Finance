import React, { useEffect } from 'react'
import { Flame } from 'lucide-react'
import { UserProfile } from '../types'
import { useGoalsPlannerData } from '../hooks/useGoalsPlannerData'
import { usePremiumAccess } from '../core/billing/usePremiumAccess'
import { MonteCarloFirePanel } from '../components/goals/MonteCarloFirePanel'
import { InvestmentCategoryAllocationPanel } from '../components/goals/InvestmentCategoryAllocationPanel'
import { MobileFirePlanner } from '../components/mobile/MobileFirePlanner'
import { LoadingState } from '../components/ui/LoadingState'
import { APP_PATHS } from '../routing/paths'
import type { NavigateFn } from '../routing/navigation'

interface FirePageProps {
  profile?: UserProfile | null
  navigate: NavigateFn
}

const formatAmount = (n: number) => Math.round(parseFloat(String(n || 0))).toLocaleString('en-IN')

export const FirePage: React.FC<FirePageProps> = ({ profile, navigate }) => {
  const { isPremium } = usePremiumAccess()
  const planner = useGoalsPlannerData(profile)

  useEffect(() => {
    if (!isPremium) {
      navigate(APP_PATHS.overview, { replace: true })
    }
  }, [isPremium, navigate])

  if (!isPremium) {
    return null
  }

  if (planner.loading) {
    return (
      <div className="mobile-page py-12">
        <LoadingState label="Loading FIRE planner…" />
      </div>
    )
  }

  return (
    <div className="mobile-page space-y-4 font-sans">
      <div className="flex items-start gap-3">
        <div className="p-2.5 rounded-xl bg-warning-muted border border-warning-border text-warning">
          <Flame className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h1 className="text-lg lg:text-xl font-extrabold pf-text">FIRE intelligence</h1>
          <p className="text-xs pf-text-muted mt-0.5">
            Monte Carlo simulations and investment category allocation. Basic FIRE targets live on{' '}
            <button
              type="button"
              className="text-brand font-bold underline-offset-2 hover:underline"
              onClick={() => navigate(APP_PATHS.goals)}
            >
              Goals
            </button>
            .
          </p>
        </div>
      </div>

      <div className="lg:hidden">
        <MobileFirePlanner
          currentAge={planner.currentAge}
          targetRetireAge={planner.targetRetireAge}
          fireMonthlyExpense={planner.fireMonthlyExpense}
          fireMonthlyInflow={planner.fireMonthlyInflow}
          standardFireNumber={planner.standardFireNumber}
          totalCurrentPortfolio={planner.totalCurrentPortfolio}
          fireAchievedPct={planner.fireAchievedPct}
          yearsToFIRE={planner.yearsToFIRE}
          investmentAllocations={planner.investmentAllocations}
          livePortfolioRows={planner.livePortfolioAllocation.rows}
          livePortfolioTotal={planner.livePortfolioAllocation.totalAssets}
          allocationInsights={planner.livePortfolioAllocation.insights}
          monthlyInvestSurplus={planner.monthlyInvestSurplus}
          onAgeChange={planner.setCurrentAge}
          onRetireAgeChange={planner.setTargetRetireAge}
          onInflowChange={planner.setFireMonthlyInflow}
          onExpenseChange={planner.setFireMonthlyExpense}
        />
      </div>

      <div className="hidden lg:block space-y-6 font-sans">
        <MonteCarloFirePanel
          defaultExpanded
          currentAge={planner.currentAge}
          onCurrentAgeChange={planner.setCurrentAge}
          targetRetireAge={planner.targetRetireAge}
          onTargetRetireAgeChange={planner.setTargetRetireAge}
          portfolioValue={planner.totalCurrentPortfolio}
          monthlyInflow={planner.fireMonthlyInflow}
          onMonthlyInflowChange={planner.setFireMonthlyInflow}
          monthlyExpense={planner.fireMonthlyExpense}
          onMonthlyExpenseChange={planner.setFireMonthlyExpense}
        />
        <InvestmentCategoryAllocationPanel
          liveRows={planner.livePortfolioAllocation.rows}
          liveTotalAssets={planner.livePortfolioAllocation.totalAssets}
          insights={planner.livePortfolioAllocation.insights}
          investmentAllocations={planner.investmentAllocations}
          monthlyInvestSurplus={planner.monthlyInvestSurplus}
          formatAmount={formatAmount}
          defaultExpanded
        />
      </div>
    </div>
  )
}
