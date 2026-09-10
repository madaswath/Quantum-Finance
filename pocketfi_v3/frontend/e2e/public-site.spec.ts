import { test, expect } from '@playwright/test'

const PUBLIC_ROUTES = [
  { path: '/', title: /PocketFi/i },
  { path: '/features', title: /PocketFi|Features/i },
  { path: '/pricing', title: /PocketFi|Pricing/i },
  { path: '/security', title: /PocketFi|Security/i },
  { path: '/about', title: /PocketFi|About/i },
  { path: '/faq', title: /PocketFi|FAQ/i },
  { path: '/contact', title: /PocketFi|Contact/i },
  { path: '/terms', title: /PocketFi|Terms/i },
  { path: '/privacy', title: /PocketFi|Privacy/i },
  { path: '/refund-policy', title: /PocketFi|Refund/i },
  { path: '/cancellation-policy', title: /PocketFi|Cancellation/i },
]

test.describe('Public website routes (WEB-001–WEB-022)', () => {
  for (const route of PUBLIC_ROUTES) {
    test(`${route.path} loads without app shell`, async ({ page }) => {
      await page.goto(route.path)
      await expect(page).toHaveTitle(route.title)
      await expect(page.locator('.pf-nav-item, .pf-sidebar')).toHaveCount(0)
    })
  }

  test('home CTAs link to app auth routes (WEB-002)', async ({ page }) => {
    await page.goto('/')
    const signIn = page.getByRole('link', { name: /sign in|log in/i }).first()
    await expect(signIn).toBeVisible()
    const href = await signIn.getAttribute('href')
    expect(href).toMatch(/\/app\/(login|signup)/)
  })

  test('unknown route shows not-found content (WEB-014)', async ({ page }) => {
    await page.goto('/this-page-does-not-exist-xyz')
    await expect(page.getByText(/couldn't find that page/i)).toBeVisible()
  })
})
