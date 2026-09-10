/** Billing domain — entitlements cache, paywall, checkout. Backend is authoritative. */
export { refreshBilling, getBillingState, hasFeatureAccess } from '../../core/billing/billingStore'
export { usePremiumAccess } from '../../core/billing/usePremiumAccess'
export { PremiumGate } from '../../components/billing/PremiumGate'
