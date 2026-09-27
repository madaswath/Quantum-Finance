import { test, expect } from '@playwright/test'

/**
 * Authenticated critical path — runs in CI only when secrets are configured.
 * Set: E2E_CLERK_TEST_EMAIL, E2E_CLERK_TEST_PASSWORD (Clerk test user).
 */
const authConfigured =
  Boolean(process.env.E2E_CLERK_TEST_EMAIL) && Boolean(process.env.E2E_CLERK_TEST_PASSWORD)

test.describe('Authenticated critical path', () => {
  test.skip(!authConfigured, 'Set E2E_CLERK_TEST_EMAIL and E2E_CLERK_TEST_PASSWORD')

  test('sign-in, ledger shell, sign-out', async ({ page }) => {
    await page.goto('/app/login')
    await page.getByLabel(/email/i).fill(process.env.E2E_CLERK_TEST_EMAIL!)
    await page.getByLabel(/password/i).fill(process.env.E2E_CLERK_TEST_PASSWORD!)
    await page.getByRole('button', { name: /sign in|continue/i }).click()
    await expect(page).toHaveURL(/\/app/, { timeout: 60_000 })
    await expect(page.getByRole('navigation').or(page.locator('[data-testid="mobile-nav"]'))).toBeVisible()
    await page.goto('/app/settings')
    await page.getByRole('button', { name: /sign out|log out/i }).click()
    await expect(page).toHaveURL(/login/, { timeout: 30_000 })
  })
})
