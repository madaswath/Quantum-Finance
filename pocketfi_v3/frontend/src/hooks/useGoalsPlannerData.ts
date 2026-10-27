import { useEffect, useMemo, useState } from 'react'
import {
  fetchGoals,
  fetchBudgets,
  fetchAssets,
  fetchAccounts,
  fetchLiabilities,
  fetchRecurringEntries,
  fetchMasterPlannerSummary,
  fetchTransactions,
  simulateFIRE,
} from '../services/api'
import { UserProfile } from '../types'
import { buildInvestmentAllocations } from '../utils/budget503020'
import { buildLivePortfolioAllocations, type AllocationInsight } from '../utils/firePortfolioAllocation'
import { computePortfolioTotals } from '../utils/portfolioAggregation'
import { buildHouseholdPlan, type HouseholdPlan } from '../utils/householdPlan'
import { assessLoans, emiStillDueAfterMonths, INCOME_HIKE_RATE } from '../utils/loanPayoff'

const EMPTY_PLAN: HouseholdPlan = buildHouseholdPlan({
  incomeFromLedger: 0,
  spentLiving: 0,
  budgetLiving: 0,
  budgetInvest: 0,
  totalAssets: 0,
  totalLiabilities: 0,
  monthlyEmi: 0,
})

function sumCategory(rows: Array<{ category?: string; allocated_amount?: number | string }>, invest: boolean) {
  return rows
    .filter((row) => {
      const cat = String(row.category || '')
      if (cat.includes(' - ')) return false
      const lower = cat.toLowerCase()
      const isInvest = lower.includes('invest') || lower.includes('saving') || lower.includes('sip')
      return invest ? isInvest : !isInvest
    })
    .reduce((sum, row) => sum + (parseFloat(String(row.allocated_amount || 0)) || 0), 0)
}

function sumAmounts(rows: Array<{ amount?: number }>) {
  return rows.reduce((sum, row) => sum + (parseFloat(String(row.amount || 0)) || 0), 0)
}

