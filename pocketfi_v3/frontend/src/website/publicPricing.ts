/** Public pricing matrix — must match Razorpay / billing catalog. */

export const PLAN_SUMMARY = {
  free: {
    name: 'Free',
    price: '₹0',
    monthlyFrom: '₹0',
    tagline: 'Start managing your finances',
  },
  premium: {
    name: 'Premium',
    price: '₹99',
    monthlyFrom: '₹99/mo',
    quarterly: '₹299/qtr',
    semiannual: '₹499/6 mo',
    annual: '₹899/yr',
    tagline: 'Advanced planning & intelligence',
  },
  pro: {
    name: 'Pro',
    price: '₹199',
    monthlyFrom: '₹199/mo',
    quarterly: '₹499/qtr',
    semiannual: '₹899/6 mo',
    annual: '₹1,199/yr',
    annualList: '₹1,499/yr',
    tagline: 'Maximum Arthur AI & scenarios',
  },
} as const

type PlanKey = 'free' | 'premium' | 'pro'

export type PlanFeatureRow = {
  label: string
  free: boolean | string
  premium: boolean | string
  pro: boolean | string
}

export const PLAN_FEATURE_MATRIX: PlanFeatureRow[] = [
  { label: 'Transaction ledger & categories', free: true, premium: true, pro: true },
  { label: 'Accounts & net worth snapshot', free: true, premium: true, pro: true },
  { label: '503020 budgeting', free: true, premium: true, pro: true },
  { label: 'Basic goals tracking', free: '2 goals', premium: 'Unlimited', pro: 'Unlimited' },
  { label: 'CSV import', free: '1/mo', premium: 'Unlimited', pro: 'Unlimited' },
  { label: 'Data export', free: '1/mo', premium: 'Unlimited', pro: 'Unlimited' },
  { label: 'FIRE calculator', free: true, premium: true, pro: true },
  { label: 'Monte Carlo FIRE', free: false, premium: true, pro: true },
  { label: 'Investment allocation planner', free: false, premium: true, pro: true },
  { label: 'Advanced health score breakdown', free: false, premium: true, pro: true },
  { label: 'Monthly financial review', free: false, premium: true, pro: true },
  { label: 'Arthur AI credits', free: '5/mo', premium: '100/mo', pro: '500/mo' },
  { label: 'AI scenario planning', free: false, premium: false, pro: true },
  { label: 'Learning center & daily quests', free: true, premium: true, pro: true },
]

export function cellLabel(value: boolean | string): string {
  if (value === true) return '✓ Included'
  if (value === false) return '— Not included'
  return `✓ ${value}`
}

export function planColumnClass(plan: PlanKey): string {
  if (plan === 'premium') return 'border-emerald-500/30 bg-emerald-500/5'
  if (plan === 'pro') return 'border-violet-500/30 bg-violet-500/5'
  return 'border-white/10'
}
