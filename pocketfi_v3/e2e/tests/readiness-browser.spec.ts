import fs from 'node:fs'
import path from 'node:path'
import { test, expect, type Page } from '@playwright/test'

const email = process.env.E2E_USER_EMAIL
const password = process.env.E2E_USER_PASSWORD
const apiBase = (process.env.E2E_API_URL || 'http://127.0.0.1:8000/api/v1').replace(/\/$/, '')
const shotDir = path.resolve(__dirname, '../../docs/launch/uat-results/screenshots')
const reportPath = path.resolve(__dirname, '../../docs/launch/uat-results/playwright-readiness.json')

type Row = { id: string; title: string; result: 'pass' | 'fail'; evidence: string; screenshot?: string }
const rows: Row[] = []

async function dismissCheckIn(page: Page) {
  const continueButton = page.getByRole('button', { name: 'Continue to PocketFi' })
  try {
    await continueButton.waitFor({ state: 'visible', timeout: 3000 })
    await continueButton.click()
  } catch {
    // The daily check-in is not on every screen.
  }
}
async function shot(page: Page, name: string) {
  fs.mkdirSync(shotDir, { recursive: true })
  const file = path.join(shotDir, `${name}.png`)
  await page.screenshot({ path: file, fullPage: false })
  return file
}

async function check(page: Page, id: string, title: string, shotName: string, body: () => Promise<string>) {
  try {
    const evidence = await body()
    const screenshot = await shot(page, shotName)
    rows.push({ id, title, result: 'pass', evidence, screenshot })
  } catch (error) {
    let screenshot: string | undefined
    try {
      screenshot = await shot(page, `${shotName}-failed`)
    } catch {
      screenshot = undefined
    }
    rows.push({
      id,
      title,
      result: 'fail',
      evidence: error instanceof Error ? error.message.split('\n')[0] : String(error),
      screenshot,
    })
  }
}

test.afterAll(() => {
  fs.mkdirSync(path.dirname(reportPath), { recursive: true })
  fs.writeFileSync(reportPath, JSON.stringify({ generated_at: new Date().toISOString(), rows }, null, 2))
})

