import { test, expect } from '@playwright/test'
import { signInWithPassword, signOutFromTopBar } from '../helpers/auth'

const apiBase = (process.env.E2E_API_URL || 'http://127.0.0.1:8000/api/v1').replace(/\/$/, '')

const authConfigured =
  Boolean(process.env.E2E_CLERK_TEST_EMAIL) && Boolean(process.env.E2E_CLERK_TEST_PASSWORD)

test.describe('Authenticated system critical path', () => {
  test.skip(!authConfigured, 'Set E2E_CLERK_TEST_EMAIL and E2E_CLERK_TEST_PASSWORD')
  test.skip(!process.env.E2E_BASE_URL, 'Set E2E_BASE_URL (SPA origin)')
  test.skip(!process.env.E2E_API_URL, 'Set E2E_API_URL (backend API base, e.g. http://127.0.0.1:8000/api/v1)')

  test('sign-in, ledger mutation, import, notifications, billing-safe page, sign-out', async ({ page }) => {
    const email = process.env.E2E_CLERK_TEST_EMAIL!
    const password = process.env.E2E_CLERK_TEST_PASSWORD!

    await signInWithPassword(page, email, password)

    expect(await page.evaluate(() => localStorage.getItem('pocketfi_user_id')), 'user id after sign-in').toBeTruthy()

    const api = page.request
    const accountsRes = await api.get(`${apiBase}/accounts`)
    expect(accountsRes.ok(), 'accounts API reachable').toBeTruthy()
    const accountsBody = await accountsRes.json()
    let accountId = Array.isArray(accountsBody) ? accountsBody[0]?.id : accountsBody?.items?.[0]?.id
    if (!accountId) {
      const accRes = await api.post(`${apiBase}/accounts`, {
        data: { name: 'E2E Cash', type: 'cash', balance: 0 },
      })
      expect(accRes.ok(), `create account failed: ${await accRes.text()}`).toBeTruthy()
      accountId = (await accRes.json()).id
    }

    const uniqueNote = `e2e-${Date.now()}`
    const createRes = await api.post(`${apiBase}/ledger/transactions`, {
      data: {
        type: 'expense',
        amount: 1,
        description: uniqueNote,
        transaction_date: new Date().toISOString().slice(0, 10),
        account_id: accountId,
        category: 'Other',
      },
    })
    expect(createRes.ok(), `ledger create failed: ${await createRes.text()}`).toBeTruthy()

    const ledgerResponse = page.waitForResponse(
      (r) => r.url().includes('/ledger/transactions') && r.status() === 200,
    )
    await page.goto('/app/ledger')
    await ledgerResponse
    await expect(page.getByText(uniqueNote, { exact: false })).toBeVisible({ timeout: 30_000 })

    await page.goto('/app/import')
    await expect(page.getByTestId('import-page')).toBeVisible()

    await page.getByRole('button', { name: 'Notifications' }).click()
    await expect(page.getByText('Notifications').first()).toBeVisible()

    await page.goto('/app/billing/failure')
    await expect(page.getByText(/Payment was not completed/i)).toBeVisible()

    await signOutFromTopBar(page)
  })
})
