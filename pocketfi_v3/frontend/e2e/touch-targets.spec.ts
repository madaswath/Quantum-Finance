import { test, expect } from '@playwright/test'

const INTERACTIVE = 'button, a[href], input, select, textarea, [role="button"]'
const MIN_TOUCH = 44

test.describe('UX invariant: mobile touch targets', () => {
  test('public login controls meet 44px minimum', async ({ page }) => {
    await page.goto('/app/login')
    await page.waitForLoadState('networkidle')

    const elements = page.locator(INTERACTIVE)
    const count = await elements.count()
    expect(count).toBeGreaterThan(0)

    const violations: string[] = []
    for (let i = 0; i < Math.min(count, 40); i += 1) {
      const el = elements.nth(i)
      if (!(await el.isVisible())) continue
      const box = await el.boundingBox()
      if (!box) continue
      if (box.width < MIN_TOUCH || box.height < MIN_TOUCH) {
        const label = (await el.getAttribute('aria-label')) || (await el.textContent()) || `index-${i}`
        violations.push(`${label.trim()} → ${Math.round(box.width)}×${Math.round(box.height)}px`)
      }
    }

    expect(violations, violations.join('\n')).toHaveLength(0)
  })
})