test.describe('Public pages', () => {
  test('marketing, legal, and calculator routes render', async ({ page }) => {
    const pages: Array<[string, string, string, string, RegExp]> = [
      ['WEB-001', 'Marketing home', 'web-001-home', '/', /Your money, clearly understood/i],
      ['WEB-017', 'Pricing', 'web-017-pricing', '/pricing', /Free|Pro/i],
      ['WEB-020', 'Privacy policy', 'web-020-privacy', '/privacy', /privacy/i],
      ['WEB-008', 'Terms', 'web-008-terms', '/terms', /terms/i],
      ['WEB-010', 'Security', 'web-010-security', '/security', /security/i],
      ['WEB-008B', 'Refund policy', 'web-008-refund', '/refund-policy', /refund/i],
      ['WEB-008C', 'Cancellation policy', 'web-008-cancel', '/cancellation-policy', /cancel/i],
      ['BRW-001', 'Features', 'brw-features', '/features', /Track|Budget|Plan/i],
      ['BRW-002', 'About', 'brw-about', '/about', /PocketFi/i],
      ['BRW-003', 'FAQ', 'brw-faq', '/faq', /What is PocketFi|free/i],
      ['WEB-030', 'Contact form', 'web-030-contact', '/contact', /Send a message/i],
      ['BRW-004', 'Calculator hub', 'brw-tools', '/tools', /calculator/i],
      ['BRW-005', 'FIRE calculator', 'brw-fire', '/tools/fire-calculator', /FIRE|fire/i],
      ['BRW-006', 'SIP calculator', 'brw-sip', '/tools/sip-calculator', /SIP|sip/i],
      ['BRW-007', 'EMI calculator', 'brw-emi', '/tools/emi-calculator', /EMI|emi/i],
    ]
    for (const [id, title, shotName, route, pattern] of pages) {
      await check(page, id, title, shotName, async () => {
        const response = await page.goto(route)
        expect(response?.ok() || response?.status() === 304).toBeTruthy()
        await expect(page.locator('body')).toContainText(pattern)
        return `${route} rendered and matched ${pattern}`
      })
    }

    await check(page, 'WEB-002', 'Primary CTA opens signup', 'web-002-signup', async () => {
      await page.goto('/')
      await page.getByRole('link', { name: 'Start Using PocketFi' }).first().click()
      await expect(page).toHaveURL(/\/app\/signup/)
      await expect(page.getByRole('heading', { name: /Create Your Account/i })).toBeVisible()
      return 'Start Using PocketFi opened /app/signup'
    })

    await check(page, 'PRV-001', 'Signup requires both agreements', 'prv-001-signup', async () => {
      await page.goto('/app/signup')
      await page.getByPlaceholder('e.g. Aswath').fill('Browser Check')
      await page.getByPlaceholder('aswath@pocketfi.in').fill('nobody-consent@example.com')
      const passwords = page.getByPlaceholder('••••••••••••')
      await passwords.nth(0).fill('form-only-secret')
      await passwords.nth(1).fill('form-only-secret')
      await page.getByRole('button', { name: /Send OTP/i }).click()
      await expect(page).toHaveURL(/\/app\/signup/)
      await expect(page.getByRole('heading', { name: /Create Your Account/i })).toBeVisible()
      return 'Unchecked agreements kept the browser on the signup form'
    })

    await check(page, 'WEB-030B', 'Empty contact form does not submit', 'web-030-empty', async () => {
      await page.goto('/contact')
      await page.getByRole('button', { name: /Send|Submit/i }).click()
      await expect(page).toHaveURL(/\/contact/)
      await expect(page.getByText(/Thanks\. Your message has been received/i)).toHaveCount(0)
      return 'Empty contact submit stayed on /contact and showed no success message'
    })
    expect(rows.filter((row) => row.result === 'fail'), JSON.stringify(rows.filter((row) => row.result === 'fail'), null, 2)).toEqual([])
  })

  test('mobile home keeps the hero in view', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await check(page, 'BRW-008', 'Mobile home hero', 'brw-008-mobile-home', async () => {
      await page.goto('/')
      const heading = page.getByRole('heading', { name: /Your money, clearly understood/i })
      await expect(heading).toBeVisible()
      const box = await heading.boundingBox()
      expect(box && box.x >= 0 && box.x < 390).toBeTruthy()
      return 'Hero heading is visible inside a 390px viewport'
    })
    expect(rows.filter((row) => row.id === 'BRW-008' && row.result === 'fail')).toEqual([])
  })
})

test.describe('Signed-out app routes', () => {
  test('protected routes show the login form', async ({ page }) => {
    const routes = ['/app/overview', '/app/ledger', '/app/budget', '/app/goals', '/app/settings', '/app/arthur', '/app/admin']
    for (const route of routes) {
      const id = route === '/app/overview' ? 'WEB-006' : `BRW-009-${route.split('/').pop()}`
      await check(page, id, `Signed-out ${route} shows login`, `signed-out-${route.split('/').pop()}`, async () => {
        await page.goto(route)
        await expect(page).toHaveURL(/\/app\/login/, { timeout: 15_000 })
        await expect(page.getByRole('button', { name: /^Sign In$/i })).toBeVisible()
        return `${route} redirected to login`
      })
    }
    expect(rows.filter((row) => row.id.startsWith('WEB-006') || row.id.startsWith('BRW-009')).filter((row) => row.result === 'fail')).toEqual([])
  })
})

