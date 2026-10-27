import { test, expect } from '@playwright/test'

test.describe('Public site smoke', () => {
  test.skip(!process.env.E2E_BASE_URL, 'Set E2E_BASE_URL to run browser E2E (e.g. http://localhost:3000)')

  test('home page loads', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('body')).toBeVisible()
    const title = await page.title()
    expect(title.length).toBeGreaterThan(0)
  })

  test('pricing or features reachable', async ({ page }) => {
    await page.goto('/pricing')
    await expect(page.locator('body')).toBeVisible()
  })
})
