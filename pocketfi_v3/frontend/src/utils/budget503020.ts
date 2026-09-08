/**
 * 50/30/20 budgeting: Needs 50%, Wants 30%, Invest 20% (monthly surplus).
 * Investment Category Allocations on Goals split the 20% invest surplus.
 */

export type BudgetBucket = 'need' | 'want' | 'invest'

export type CategoryCapRule =
  | { bucket: BudgetBucket; weight: number }
  | { bucket: 'fixed'; amount: number }

/** Main expense category → 50/30/20 bucket + share within that bucket (or fixed ₹). */
export const CATEGORY_CAP_RULES: Record<string, CategoryCapRule> = {
  'Food & Dining': { bucket: 'need', weight: 0.30 },
  'Groceries & Essentials': { bucket: 'need', weight: 0.25 },
  'Household & Utilities': { bucket: 'need', weight: 0.45 },
  'Housing & Utilities': { bucket: 'need', weight: 0.45 },
  'Travel & Transport': { bucket: 'need', weight: 0.15 },
  'Health & Medical': { bucket: 'need', weight: 0.10 },
  'Education & Learning': { bucket: 'need', weight: 0.08 },
  'Entertainment & Social': { bucket: 'want', weight: 0.35 },
  'Social Life & Entertainment': { bucket: 'want', weight: 0.35 },
  'Shopping & Personal': { bucket: 'want', weight: 0.35 },
  'Shopping & Clothes': { bucket: 'want', weight: 0.35 },
  'Bills & Subscriptions': { bucket: 'want', weight: 0.30 },
  'Miscellaneous': { bucket: 'fixed', amount: 15_000 },
  /** Tracks outbound SIP / savings — capped by full 20% invest surplus */
  'Investments & Savings': { bucket: 'invest', weight: 1.0 },
}

/** How to split the 20% monthly invest surplus on Goals (Investment Category Allocations). */
export const INVESTMENT_ALLOCATION_PLAN = [
  {
    id: 'equity',
    type: 'Equity & Direct Stocks',
    sharePct: 40,
    color: 'text-cyan-300',
    bg: 'bg-cyan-500/20',
    border: 'border-cyan-500/30',
    keywords: ['stock', 'equity', 'etf', 'direct'],
  },
  {
    id: 'mf',
    type: 'Mutual Funds & Index SIPs',
    sharePct: 30,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/20',
    border: 'border-emerald-500/30',
    keywords: ['mutual', 'mf', 'sip', 'index', 'fund'],
  },
  {
    id: 'debt',
    type: 'Fixed Income / FD / RD / PPF',
    sharePct: 20,
    color: 'text-purple-400',
    bg: 'bg-purple-500/20',
    border: 'border-purple-500/30',
    keywords: ['fd', 'rd', 'ppf', 'nps', 'epf', 'fixed', 'deposit', 'debt'],
  },
  {
    id: 'gold',
    type: 'Gold & Sovereign Gold Bonds',
    sharePct: 10,
    color: 'text-amber-300',
    bg: 'bg-amber-500/20',
    border: 'border-amber-500/30',
    keywords: ['gold', 'sgb', 'sovereign'],
  },
] as const

const POOL_SHARE: Record<BudgetBucket, number> = {
  need: 0.5,
  want: 0.3,
  invest: 0.2,
}

const BUCKET_LABELS: Record<BudgetBucket, string> = {
  need: 'Need (50%)',
  want: 'Want (30%)',
  invest: 'Invest (20% surplus)',
}

const BUCKET_BADGE: Record<BudgetBucket, string> = {
  need: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  want: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  invest: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
}

export function getCategoryBucket(categoryName: string): BudgetBucket {
  const rule = CATEGORY_CAP_RULES[categoryName]
  if (rule && rule.bucket !== 'fixed') return rule.bucket
  const lower = categoryName.toLowerCase()
  if (lower.includes('invest') || lower.includes('saving') || lower.includes('sip')) return 'invest'
  if (
    lower.includes('food')
    || lower.includes('grocer')
    || lower.includes('house')
    || lower.includes('utilit')
    || lower.includes('travel')
    || lower.includes('transport')
    || lower.includes('health')
    || lower.includes('medical')
    || lower.includes('education')
  ) {
    return 'need'
  }
  return 'want'
}

export function getCategoryCapRule(categoryName: string): CategoryCapRule | null {
  if (CATEGORY_CAP_RULES[categoryName]) return CATEGORY_CAP_RULES[categoryName]
  return null
}

