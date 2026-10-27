export type PaywallErrorCode =
  | 'PLAN_LIMIT_REACHED'
  | 'FEATURE_REQUIRES_PLAN'
  | 'AI_CREDITS_EXHAUSTED'

export type PaywallFeature =
  | 'accounts'
  | 'goals'
  | 'csv_import'
  | 'exports'
  | 'arthur_ai'
  | 'portfolio'
  | 'budgets'
  | 'budget_auto_allocate'
  | 'monte_carlo_fire'
  | 'monthly_review'
  | 'proactive_insights'
  | 'advanced_health_score'
  | 'advanced_portfolio'
  | 'net_worth_history'
  | 'subscription'

export type PaywallErrorPayload = {
  code: PaywallErrorCode
  message: string
  feature: PaywallFeature | string
  limit?: number | null
  usage?: number | null
  plan: string
  required_plan: string
}

export type PaywallState = {
  open: boolean
  error?: PaywallErrorPayload
}

export type BillingState = {
  loading: boolean
  plan: string
  status: string
  premium: boolean
  premiumUntil: string | null
  entitlements: Record<string, unknown> | null
  paymentsEnabled: boolean
}

export type PendingBillingAction = {
  feature: string
  label: string
}

export const PENDING_BILLING_ACTION_KEY = 'pocketfi_pending_billing_action'

export function parsePaywallError(detail: unknown): PaywallErrorPayload | null {
  if (!detail || typeof detail !== 'object') return null
  const root = detail as Record<string, unknown>
  const payload = (root.error && typeof root.error === 'object' ? root.error : root) as Record<string, unknown>
  if (typeof payload.code !== 'string' || typeof payload.message !== 'string') return null
  return {
    code: payload.code as PaywallErrorCode,
    message: String(payload.message),
    feature: String(payload.feature || 'subscription'),
    limit: payload.limit == null ? null : Number(payload.limit),
    usage: payload.usage == null ? null : Number(payload.usage),
    plan: String(payload.plan || 'free'),
    required_plan: String(payload.required_plan || 'wealth'),
  }
}
