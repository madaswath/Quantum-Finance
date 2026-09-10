import { test, expect } from '@playwright/test'

test.describe('UX invariant: premium gates require backend entitlements', () => {
  test('goals route shows upgrade/paywall for unauthenticated or free users', async ({ page }) => {
    await page.goto('/app/goals')
    await page.waitForLoadState('domcontentloaded')

    const paywall = page.getByText(/upgrade|premium|wealth plan|unlock/i).first()
    const login = page.getByText(/sign in|log in|otp|email/i).first()

    await expect(paywall.or(login)).toBeVisible({ timeout: 15_000 })
  })
})