export function getRecommendedCategoryCap(categoryName: string, monthlyInflow: number): number {
  const rule = getCategoryCapRule(categoryName)
  if (!rule) {
    const bucket = getCategoryBucket(categoryName)
    if (bucket === 'invest') return Math.round(monthlyInflow * POOL_SHARE.invest)
    return 0
  }
  if (rule.bucket === 'fixed') return Math.round(rule.amount)
  const pool = monthlyInflow * POOL_SHARE[rule.bucket]
  return Math.round(pool * rule.weight)
}

export function getMonthlyInvestSurplus(monthlyInflow: number): number {
  return Math.round(monthlyInflow * POOL_SHARE.invest)
}

export function get503020Summary(monthlyInflow: number) {
  const needPool = Math.round(monthlyInflow * POOL_SHARE.need)
  const wantPool = Math.round(monthlyInflow * POOL_SHARE.want)
  const investSurplus = getMonthlyInvestSurplus(monthlyInflow)
  return {
    monthlyInflow,
    needPool,
    wantPool,
    investSurplus,
    needLabel: BUCKET_LABELS.need,
    wantLabel: BUCKET_LABELS.want,
    investLabel: BUCKET_LABELS.invest,
  }
}

export function getCategoryGroupBadge(categoryName: string) {
  const bucket = getCategoryBucket(categoryName)
  return { label: BUCKET_LABELS[bucket], cls: BUCKET_BADGE[bucket], bucket }
}

export function buildDefaultCategoryCaps(monthlyInflow: number): Record<string, number> {
  const caps: Record<string, number> = {}
  for (const [category, rule] of Object.entries(CATEGORY_CAP_RULES)) {
    if (rule.bucket === 'fixed') {
      caps[category] = Math.round(rule.amount)
    } else {
      caps[category] = Math.round(monthlyInflow * POOL_SHARE[rule.bucket] * rule.weight)
    }
  }
  return caps
}

export type InvestmentAllocationRow = {
  id: string
  type: string
  sharePct: number
  suggestedAmount: number
  doneAmount: number
  color: string
  bg: string
  border: string
}

function matchInvestKeyword(text: string, keywords: readonly string[]) {
  const lower = text.toLowerCase()
  return keywords.some((k) => lower.includes(k))
}

/** Build Investment Category Allocation rows from 20% monthly surplus. */
export function buildInvestmentAllocations(
  monthlyInflow: number,
  committed: { budgets: Array<{ category?: string; allocated_amount?: number | string }>; recurring: Array<{ title?: string; amount?: number | string }>; goals: Array<{ monthly_sip?: number | string }> },
): InvestmentAllocationRow[] {
  const investSurplus = getMonthlyInvestSurplus(monthlyInflow)

  const investBudgetRows = committed.budgets.filter((b) => {
    const cat = String(b.category || '').toLowerCase()
    return cat.includes('invest') || cat.includes('saving') || cat.includes('sip')
  })
  const totalInvestBudget = investBudgetRows.reduce((s, b) => s + parseFloat(String(b.allocated_amount || 0)), 0)

  const recurringInvest = committed.recurring
    .filter((r) => matchInvestKeyword(String(r.title || ''), ['sip', 'mf', 'fund', 'stock', 'invest', 'ppf', 'fd', 'gold']))
    .reduce((s, r) => s + parseFloat(String(r.amount || 0)), 0)

  const goalSips = committed.goals.reduce((s, g) => s + parseFloat(String(g.monthly_sip || 0)), 0)
  const totalCommitted = Math.max(totalInvestBudget, recurringInvest + goalSips)

  return INVESTMENT_ALLOCATION_PLAN.map((plan) => {
    let doneAmount = 0
    for (const b of investBudgetRows) {
      const cat = String(b.category || '')
      if (matchInvestKeyword(cat, plan.keywords)) {
        doneAmount += parseFloat(String(b.allocated_amount || 0))
      }
    }
    for (const r of committed.recurring) {
      if (matchInvestKeyword(String(r.title || ''), plan.keywords)) {
        doneAmount += parseFloat(String(r.amount || 0))
      }
    }
    if (doneAmount === 0 && totalCommitted > 0) {
      doneAmount = Math.round(totalCommitted * (plan.sharePct / 100))
    }

    return {
      id: plan.id,
      type: plan.type,
      sharePct: plan.sharePct,
      suggestedAmount: Math.round(investSurplus * (plan.sharePct / 100)),
      doneAmount,
      color: plan.color,
      bg: plan.bg,
      border: plan.border,
    }
  })
}

export function sumAllocatedByBucket(
  budgets: Array<{ category?: string; allocated_amount?: number | string }>,
  bucket: BudgetBucket,
  monthlyInflow: number,
) {
  return budgets
    .filter((b) => !String(b.category || '').includes(' - '))
    .filter((b) => getCategoryBucket(String(b.category || '')) === bucket)
    .reduce((sum, b) => sum + parseFloat(String(b.allocated_amount || 0)), 0)
}
