import React, { useEffect, useState } from 'react'
import { closePaywall, getPaywallState, subscribePaywall } from '../../core/billing/paywallStore'
import { PaywallModal } from './PaywallModal'
import { UpgradeModal } from './UpgradeModal'
import { PENDING_BILLING_ACTION_KEY, type PendingBillingAction } from '../../core/billing/paywall.types'

type BillingShellProps = {
  onNavigateSettings?: () => void
}

export const BillingShell: React.FC<BillingShellProps> = () => {
  const [paywall, setPaywall] = useState(getPaywallState())
  const [upgradeOpen, setUpgradeOpen] = useState(false)
  const [defaultPlanId, setDefaultPlanId] = useState('wealth_annual')

  useEffect(() => subscribePaywall(() => setPaywall(getPaywallState())), [])

  useEffect(() => {
    const handler = (event: Event) => {
      const planId = (event as CustomEvent<{ planId?: string }>).detail?.planId
      if (planId) setDefaultPlanId(planId)
      setUpgradeOpen(true)
    }
    window.addEventListener('pocketfi-open-upgrade', handler)
    return () => window.removeEventListener('pocketfi-open-upgrade', handler)
  }, [])

  const rememberAction = () => {
    if (!paywall.error) return
    const pending: PendingBillingAction = {
      feature: paywall.error.feature,
      label: paywall.error.message,
    }
    sessionStorage.setItem(PENDING_BILLING_ACTION_KEY, JSON.stringify(pending))
  }

  const openUpgrade = (planId = 'wealth_annual') => {
    rememberAction()
    closePaywall()
    setDefaultPlanId(planId)
    setUpgradeOpen(true)
  }

  return (
    <>
      <PaywallModal
        open={paywall.open}
        error={paywall.error}
        onClose={closePaywall}
        onUpgrade={() => openUpgrade(paywall.error?.feature === 'arthur_ai' ? 'wealth_annual' : 'wealth_annual')}
        onViewPlans={() => openUpgrade()}
      />
      <UpgradeModal
        open={upgradeOpen}
        defaultPlanId={defaultPlanId}
        onClose={() => setUpgradeOpen(false)}
        onPaymentStarted={() => setUpgradeOpen(false)}
      />
    </>
  )
}

export const openUpgradeModal = (planId = 'wealth_annual'): void => {
  window.dispatchEvent(new CustomEvent('pocketfi-open-upgrade', { detail: { planId } }))
}
