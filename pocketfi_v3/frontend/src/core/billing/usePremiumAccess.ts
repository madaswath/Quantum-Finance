import { useEffect, useState } from 'react'
import {
  getBillingState,
  hasFeatureAccess,
  isPremiumUser,
  isQuotaExhausted,
  subscribeBilling,
} from './billingStore'

export const usePremiumAccess = () => {
  const [billing, setBilling] = useState(getBillingState())

  useEffect(() => subscribeBilling(() => setBilling(getBillingState())), [])

  return {
    billing,
    isPremium: billing.premium,
    canAccess: (feature: string) => billing.premium || hasFeatureAccess(feature),
    isQuotaExhausted,
  }
}

export const useIsPremium = (): boolean => {
  const [premium, setPremium] = useState(isPremiumUser())
  useEffect(() => subscribeBilling(() => setPremium(isPremiumUser())), [])
  return premium
}
