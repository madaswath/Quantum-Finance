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
    freeLabel: '8 accounts',
    wealthLabel: 'Unlimited accounts',
    cta: 'Upgrade to Wealth',
  },
  goals: {
    title: "You've reached your goal limit",
    subtitle: 'Plan all your financial goals',
    benefit: 'Create unlimited goals with progress tracking and AI-powered planning.',
    freeLabel: '2 goals',
    wealthLabel: 'Unlimited goals',
    cta: 'Upgrade to Wealth',
  },
  csv_import: {
    title: "You've reached your CSV import limit",
    subtitle: 'Import your transactions faster',
    benefit: 'Unlimited CSV imports with smarter categorization and reconciliation.',
    freeLabel: '1 import / month',
    wealthLabel: 'Unlimited imports',
    cta: 'Upgrade to Wealth',
  },
  exports: {
    title: "You've reached your export limit",
    subtitle: 'Take your financial data with you',
    benefit: 'Export your full PocketFi data anytime with unlimited JSON downloads.',
    freeLabel: '1 export / month',
    wealthLabel: 'Unlimited exports',
    cta: 'Upgrade to Wealth',
  },
  arthur_ai: {
    title: "You've reached your Arthur limit",
    subtitle: 'Unlock Arthur AI',
    benefit:
      'Get personalized financial analysis, portfolio insights, goal planning, FIRE analysis, and monthly reviews.',
    freeLabel: '5 chats / month',
    wealthLabel: '100+ AI credits / month',
    cta: 'Unlock Arthur',
    priceHint: '₹75/month when billed annually',
  },
  portfolio: {
    title: "You've reached your portfolio limit",
    subtitle: 'Advanced portfolio intelligence',
    benefit: 'Unlimited assets and liabilities with allocation and risk insights.',
    freeLabel: 'Limited portfolio items',
    wealthLabel: 'Unlimited portfolio',
    cta: 'Upgrade to Wealth',
  },
  monte_carlo_fire: {
    title: 'Monte Carlo FIRE is a Wealth feature',
    subtitle: 'Model your path to financial independence',
    benefit: 'Run probabilistic FIRE scenarios with multiple outcomes and retirement projections.',
    freeLabel: 'Basic FIRE calculator only',
    wealthLabel: 'Monte Carlo FIRE',
    cta: 'Upgrade to Wealth',
  },
  investment_allocations: {
    title: 'Investment allocations are a Wealth feature',
    subtitle: 'See committed vs suggested category breakdown',
    benefit:
      'Compare your existing SIPs and budget allocations against a suggested equity, MF, debt, and gold mix.',
    freeLabel: 'Basic FIRE calculator only',
    wealthLabel: 'Full allocation planner',
    cta: 'Upgrade to Wealth',
  },
  goal_required_sip: {
    title: 'Required monthly SIP is a Wealth feature',
    subtitle: 'Know exactly how much to invest each month',
    benefit: 'See the inflation-adjusted monthly SIP needed to reach each goal on time.',
    freeLabel: 'Basic goal tracking',
    wealthLabel: 'SIP planning',
    cta: 'Upgrade to Wealth',
  },
  monthly_review: {
    title: 'Monthly review is a Wealth feature',
    subtitle: 'Your AI-powered monthly financial review',
    benefit: 'Get a structured monthly review of spending, savings, and progress toward goals.',
    freeLabel: 'Basic dashboard',
    wealthLabel: 'Monthly AI review',
    cta: 'Upgrade to Wealth',
  },
  proactive_insights: {
    title: 'Proactive insights are a Wealth feature',
    subtitle: 'Stay ahead of your finances',
    benefit: 'Receive AI-driven insights about cash flow, goals, and portfolio changes.',
    freeLabel: 'Basic insights',
    wealthLabel: 'Proactive AI insights',
    cta: 'Upgrade to Wealth',
  },
  advanced_portfolio: {
    title: 'Advanced portfolio analytics',
    subtitle: 'See allocation, risk, and long-term insights',
    benefit: 'Unlock allocation analysis, target vs actual rebalancing, and portfolio recommendations.',
    freeLabel: 'Basic portfolio',
    wealthLabel: 'Advanced analytics',
    cta: 'Upgrade to Wealth',
  },
  advanced_health_score: {
    title: 'Full PocketFi Score breakdown',
    subtitle: 'See every dimension of your financial health',
    benefit: 'Unlock the complete 5-dimension score breakdown and personalized improvement actions.',
    freeLabel: 'Basic score only',
    wealthLabel: 'Full breakdown',
    cta: 'Upgrade to Wealth',
  },
  net_worth_history: {
    title: 'Net worth history',
    subtitle: 'Track wealth growth over time',
    benefit: 'See historical net worth trends and trajectory charts with PocketFi Wealth.',
    freeLabel: 'Current snapshot only',
    wealthLabel: 'Full history',
    cta: 'Upgrade to Wealth',
  },
  budgets: {
    title: 'Unlimited budget limits',
    subtitle: 'Plan every category in detail',
    benefit: 'Create unlimited main categories and subcategory caps with PocketFi Wealth.',
    freeLabel: '7 categories · 3 sub-caps each',
    wealthLabel: 'Unlimited budgets',
    cta: 'Upgrade to Wealth',
  },
  budget_auto_allocate: {
    title: 'Auto-Allocate is a Wealth feature',
    subtitle: 'Apply the 50/30/20 rule instantly',
    benefit: 'Automatically split your monthly take-home across needs, wants, and savings categories.',
    freeLabel: 'Manual budget limits only',
    wealthLabel: '50/30/20 Auto-Allocate',
    cta: 'Upgrade to Wealth',
  },
  subscription: {
    title: 'Upgrade to PocketFi Wealth',
    subtitle: 'Your financial life, intelligently managed',
    benefit: 'Unlimited accounts, goals, imports, exports, and Arthur AI intelligence.',
    freeLabel: 'Free plan',
    wealthLabel: 'PocketFi Wealth',
    cta: 'Upgrade to Wealth',
    priceHint: '₹899/year · ₹75/month equivalent',
  },
}

