export type PlanInsight = {
  id: string
  title: string
  body: string
}

export type HouseholdPlan = {
  hasAge: boolean
  hasRetireAge: boolean
  age: number
  retireAge: number
  monthlyInflow: number
  monthlyLiving: number
  livingSource: 'spent' | 'budget' | 'missing'
  monthlyEmi: number
  /** EMI subtracted on top of living costs. Ledger spend already includes the debit, so this is 0 then. */
  extraEmi: number
  monthlyInvest: number
  totalAssets: number
  totalLiabilities: number
  netWorth: number
  emergencyMonths: number
  emergencyTarget: number
  emergencyHeld: number
  emergencyGap: number
  /** Assets left after loans and after holding back six months of living costs. */
  firePortfolio: number
  canProject: boolean
  insights: PlanInsight[]
}

const EMERGENCY_MONTHS = 6

export function buildHouseholdPlan(input: {
  dob?: string | null
  plannedRetirementAge?: number | null
  monthlyTakeHome?: number | null
  incomeFromLedger: number
  spentLiving: number
  budgetLiving: number
  budgetInvest: number
  totalAssets: number
  totalLiabilities: number
  monthlyEmi: number
}): HouseholdPlan {
  const hasAge = Boolean(input.dob)
  const age = hasAge ? ageFromDob(String(input.dob)) : 0
  const retireAge = Number(input.plannedRetirementAge || 0)
  const hasRetireAge = retireAge > age && retireAge > 0
  const monthlyInflow = round(input.monthlyTakeHome || input.incomeFromLedger || 0)
  const spentLiving = round(input.spentLiving)
  const budgetLiving = round(input.budgetLiving)
  const livingSource: HouseholdPlan['livingSource'] = budgetLiving > 0 ? 'budget' : spentLiving > 0 ? 'spent' : 'missing'
  const monthlyEmi = round(input.monthlyEmi)
  const budgetCaps = livingSource === 'budget' ? budgetLiving : livingSource === 'spent' ? spentLiving : 0
  const monthlyLiving = budgetCaps + (livingSource === 'budget' ? monthlyEmi : 0)
  const extraEmi = 0
  const afterBills = Math.max(0, monthlyInflow - monthlyLiving)
  const budgetInvest = round(input.budgetInvest)
  const monthlyInvest = monthlyInflow <= 0
    ? 0
    : budgetInvest > 0
      ? Math.min(budgetInvest, afterBills)
      : afterBills
  const totalAssets = round(input.totalAssets)
  const totalLiabilities = round(input.totalLiabilities)
  const emergencyTarget = round(monthlyLiving * EMERGENCY_MONTHS)
  const emergencyHeld = Math.min(totalAssets, emergencyTarget)
  const emergencyGap = Math.max(0, emergencyTarget - totalAssets)
  const firePortfolio = Math.max(0, totalAssets - emergencyTarget)
  const insights = buildInsights({
    hasAge,
    hasRetireAge,
    monthlyInflow,
    monthlyLiving,
    livingSource,
    monthlyEmi,
    extraEmi,
    emergencyTarget,
    emergencyGap,
    emergencyHeld,
    totalAssets,
    totalLiabilities,
    monthlyInvest,
  })
  const canProject = hasAge && hasRetireAge && monthlyInflow > 0 && monthlyLiving > 0

  return {
    hasAge,
    hasRetireAge,
    age: hasAge ? age : 0,
    retireAge: hasRetireAge ? retireAge : 0,
    monthlyInflow,
    monthlyLiving,
    livingSource,
    monthlyEmi,
    extraEmi,
    monthlyInvest,
    totalAssets,
    totalLiabilities,
    netWorth: totalAssets - totalLiabilities,
    emergencyMonths: EMERGENCY_MONTHS,
    emergencyTarget,
    emergencyHeld,
    emergencyGap,
    firePortfolio,
    canProject,
    insights,
  }
}

function buildInsights(input: {
  hasAge: boolean
  hasRetireAge: boolean
  monthlyInflow: number
  monthlyLiving: number
  livingSource: HouseholdPlan['livingSource']
  monthlyEmi: number
  extraEmi: number
  emergencyTarget: number
  emergencyGap: number
  emergencyHeld: number
  totalAssets: number
  totalLiabilities: number
  monthlyInvest: number
}): PlanInsight[] {
  const insights: PlanInsight[] = []
  if (!input.hasAge) {
    insights.push({
      id: 'dob',
      title: 'Date of birth is missing',
      body: 'Add it in Settings. The projection needs your age and will not use a placeholder.',
    })
  }
  if (!input.hasRetireAge) {
    insights.push({
      id: 'retire',
      title: 'Retirement age is missing',
      body: 'Set the age you plan to stop in Settings. The timeline uses that age.',
    })
  }
  if (input.monthlyInflow <= 0) {
    insights.push({
      id: 'income',
      title: 'Monthly income is missing',
      body: 'Add take-home pay in Settings, or import an income row. The projection will not assume a salary.',
    })
  }
  if (input.monthlyLiving <= 0) {
    insights.push({
      id: 'living',
      title: 'Living cost is missing',
      body: 'Import spending or set a budget. The corpus and the six-month reserve both use that monthly cost.',
    })
  }
  if (input.emergencyTarget > 0 && input.emergencyGap > 0) {
    insights.push({
      id: 'emergency',
      title: 'Six-month backup is short',
      body: `The reserve is ${inr(input.emergencyTarget)}. Assets hold ${inr(input.emergencyHeld)}. New savings go to that reserve before the retirement mix.`,
    })
  } else if (input.emergencyTarget > 0) {
    insights.push({
      id: 'emergency-ok',
      title: 'Six-month backup is in your assets',
      body: `${inr(input.emergencyTarget)} stays out of the retirement corpus. Loans stay on their EMI until they close.`,
    })
  }
  if (input.totalLiabilities > 0) {
    insights.push({
      id: 'debt',
      title: 'Loans are paid on their own schedule',
      body: `${inr(input.totalLiabilities)} is still owed. A credit card is paid every month. A term loan keeps its EMI until the balance is gone. A gold or jewel loan accrues interest and is repaid on its end date.`,
    })
  }
  if (input.totalAssets <= 0) {
    insights.push({
      id: 'assets',
      title: 'No assets yet',
      body: 'Add holdings or account balances. Allocation and the retirement corpus both start from those balances.',
    })
  }
  if (input.monthlyInvest <= 0 && input.monthlyInflow > 0 && input.monthlyLiving > 0) {
    insights.push({
      id: 'surplus',
      title: 'Nothing left to invest this month',
      body: 'Income is covered by living costs and loan EMIs. The mix has no new monthly amount until that changes.',
    })
  }
  return insights
}

function ageFromDob(dob: string): number {
  const birth = new Date(dob)
  if (Number.isNaN(birth.getTime())) return 0
  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  const month = today.getMonth() - birth.getMonth()
  if (month < 0 || (month === 0 && today.getDate() < birth.getDate())) age -= 1
  return Math.max(0, age)
}

function round(value: number): number {
  return Math.round(Number(value) || 0)
}

function inr(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`
}