test.describe('Signed-in local user', () => {
  test.skip(!email || !password, 'Set E2E_USER_EMAIL and E2E_USER_PASSWORD')
  test('ledger, privacy settings, logout, and admin chrome', async ({ page }) => {
    test.setTimeout(90_000)
    await check(page, 'LA-001B', 'Local verified user can sign in', 'la-login', async () => {
      await page.goto('/app/login')
      await page.getByPlaceholder('aswath@pocketfi.in').fill(email || '')
      await page.getByPlaceholder('••••••••••••').first().fill(password || '')
      await page.getByRole('button', { name: /^Sign In$/i }).click()
      await expect(page).toHaveURL(/\/app\/overview/, { timeout: 30_000 })
      await dismissCheckIn(page)
      await expect(page.getByText(/Net Worth|Overview|PocketFi/i).first()).toBeVisible()
      return 'Signed in'
    })

    await check(page, 'E2E-001', 'A new expense appears on the ledger', 'e2e-ledger', async () => {
      const note = `uat-${Date.now()}`
      const origin = new URL(page.url()).origin
      const csrf = { Origin: origin, Referer: `${origin}/app/ledger` }
      const accounts = await page.request.get(`${apiBase}/accounts`, { headers: csrf })
      expect(accounts.ok()).toBeTruthy()
      const body = await accounts.json()
      let accountId = Array.isArray(body) ? body[0]?.id : body?.items?.[0]?.id
      if (!accountId) {
        const created = await page.request.post(`${apiBase}/accounts`, {
          headers: csrf,
          data: { name: 'UAT Cash', type: 'cash', balance: 0 },
        })
        expect(created.ok(), await created.text()).toBeTruthy()
        accountId = (await created.json()).id
      }
      const tx = await page.request.post(`${apiBase}/ledger/transactions`, {
        headers: csrf,
        data: {
          type: 'expense',
          amount: 1,
          description: note,
          transaction_date: new Date().toISOString().slice(0, 10),
          account_id: accountId,
          category: 'Other',
        },
      })
      expect(tx.ok(), await tx.text()).toBeTruthy()
      await page.goto('/app/ledger')
      await dismissCheckIn(page)
      try {
        await expect(page.getByText(note)).toBeVisible({ timeout: 15_000 })
      } catch {
        throw new Error(`The ₹1 expense was saved on UAT Cash, but the ledger does not show the description ${note}. The Note column shows Other.`)
      }
      return `Ledger shows ${note}`
    })

    await check(page, 'PRV-004', 'Settings shows storage choices and retention', 'prv-004-privacy', async () => {
      await page.goto('/app/settings')
      await dismissCheckIn(page)
      await page.getByRole('button', { name: /Privacy/i }).first().click()
      await expect(page.getByText('Store bank SMS text')).toBeVisible()
      await expect(page.getByText('Store full loan account numbers')).toBeVisible()
      await expect(page.getByText('Share ledger with Arthur')).toBeVisible()
      await expect(page.getByText('Retention')).toBeVisible()
      await expect(page.getByText(/30 days/i).first()).toBeVisible()
      const sms = page.getByRole('checkbox').first()
      await expect(sms).not.toBeChecked()
      return 'Privacy tab loaded retention copy and bank SMS storage is off'
    })

    await check(page, 'AD-012', 'A normal user does not get the admin console', 'ad-012-admin', async () => {
      await page.goto('/app/admin')
      await dismissCheckIn(page)
      const adminVisible = await page.getByText('Billing & P&L').count()
      if (adminVisible > 0) {
        throw new Error('A non-admin user can open /app/admin and see Billing & P&L, global prices, and Save Global Pricing.')
      }
      return 'Admin labels are not shown'
    })

    await check(page, 'LA-013', 'Logout returns the user to login', 'la-013-logout', async () => {
      await dismissCheckIn(page)
      await page.getByRole('button', { name: 'Account menu' }).click()
      await page.getByRole('button', { name: /Sign out/i }).click()
      await expect(page).toHaveURL(/\/app\/login/, { timeout: 20_000 })
      await page.goto('/app/overview')
      await expect(page).toHaveURL(/\/app\/login/)
      await expect(page.getByRole('button', { name: /^Sign In$/i })).toBeVisible()
      return 'Sign out cleared the session and overview requires login again'
    })
    const authFails = rows.filter((row) => ['LA-001B', 'E2E-001', 'PRV-004', 'AD-012', 'LA-013'].includes(row.id) && row.result === 'fail')
    expect(authFails, JSON.stringify(authFails, null, 2)).toEqual([])
  })
})
