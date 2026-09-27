import { INVESTMENT_ALLOCATION_PLAN } from './budget503020'
import { buildAssetTabRows } from './portfolioAggregation'

export type LiveAllocationRow = {
  id: string
  type: string
  targetPct: number
  actualPct: number
  actualAmount: number
  targetAmount: number
  /** Positive = underweight (add this much to hit target mix). */
  gapAmount: number
  /** Actual % minus target % (negative = overweight). */
  gapPctPoints: number
  color: string
  bg: string
  border: string
}

export type AllocationInsight = {
  id: string
  tone: 'success' | 'warning' | 'brand' | 'muted'
  title: string
  body: string
}

function matchKeywords(text: string, keywords: readonly string[]) {
  const lower = text.toLowerCase()
  return keywords.some((k) => lower.includes(k))
}

/** Map portfolio asset class → FIRE invest plan bucket id. */
export function investPlanIdForAssetClass(assetClass: string): (typeof INVESTMENT_ALLOCATION_PLAN)[number]['id'] {
  const lower = (assetClass || '').toLowerCase()
  for (const plan of INVESTMENT_ALLOCATION_PLAN) {
    if (matchKeywords(lower, plan.keywords)) return plan.id
  }
  if (lower.includes('stock') || lower.includes('share') || lower.includes('equity') || lower.includes('esop')) {
    return 'equity'
  }
  if (lower.includes('mutual') || lower.includes(' index') || lower.includes('fund')) return 'mf'
  if (lower.includes('gold') || lower.includes('sgb') || lower.includes('silver')) return 'gold'
  if (
    lower.includes('fd')
    || lower.includes('deposit')
    || lower.includes('ppf')
    || lower.includes('nps')
    || lower.includes('epf')
    || lower.includes('debt')
    || lower.includes('bond')
    || lower.includes('cash')
    || lower.includes('saving')
    || lower.includes('bank')
    || lower.includes('chit')
  ) {
    return 'debt'
  }
  if (lower.includes('property') || lower.includes('real estate') || lower.includes('crypto')) return 'equity'
  return 'mf'
}

export function buildLivePortfolioAllocations(
  accounts: any[],
  assets: any[],
  liabilities: any[],
): { rows: LiveAllocationRow[]; totalAssets: number; insights: AllocationInsight[] } {
  const { allRows } = buildAssetTabRows(accounts, assets, liabilities)
  const amountsByPlan = new Map<string, number>()
  for (const plan of INVESTMENT_ALLOCATION_PLAN) {
    amountsByPlan.set(plan.id, 0)
  }

  let totalAssets = 0
  for (const row of allRows) {
    const val = parseFloat(String(row.current_value ?? 0)) || 0
    if (val <= 0) continue
    totalAssets += val
    const planId = investPlanIdForAssetClass(String(row.asset_class || ''))
    amountsByPlan.set(planId, (amountsByPlan.get(planId) || 0) + val)
  }

  const rows: LiveAllocationRow[] = INVESTMENT_ALLOCATION_PLAN.map((plan) => {
    const actualAmount = amountsByPlan.get(plan.id) || 0
    const actualPct = totalAssets > 0 ? (actualAmount / totalAssets) * 100 : 0
    const targetPct = plan.sharePct
    const targetAmount = totalAssets > 0 ? (totalAssets * targetPct) / 100 : 0
    const gapAmount = Math.max(0, targetAmount - actualAmount)
    const gapPctPoints = actualPct - targetPct

    return {
      id: plan.id,
      type: plan.type,
      targetPct,
      actualPct,
      actualAmount,
      targetAmount,
      gapAmount,
      gapPctPoints,
      color: plan.color,
      bg: plan.bg,
      border: plan.border,
    }
  })

  const insights = buildAllocationInsights(rows, totalAssets)
  return { rows, totalAssets, insights }
}

export function buildAllocationInsights(rows: LiveAllocationRow[], totalAssets: number): AllocationInsight[] {
  if (totalAssets <= 0) {
    return [
      {
        id: 'empty',
        tone: 'muted',
        title: 'No investable assets yet',
        body: 'Add holdings or link accounts on Portfolio — live allocation updates from your real balances.',
      },
    ]
  }

  const insights: AllocationInsight[] = []

  const topUnder = [...rows].sort((a, b) => b.gapAmount - a.gapAmount)[0]
  const minGapForInsight = totalAssets * 0.02
  if (topUnder && topUnder.gapAmount >= minGapForInsight) {
    insights.push({
      id: `under-${topUnder.id}`,
      tone: 'brand',
      title: `Largest gap: ${topUnder.type.split(' ')[0]}`,
      body: `You're at ${topUnder.actualPct.toFixed(1)}% vs ${topUnder.targetPct}% target. Adding about ₹${Math.round(topUnder.gapAmount).toLocaleString('en-IN')} would align this bucket.`,
    })
  }

  for (const row of rows) {
    if (row.gapPctPoints <= -8) {
      insights.push({
        id: `over-${row.id}`,
        tone: 'warning',
        title: `Overweight: ${row.type}`,
        body: `${row.actualPct.toFixed(1)}% of portfolio vs ${row.targetPct}% target (${Math.abs(row.gapPctPoints).toFixed(1)} pts high). Consider shifting new savings elsewhere.`,
      })
    }
  }

  for (const row of rows) {
    if (row.gapPctPoints >= 8 && row.gapAmount > 0) {
      insights.push({
        id: `underweight-${row.id}`,
        tone: 'warning',
        title: `Underweight: ${row.type}`,
        body: `Only ${row.actualPct.toFixed(1)}% vs ${row.targetPct}% target. Route surplus SIPs here to close the gap.`,
      })
    }
  }

  const withinBand = rows.every((r) => Math.abs(r.gapPctPoints) <= 5)
  if (withinBand && insights.length === 0) {
    insights.push({
      id: 'balanced',
      tone: 'success',
      title: 'Mix looks balanced',
      body: 'Each category is within ~5 points of your FIRE plan targets. Keep investing your monthly surplus consistently.',
    })
  }

  return insights.slice(0, 4)
}
