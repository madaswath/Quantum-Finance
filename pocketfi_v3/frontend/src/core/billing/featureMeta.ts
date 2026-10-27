import type { PaywallFeature } from './paywall.types'

export type FeatureMeta = {
  title: string
  subtitle: string
  benefit: string
  freeLabel: string
  wealthLabel: string
  cta: string
  priceHint?: string
}

export const FEATURE_META: Record<string, FeatureMeta> = {
  accounts: {
    title: "You've reached your account limit",
    subtitle: 'Track all your accounts in one place',
    benefit: 'Connect unlimited bank accounts, cards, and wallets for a complete view of your finances.',
    freeLabel: '10 accounts',
    wealthLabel: 'Unlimited accounts',
    cta: 'Upgrade to Pro',
  },
  goals: {
    title: "You've reached your goal limit",
    subtitle: 'Plan all your financial goals',
    benefit: 'Create unlimited goals with progress tracking and AI-powered planning.',
    freeLabel: '2 goals · earn up to 2 more',
    wealthLabel: 'Unlimited goals',
    cta: 'Upgrade to Pro',
  },
  csv_import: {
    title: "You've reached your CSV import limit",
    subtitle: 'Import your transactions faster',
    benefit: 'Unlimited CSV imports with smarter categorization and reconciliation.',
    freeLabel: '5 file uploads / month',
    wealthLabel: 'Unlimited imports',
    cta: 'Upgrade to Pro',
  },
  exports: {
    title: "You've reached your export limit",
    subtitle: 'Take your financial data with you',
    benefit: 'Export your full PocketFi data anytime with unlimited JSON downloads.',
    freeLabel: '1 export / month',
    wealthLabel: 'Unlimited exports',
    cta: 'Upgrade to Pro',
  },
  arthur_ai: {
    title: "You've reached your Arthur limit",
    subtitle: 'Unlock Arthur AI',
    benefit:
      'Get personalized financial analysis, portfolio insights, goal planning, FIRE analysis, and monthly reviews.',
    freeLabel: '10 chats / month',
    wealthLabel: '500 Arthur messages / month',
    cta: 'Unlock Arthur',
    priceHint: '₹42/month when billed annually',
  },
  portfolio: {
    title: "You've reached your portfolio limit",
    subtitle: 'Advanced portfolio intelligence',
    benefit: 'Unlimited assets and liabilities with allocation and risk insights.',
    freeLabel: 'Limited portfolio items',
    wealthLabel: 'Unlimited portfolio',
    cta: 'Upgrade to Pro',
  },
  monte_carlo_fire: {
    title: 'Monte Carlo FIRE is a Pro feature',
    subtitle: 'Model your path to financial independence',
    benefit: 'Run probabilistic FIRE scenarios with multiple outcomes and retirement projections.',
    freeLabel: 'Basic FIRE calculator only',
    wealthLabel: 'Monte Carlo FIRE',
    cta: 'Upgrade to Pro',
  },
  investment_allocations: {
    title: 'Investment allocations are a Pro feature',
    subtitle: 'See committed vs suggested category breakdown',
    benefit:
      'Compare your existing SIPs and budget allocations against a suggested equity, MF, debt, and gold mix.',
    freeLabel: 'Basic FIRE calculator only',
    wealthLabel: 'Full allocation planner',
    cta: 'Upgrade to Pro',
  },
  goal_required_sip: {
    title: 'Required monthly SIP is a Pro feature',
    subtitle: 'Know exactly how much to invest each month',
    benefit: 'See the inflation-adjusted monthly SIP needed to reach each goal on time.',
    freeLabel: 'Basic goal tracking',
    wealthLabel: 'SIP planning',
    cta: 'Upgrade to Pro',
  },
  monthly_review: {
    title: 'Monthly review is a Pro feature',
    subtitle: 'Your AI-powered monthly financial review',
    benefit: 'Get a structured monthly review of spending, savings, and progress toward goals.',
    freeLabel: 'Basic dashboard',
    wealthLabel: 'Monthly AI review',
    cta: 'Upgrade to Pro',
  },
  proactive_insights: {
    title: 'Proactive insights are a Pro feature',
    subtitle: 'Stay ahead of your finances',
    benefit: 'Receive AI-driven insights about cash flow, goals, and portfolio changes.',
    freeLabel: 'Basic insights',
    wealthLabel: 'Proactive AI insights',
    cta: 'Upgrade to Pro',
  },
  advanced_portfolio: {
    title: 'Advanced portfolio analytics',
    subtitle: 'See allocation, risk, and long-term insights',
    benefit: 'Unlock allocation analysis, target vs actual rebalancing, and portfolio recommendations.',
    freeLabel: 'Basic portfolio',
    wealthLabel: 'Advanced analytics',
    cta: 'Upgrade to Pro',
  },
  advanced_health_score: {
    title: 'Full PocketFi Score breakdown',
    subtitle: 'See every dimension of your financial health',
    benefit: 'Unlock the complete 5-dimension score breakdown and personalized improvement actions.',
    freeLabel: 'Basic score only',
    wealthLabel: 'Full breakdown',
    cta: 'Upgrade to Pro',
  },
  net_worth_history: {
    title: 'Net worth history',
    subtitle: 'Track wealth growth over time',
    benefit: 'See historical net worth trends and trajectory charts with PocketFi Pro.',
    freeLabel: 'Current snapshot only',
    wealthLabel: 'Full history',
    cta: 'Upgrade to Pro',
  },
  budgets: {
    title: 'Unlimited budget limits',
    subtitle: 'Plan every category in detail',
    benefit: 'Create unlimited main categories and subcategory caps with PocketFi Pro.',
    freeLabel: '7 categories · 3 sub-caps each',
    wealthLabel: 'Unlimited budgets',
    cta: 'Upgrade to Pro',
  },
  budget_auto_allocate: {
    title: 'Auto-Allocate is a Pro feature',
    subtitle: 'Apply the 50/30/20 rule instantly',
    benefit: 'Automatically split your monthly take-home across needs, wants, and savings categories.',
    freeLabel: 'Manual budget limits only',
    wealthLabel: '50/30/20 Auto-Allocate',
    cta: 'Upgrade to Pro',
  },
  subscription: {
    title: 'Upgrade to PocketFi Pro',
    subtitle: 'Your financial life, intelligently managed',
    benefit: 'Unlimited accounts, goals, imports, exports, and Arthur AI intelligence.',
    freeLabel: 'Free plan',
    wealthLabel: 'PocketFi Pro',
    cta: 'Upgrade to Pro',
    priceHint: '₹499/year · ₹42/month equivalent',
  },
}

export const getFeatureMeta = (feature: string): FeatureMeta =>
  FEATURE_META[feature] || FEATURE_META.subscription

export const PRO_BENEFITS = [
  'Unlimited accounts, goals, and budgets',
  'Unlimited statement uploads and exports',
  'Monte Carlo FIRE and allocation planner',
  'Monthly amount each goal still needs',
  '500 Arthur messages a month',
  'Full health score and monthly review',
]

/** @deprecated Use PRO_BENEFITS — Premium and Pro are unified as Pro in the product UI. */
export const WEALTH_BENEFITS = PRO_BENEFITS

export const PRICING_OPTIONS = [
  { id: 'pro_monthly', label: 'Pro Monthly', price: '₹69', cycle: '/mo', tier: 'pro' as const },
  { id: 'pro_quarterly', label: 'Pro Quarterly', price: '₹149', cycle: '/qtr', tier: 'pro' as const },
  { id: 'pro_semiannual', label: 'Pro Half-yearly', price: '₹299', cycle: '/6 mo', tier: 'pro' as const },
  { id: 'pro_annual', label: 'Pro Yearly', price: '₹499', cycle: '/yr', badge: 'Recommended', tier: 'pro' as const },
] as const
