import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../services/api', () => ({
  fetchBillingMe: vi.fn(),
  fetchBillingEntitlements: vi.fn(),
}))

import { fetchBillingEntitlements, fetchBillingMe } from '../../services/api'
import {
  getBillingState,
  hasFeatureAccess,
  refreshBilling,
  resetBillingStore,
} from '../../core/billing/billingStore'

describe('billingStore entitlement authority', () => {
  beforeEach(() => {
    resetBillingStore()
    vi.mocked(fetchBillingMe).mockReset()
    vi.mocked(fetchBillingEntitlements).mockReset()
  })

  it('derives premium from entitlements, not client-side plan manipulation', async () => {
    vi.mocked(fetchBillingMe).mockResolvedValue({
      plan_tier: 'wealth',
      premium: true,
      payments_enabled: true,
    })
    vi.mocked(fetchBillingEntitlements).mockResolvedValue({
      plan_tier: 'free',
      premium: false,
      is_premium: false,
      features: { monte_carlo_fire: false, arthur_ai: true },
    })

    await refreshBilling()
    const billing = getBillingState()

    expect(billing.premium).toBe(false)
    expect(billing.plan).toBe('free')
    expect(hasFeatureAccess('monte_carlo_fire')).toBe(false)
  })

  it('uses explicit feature flags from entitlements when present', async () => {
    vi.mocked(fetchBillingMe).mockResolvedValue({ plan_tier: 'wealth', premium: true })
    vi.mocked(fetchBillingEntitlements).mockResolvedValue({
      plan_tier: 'wealth',
      premium: true,
      features: { monte_carlo_fire: true, budget_auto_allocate: false },
    })

    await refreshBilling()

    expect(getBillingState().premium).toBe(true)
    expect(hasFeatureAccess('monte_carlo_fire')).toBe(true)
    expect(hasFeatureAccess('budget_auto_allocate')).toBe(false)
  })
})
