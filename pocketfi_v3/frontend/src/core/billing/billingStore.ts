import { fetchBillingMe, fetchBillingEntitlements } from '../../services/api'
import type { BillingState } from './paywall.types'

type Listener = () => void

const defaultState: BillingState = {
  loading: false,
  plan: 'free',
  status: 'none',
  premium: false,
  premiumUntil: null,
  entitlements: null,
  paymentsEnabled: false,
}

let state: BillingState = { ...defaultState }
const listeners = new Set<Listener>()

const notify = () => listeners.forEach((listener) => listener())

export const getBillingState = (): BillingState => state

export const subscribeBilling = (listener: Listener): (() => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Authoritative premium comes from GET /billing/entitlements — never from payment UI alone. */
function resolvePremiumFromEntitlements(
  entitlements: Record<string, unknown> | null,
  me: Record<string, unknown>,
): boolean {
  if (entitlements) {
    if (typeof entitlements.is_premium === 'boolean') return entitlements.is_premium
    if (typeof entitlements.premium === 'boolean') return entitlements.premium
    const tier = String(entitlements.plan_tier || entitlements.plan || '')
    if (tier === 'wealth' || tier === 'pro') return true
  }
  const meTier = String(me.plan_tier || me.plan || 'free')
  return Boolean(me.premium) && (meTier === 'wealth' || meTier === 'pro')
}

export const refreshBilling = async (): Promise<BillingState> => {
  state = { ...state, loading: true }
  notify()
  try {
    const [me, entitlements] = await Promise.all([fetchBillingMe(), fetchBillingEntitlements()])
    const ent = entitlements as Record<string, unknown> | null
    const meRecord = me as Record<string, unknown>
    const planTier = String(ent?.plan_tier || meRecord.plan_tier || meRecord.plan || 'free')
    state = {
      loading: false,
      plan: planTier,
      status: String(meRecord.subscription && typeof meRecord.subscription === 'object'
        ? (meRecord.subscription as Record<string, unknown>).status
        : meRecord.status || 'none'),
      premium: resolvePremiumFromEntitlements(ent, meRecord),
      premiumUntil: String(
        ent?.premium_until ||
          meRecord.premium_until ||
          (meRecord.subscription && typeof meRecord.subscription === 'object'
            ? (meRecord.subscription as Record<string, unknown>).current_period_end
            : null) ||
          '',
      ) || null,
      entitlements: ent,
      paymentsEnabled: Boolean(meRecord.payments_enabled),
    }
  } catch {
    state = { ...state, loading: false }
  }
  notify()
  return state
}

export const resetBillingStore = (): void => {
  state = { ...defaultState }
  notify()
}

export const isPremiumUser = (): boolean => getBillingState().premium

export const isProUser = (): boolean => {
  const billing = getBillingState()
  return billing.plan === 'pro' || Boolean((billing.entitlements as any)?.is_pro)
}

export const getPlanLabel = (): string => {
  const billing = getBillingState()
  const label = (billing.entitlements as any)?.plan_label
  if (label) return label
  if (billing.premium || billing.plan === 'pro' || billing.plan === 'wealth') return 'Pro'
  return 'Free'
}

export const hasFeatureAccess = (feature: string): boolean => {
  const billing = getBillingState()
  const features = billing.entitlements?.features as Record<string, boolean> | undefined
  if (features && feature in features) {
    return Boolean(features[feature])
  }
  return billing.premium
}

export const isQuotaExhausted = (feature: 'csv_import' | 'exports' | 'arthur_ai'): boolean => {
  const billing = getBillingState()
  if (billing.premium) return false
  const meters = billing.entitlements?.meters as Record<string, { used?: number; limit?: number | null; unlimited?: boolean }> | undefined
  const meter = meters?.[feature]
  if (!meter || meter.unlimited || meter.limit == null) return false
  return (meter.used ?? 0) >= meter.limit
}
