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

export const refreshBilling = async (): Promise<BillingState> => {
  state = { ...state, loading: true }
  notify()
  try {
    const [me, entitlements] = await Promise.all([fetchBillingMe(), fetchBillingEntitlements()])
    state = {
      loading: false,
      plan: me.plan_tier || me.plan || 'free',
      status: me.subscription?.status || me.status || 'none',
      premium: Boolean(me.premium ?? ['wealth', 'pro'].includes(me.plan_tier || '')),
      premiumUntil: me.premium_until || me.subscription?.current_period_end || null,
      entitlements,
      paymentsEnabled: Boolean(me.payments_enabled),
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
  if (billing.plan === 'pro') return 'Pro'
  if (billing.premium) return 'Premium'
  return 'Free'
}

export const hasFeatureAccess = (feature: string): boolean => {
  const billing = getBillingState()
  if (billing.premium) return true
  const features = billing.entitlements?.features as Record<string, boolean> | undefined
  if (features && feature in features) {
    return Boolean(features[feature])
  }
  return false
}

export const isQuotaExhausted = (feature: 'csv_import' | 'exports' | 'arthur_ai'): boolean => {
  const billing = getBillingState()
  if (billing.premium) return false
  const meters = billing.entitlements?.meters as Record<string, { used?: number; limit?: number | null; unlimited?: boolean }> | undefined
  const meter = meters?.[feature]
  if (!meter || meter.unlimited || meter.limit == null) return false
  return (meter.used ?? 0) >= meter.limit
}
