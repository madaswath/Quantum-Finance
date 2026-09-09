import { useEffect, useState } from 'react'
import {
  getBillingState,
  hasFeatureAccess,
  isPremiumUser,
  isQuotaExhausted,
  subscribeBilling,
  getPlanLabel,
} from './billingStore'

export const usePremiumAccess = () => {
  const [billing, setBilling] = useState(getBillingState())

  useEffect(() => subscribeBilling(() => setBilling(getBillingState())), [])

  return {
    billing,
    isPremium: billing.premium,
    isPro: billing.plan === 'pro' || Boolean((billing.entitlements as Record<string, unknown> | null)?.is_pro),
    planLabel: getPlanLabel(),
    canAccess: (feature: string) => billing.premium || hasFeatureAccess(feature),
    isQuotaExhausted,
  }
}

export const useIsPremium = (): boolean => {
  const [premium, setPremium] = useState(isPremiumUser())
  useEffect(() => subscribeBilling(() => setPremium(isPremiumUser())), [])
  return premium
}
