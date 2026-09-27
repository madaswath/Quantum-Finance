import { useEffect, useState } from 'react'
import {
  fetchGoals,
  fetchBudgets,
  fetchAssets,
  fetchAccounts,
  fetchLiabilities,
  fetchRecurringEntries,
  fetchMasterPlannerSummary,
  simulateFIRE,
} from '../services/api'
import { UserProfile } from '../types'
import { buildInvestmentAllocations, getMonthlyInvestSurplus } from '../utils/budget503020'
import { buildLivePortfolioAllocations } from '../utils/firePortfolioAllocation'
import { computePortfolioTotals } from '../utils/portfolioAggregation'

export function useGoalsPlannerData(profile?: UserProfile | null) {
  const [goals, setGoals] = useState<any[]>([])
  const [budgets, setBudgets] = useState<any[]>([])
  const [assets, setAssets] = useState<any[]>([])
  const [accounts, setAccounts] = useState<any[]>([])
  const [liabilities, setLiabilities] = useState<any[]>([])
  const [recurring, setRecurring] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [plannerSummary, setPlannerSummary] = useState<any>(null)
  const [fireResult, setFireResult] = useState<any>(null)

  const [currentAge, setCurrentAge] = useState(30)
  const [targetRetireAge, setTargetRetireAge] = useState(50)
  const [fireMonthlyInflow, setFireMonthlyInflow] = useState(350000)
  const [fireMonthlyExpense, setFireMonthlyExpense] = useState(280000)
  const [expectedReturnRate] = useState(12.0)
  const [inflationRateVal] = useState(6.0)

  const loadPlannerData = async () => {
    setLoading(true)
    try {
      const [gData, bData, aData, accData, liabData, rData, planner] = await Promise.all([
        fetchGoals().catch(() => []),
        fetchBudgets().catch(() => []),
        fetchAssets().catch(() => []),
        fetchAccounts().catch(() => []),
        fetchLiabilities().catch(() => []),
        fetchRecurringEntries().catch(() => []),
        fetchMasterPlannerSummary().catch(() => null),
      ])
      setGoals(gData || [])
      setBudgets(bData || [])
      setAssets(aData || [])
      setAccounts(accData || [])
      setLiabilities(liabData || [])
      setRecurring(rData || [])
      setPlannerSummary(planner)

      const profileInflow = parseFloat(String(profile?.monthly_take_home || 0))
      const plannerInflow = parseFloat(String(planner?.cashflow_summary?.monthly_inflows || 0))
      const plannerOutflow = parseFloat(String(planner?.cashflow_summary?.monthly_outflows || 0))
      const budgetOutflow = (bData || [])
        .filter(
          (b: any) =>
            !b.category.toLowerCase().includes('invest') &&
            !b.category.toLowerCase().includes('saving') &&
            !b.category.toLowerCase().includes('sip'),
        )
        .reduce((sum: number, b: any) => sum + parseFloat(b.allocated_amount || 0), 0)
      const resolvedInflow = plannerInflow || profileInflow || 350000
      const resolvedExpense = plannerOutflow || budgetOutflow || resolvedInflow * 0.8
      setFireMonthlyInflow(resolvedInflow)
      setFireMonthlyExpense(resolvedExpense)

      if (profile?.planned_retirement_age) {
        setTargetRetireAge(Number(profile.planned_retirement_age))
      }
      if (profile?.dob) {
        const birth = new Date(profile.dob)
        const today = new Date()
        let age = today.getFullYear() - birth.getFullYear()
        const m = today.getMonth() - birth.getMonth()
        if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--
        setCurrentAge(Math.max(18, age))
      }
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadPlannerData()
  }, [])

  useEffect(() => {
    const runFireSim = async () => {
      if (!plannerSummary) return
      const portfolioTotals = computePortfolioTotals(accounts, assets, liabilities)
      const portfolioValue = portfolioTotals.totalAssets
      const monthlySurplus = Math.max(0, fireMonthlyInflow - fireMonthlyExpense)
      try {
        const result = await simulateFIRE({
          current_age: currentAge,
          target_retirement_age: targetRetireAge,
          current_annual_expense: fireMonthlyExpense * 12,
          current_portfolio_value: portfolioValue,
          monthly_investment: monthlySurplus,
          expected_return_rate: expectedReturnRate,
          inflation_rate: inflationRateVal,
          swr_rate: 4.0,
        })
        setFireResult(result)
      } catch (err) {
        console.error(err)
      }
    }
    void runFireSim()
  }, [
    plannerSummary,
    currentAge,
    targetRetireAge,
    fireMonthlyInflow,
    fireMonthlyExpense,
    expectedReturnRate,
    inflationRateVal,
    assets,
    accounts,
    liabilities,
  ])

  const portfolioTotals = computePortfolioTotals(accounts, assets, liabilities)
  const totalCurrentPortfolio = portfolioTotals.totalAssets
  const livePortfolioAllocation = buildLivePortfolioAllocations(accounts, assets, liabilities)
  const yearsUntilRetirement = Math.max(1, targetRetireAge - currentAge)
  const standardFireNumber = fireResult?.fire_number || plannerSummary?.fire_tiers?.standard_fire || 0
  const fireAchievedPct =
    standardFireNumber > 0
      ? Math.min(100, Math.round((totalCurrentPortfolio / standardFireNumber) * 100))
      : 0
  const yearsToFIRE = fireResult?.years_to_fire ?? yearsUntilRetirement
  const readinessScore = plannerSummary?.cashflow_summary?.readiness_score_pct ?? 0
  const netMonthlySurplus = Math.max(0, fireMonthlyInflow - fireMonthlyExpense)
  const monthlyInvestSurplus = getMonthlyInvestSurplus(fireMonthlyInflow)
  const investmentAllocations = buildInvestmentAllocations(fireMonthlyInflow, {
    budgets,
    recurring,
    goals,
  })

  return {
    goals,
    setGoals,
    budgets,
    assets,
    loading,
    plannerSummary,
    fireResult,
    currentAge,
    setCurrentAge,
    targetRetireAge,
    setTargetRetireAge,
    fireMonthlyInflow,
    setFireMonthlyInflow,
    fireMonthlyExpense,
    setFireMonthlyExpense,
    inflationRateVal,
    yearsUntilRetirement,
    standardFireNumber,
    futureAnnualExpensesAtRetire:
      fireMonthlyExpense * 12 * Math.pow(1 + inflationRateVal / 100, yearsUntilRetirement),
    fireAchievedPct,
    yearsToFIRE,
    readinessScore,
    netMonthlySurplus,
    totalCurrentPortfolio,
    monthlyInvestSurplus,
    investmentAllocations,
    livePortfolioAllocation,
    loadPlannerData,
  }
}
