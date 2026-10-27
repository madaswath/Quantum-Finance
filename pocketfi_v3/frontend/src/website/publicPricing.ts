/** Public pricing matrix. Prices match the Pro catalog in billing_service.PRICING_PLANS. Limits match entitlements.PLAN_LIMITS. */

export const PLAN_SUMMARY = {
  free: {
    name: 'Free',
    price: '₹0',
    monthlyFrom: '₹0',
    tagline: 'Start managing your finances',
  },
  pro: {
    name: 'Pro',
    price: '₹69',
    monthlyFrom: '₹69/mo',
    quarterly: '₹149/qtr',
    semiannual: '₹299/6 mo',
    annual: '₹499/yr',
    tagline: 'Unlimited planning and 500 Arthur messages a month',
  },
} as const

type PlanKey = 'free' | 'pro'

export type PlanFeatureRow = {
  label: string
  free: boolean | string
  pro: boolean | string
}

export const PLAN_FEATURE_MATRIX: PlanFeatureRow[] = [
  { label: 'Transaction ledger and categories', free: true, pro: true },
  { label: 'Accounts and net worth', free: 'Up to 10 accounts', pro: 'Unlimited' },
  { label: '50/30/20 budgeting', free: '7 categories', pro: 'Unlimited' },
  { label: 'Goals', free: '2, earn up to 2 more', pro: 'Unlimited' },
  { label: 'Statement upload', free: '5/mo', pro: 'Unlimited' },
  { label: 'Data export', free: '1/mo', pro: 'Unlimited' },
  { label: 'FIRE calculator', free: true, pro: true },
  { label: 'Monte Carlo FIRE', free: false, pro: true },
  { label: 'Investment allocation planner', free: false, pro: true },
  { label: 'Advanced health score', free: false, pro: true },
  { label: 'Monthly financial review', free: false, pro: true },
  { label: 'Arthur messages', free: '10/mo', pro: '500/mo' },
  { label: 'AI scenario planning', free: false, pro: true },
  { label: 'Learning center and daily quests', free: true, pro: true },
]

export function cellLabel(value: boolean | string): string {
  if (value === true) return '✓ Included'
  if (value === false) return '— Not included'
  return `✓ ${value}`
}

export function planColumnClass(plan: PlanKey): string {
  if (plan === 'pro') return 'border-ai-border bg-ai-muted/30'
  return 'border-border-subtle'
}
