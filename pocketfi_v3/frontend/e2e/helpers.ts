import type { Page } from '@playwright/test'

/** Daily check-in overlays the app after first authenticated /auth/me load in CI. */
export async function dismissDailyCheckinIfPresent(page: Page): Promise<void> {
  const continueBtn = page.getByRole('button', { name: 'Continue to PocketFi' })
  try {
    await continueBtn.waitFor({ state: 'visible', timeout: 8_000 })
    await continueBtn.click()
    await continueBtn.waitFor({ state: 'hidden', timeout: 8_000 })
  } catch {
    /* no daily panel */
  }
}