export const getFeatureMeta = (feature: string): FeatureMeta =>
  FEATURE_META[feature] || FEATURE_META.subscription

export const WEALTH_BENEFITS = [
  'Unlimited accounts & goals',
  'Unlimited CSV imports & exports',
  '100 Arthur AI credits / month',
  'Advanced health score & insights',
  'Monte Carlo FIRE simulations',
  'Investment category allocation planner',
  'Monthly financial review',
]

export const PRO_BENEFITS = [
  'Everything in Premium',
  '500 Arthur AI credits / month',
  'AI scenario planning & what-if reviews',
  'Priority structured Arthur responses',
  'Learning center + daily trivia XP',
]

export const PRICING_OPTIONS = [
  { id: 'wealth_monthly', label: 'Premium Monthly', price: '₹99', cycle: '/mo', tier: 'premium' as const },
  { id: 'wealth_quarterly', label: 'Premium Quarterly', price: '₹299', cycle: '/qtr', tier: 'premium' as const },
  { id: 'wealth_semiannual', label: 'Premium Half-year', price: '₹499', cycle: '/6 mo', tier: 'premium' as const },
  { id: 'wealth_annual', label: 'Premium Yearly', price: '₹899', cycle: '/yr', badge: 'Best Value', tier: 'premium' as const },
  { id: 'pro_monthly', label: 'Pro Monthly', price: '₹199', cycle: '/mo', tier: 'pro' as const },
  { id: 'pro_quarterly', label: 'Pro Quarterly', price: '₹499', cycle: '/qtr', tier: 'pro' as const },
  { id: 'pro_semiannual', label: 'Pro Half-year', price: '₹899', cycle: '/6 mo', tier: 'pro' as const },
  { id: 'pro_annual', label: 'Pro Yearly', price: '₹1,199', cycle: '/yr', badge: '20% off', tier: 'pro' as const },
] as const