function sumSpend(rows: Array<{ amount?: number; category?: string }>) {
  return rows
    .filter((row) => {
      const cat = String(row.category || '').toLowerCase()
      return !cat.includes('invest') && !cat.includes('saving') && !cat.includes('sip')
    })
    .reduce((sum, row) => sum + (parseFloat(String(row.amount || 0)) || 0), 0)
}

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
  const [spentLiving, setSpentLiving] = useState(0)
  const [incomeFromLedger, setIncomeFromLedger] = useState(0)
  const [expectedReturnRate] = useState(12.0)
  const [inflationRateVal] = useState(6.0)

  const loadPlannerData = async () => {
    setLoading(true)
    try {
      const [gData, bData, aData, accData, liabData, rData, planner, expenseTx, incomeTx] = await Promise.all([
        fetchGoals().catch(() => []),
        fetchBudgets().catch(() => []),
        fetchAssets().catch(() => []),
        fetchAccounts().catch(() => []),
        fetchLiabilities().catch(() => []),
        fetchRecurringEntries().catch(() => []),
        fetchMasterPlannerSummary().catch(() => null),
        fetchTransactions(undefined, 'expense', 1, 200, undefined, undefined, undefined, undefined, { period: 'month' }).catch(() => null),
        fetchTransactions(undefined, 'income', 1, 200, undefined, undefined, undefined, undefined, { period: 'month' }).catch(() => null),
      ])
      setGoals(gData || [])
      setBudgets(bData || [])
      setAssets(aData || [])
      setAccounts(accData || [])
      setLiabilities(liabData || [])
      setRecurring(rData || [])
      setPlannerSummary(planner)
      const spentFromPlan = parseFloat(String(planner?.cashflow_summary?.spent_living_monthly || 0))
      setSpentLiving(spentFromPlan || sumSpend((expenseTx?.items || []) as Array<{ amount?: number; category?: string }>))
      setIncomeFromLedger(sumAmounts((incomeTx?.items || []) as Array<{ amount?: number }>))
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadPlannerData()
  }, [])

  const portfolioTotals = computePortfolioTotals(accounts, assets, liabilities)
  const monthlyEmi = liabilities.reduce((sum, row) => sum + (parseFloat(String(row.emi_amount || 0)) || 0), 0)
  const plan = useMemo(
    () =>
      buildHouseholdPlan({
        dob: profile?.dob,
        plannedRetirementAge: profile?.planned_retirement_age,
        monthlyTakeHome: profile?.monthly_take_home,
        incomeFromLedger,
        spentLiving,
        budgetLiving: sumCategory(budgets, false),
        budgetInvest: sumCategory(budgets, true),
        totalAssets: portfolioTotals.totalAssets,
        totalLiabilities: portfolioTotals.totalLiabilities,
        monthlyEmi,
      }),
    [profile, incomeFromLedger, spentLiving, budgets, portfolioTotals.totalAssets, portfolioTotals.totalLiabilities, monthlyEmi],
  )

  const loanProjection = useMemo(() => assessLoans(liabilities), [liabilities])

  useEffect(() => {
    if (!plan.canProject || loanProjection.gaps.length > 0) {
      setFireResult(null)
      return
    }
    const years = Math.max(1, plan.retireAge - plan.age)
    const livingExEmi = Math.max(0, plan.monthlyLiving - plan.monthlyEmi)
    const emiAtRetirement = emiStillDueAfterMonths(loanProjection.ready, years * 12)
    const runFireSim = async () => {
      try {
        const result = await simulateFIRE({
          current_age: plan.age,
          target_retirement_age: plan.retireAge,
          current_annual_expense: (livingExEmi + emiAtRetirement) * 12,
          current_portfolio_value: plan.firePortfolio,
          monthly_investment: Math.max(0, plan.monthlyInflow - plan.monthlyLiving),
          monthly_income: plan.monthlyInflow,
          monthly_living_ex_emi: livingExEmi,
          income_growth_rate: INCOME_HIKE_RATE,
          loans: loanProjection.ready.map((loan) => ({
            outstanding: loan.outstanding,
            annual_interest_rate: loan.annual_interest_rate,
            monthly_emi: loan.monthly_emi,
            kind: loan.kind,
            months_remaining: loan.months_remaining,
          })),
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
  }, [plan, expectedReturnRate, inflationRateVal, loanProjection])

  const livePortfolioAllocation = buildLivePortfolioAllocations(accounts, assets, liabilities)
  const yearsUntilRetirement = plan.canProject ? Math.max(1, plan.retireAge - plan.age) : 0
  const fallbackTarget = plan.canProject
    ? (plan.monthlyLiving * 12 * Math.pow(1 + inflationRateVal / 100, yearsUntilRetirement)) / 0.04
    : 0
  const standardFireNumber = plan.canProject ? fireResult?.fire_number || fallbackTarget : 0
  const fireAchievedPct =
    standardFireNumber > 0 ? Math.min(100, Math.round((plan.firePortfolio / standardFireNumber) * 100)) : 0
  const yearsToFIRE = plan.canProject && loanProjection.gaps.length === 0
    ? fireResult?.years_to_fire ?? yearsUntilRetirement
    : 0
  const built = buildInvestmentAllocations(plan.monthlyInflow, { budgets, recurring, goals }, plan.monthlyInvest)
  const investmentAllocations = plan.emergencyGap > 0
    ? built.map((row) => ({
      ...row,
      sharePct: row.id === 'debt' ? 100 : 0,
      suggestedAmount: row.id === 'debt' ? plan.monthlyInvest : 0,
    }))
    : built
  const allocationInsights: AllocationInsight[] = livePortfolioAllocation.insights.slice(0, 6)

  return {
    goals,
    setGoals,
    budgets,
    assets,
    liabilities,
    loading,
    plannerSummary,
    fireResult,
    plan: loading ? EMPTY_PLAN : plan,
    currentAge: plan.age,
    targetRetireAge: plan.retireAge,
    fireMonthlyInflow: plan.monthlyInflow,
    fireMonthlyExpense: plan.monthlyLiving,
    inflationRateVal,
    yearsUntilRetirement,
    standardFireNumber,
    futureAnnualExpensesAtRetire: plan.monthlyLiving * 12 * Math.pow(1 + inflationRateVal / 100, yearsUntilRetirement || 0),
    fireAchievedPct,
    yearsToFIRE,
    totalCurrentPortfolio: plan.firePortfolio,
    loanGaps: loanProjection.gaps,
    readyLoans: loanProjection.ready,
    incomeHikeRate: INCOME_HIKE_RATE,
    monthlyInvestSurplus: plan.monthlyInvest,
    investmentAllocations,
    livePortfolioAllocation: { ...livePortfolioAllocation, insights: allocationInsights },
    loadPlannerData,
  }
}
