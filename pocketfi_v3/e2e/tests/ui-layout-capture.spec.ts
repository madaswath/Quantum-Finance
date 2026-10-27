import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { test, expect, type Page } from '@playwright/test'

const webOrigin = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000'
const apiOrigin = (process.env.E2E_API_URL || 'http://127.0.0.1:8000/api/v1').replace(/\/api\/v1$/, '')
const outDir = path.resolve(__dirname, '../../docs/launch/ui-layout')
const backendPython = path.resolve(__dirname, '../../backend/.venv/bin/python')

const publicRoutes = [
  '/',
  '/pricing',
  '/features',
  '/security',
  '/about',
  '/contact',
  '/faq',
  '/terms',
  '/privacy',
  '/refund-policy',
  '/cancellation-policy',
  '/tools',
  '/tools/fire-calculator',
  '/tools/sip-calculator',
  '/tools/step-up-sip-calculator',
  '/tools/financial-health-check',
  '/tools/goal-calculator',
  '/tools/emi-calculator',
  '/tools/net-worth-calculator',
  '/tools/emergency-fund-calculator',
  '/tools/asset-allocation-calculator',
  '/tools/retirement-calculator',
  '/learn',
]

const appRoutes = [
  '/app/overview',
  '/app/ledger',
  '/app/assets',
  '/app/budget',
  '/app/goals',
  '/app/fire',
  '/app/import',
  '/app/calculators',
  '/app/arthur',
  '/app/learning',
  '/app/feedback',
  '/app/settings',
  '/app/billing/success',
  '/app/billing/failure',
  '/app/billing/pending',
  '/app/admin',
]

const settingsTabs = ['Profile & Inflow', 'Privacy & Consent', 'PocketFi Pro', 'Theme & Appearance', 'Recurring Entries', 'Categories', 'Exempt Rules']

type Capture = {
  route: string
  viewport: 'desktop' | 'mobile'
  title: string
  headings: string[]
  buttons: string[]
  excerpt: string
  screenshot: string
}

const captures: Capture[] = []
const session = {
  email: `layout.${Date.now()}@pocketfi.test`,
  password: randomBytes(18).toString('base64url'),
  userId: '',
}

function slug(route: string) {
  return route.replace(/^\//, '').replace(/\//g, '-') || 'home'
}

async function dismissCheckIn(page: Page) {
  const continueButton = page.getByRole('button', { name: 'Continue to PocketFi' })
  try {
    await continueButton.waitFor({ state: 'visible', timeout: 1500 })
    await continueButton.click()
  } catch {
    // Not every screen shows the daily check-in.
  }
}

async function capture(page: Page, route: string, viewport: 'desktop' | 'mobile') {
  await page.goto(route, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(400)
  await dismissCheckIn(page)
  const fileName = `${viewport}-${slug(route)}.png`
  const screenshot = path.join(outDir, fileName)
  await page.screenshot({ path: screenshot, fullPage: true })
  const headings = (await page.getByRole('heading').allTextContents()).map((item) => item.trim()).filter(Boolean).slice(0, 12)
  const buttons = (await page.getByRole('button').allTextContents()).map((item) => item.trim()).filter(Boolean).slice(0, 16)
  const excerpt = (await page.locator('body').innerText()).replace(/\s+\n/g, '\n').trim().slice(0, 900)
  captures.push({
    route,
    viewport,
    title: await page.title(),
    headings,
    buttons,
    excerpt,
    screenshot: fileName,
  })
}

function seedUser() {
  const script = `
import os, sys
sys.path.insert(0, ".")
from app.core.database import SessionLocal
from app.core.password import hash_password
from app.models.user import Profile
from app.services.privacy_service import default_preferences, dump_preferences
db = SessionLocal()
profile = Profile(
    user_id=os.environ["LAYOUT_USER_ID"],
    email=os.environ["LAYOUT_EMAIL"],
    name="Layout Review",
    type="personal",
    status="active",
    onboarding_completed=True,
    is_admin=False,
    plan_tier="free",
    token_version=1,
    password_hash=hash_password(os.environ["LAYOUT_PASSWORD"]),
    privacy_preferences=dump_preferences(default_preferences(accepted=True)),
)
db.add(profile)
db.commit()
db.close()
`
  execFileSync(backendPython, ['-c', script], {
    cwd: path.resolve(__dirname, '../../backend'),
    env: {
      ...process.env,
      LAYOUT_EMAIL: session.email,
      LAYOUT_PASSWORD: session.password,
      LAYOUT_USER_ID: `layout_${Date.now()}`,
    },
    stdio: 'pipe',
  })
}

function eraseUser() {
  const script = `
import os, sys
sys.path.insert(0, ".")
from app.core.database import SessionLocal
from app.models.user import Profile
from app.services.erasure_service import erase_user_data
db = SessionLocal()
profile = db.query(Profile).filter(Profile.email == os.environ["LAYOUT_EMAIL"]).one_or_none()
if profile is not None:
    erase_user_data(db, profile.user_id, profile.email)
    db.commit()
db.close()
`
  execFileSync(backendPython, ['-c', script], {
    cwd: path.resolve(__dirname, '../../backend'),
    env: { ...process.env, LAYOUT_EMAIL: session.email },
    stdio: 'pipe',
  })
}

test.describe('UI layout and content capture', () => {
  test.skip(!fs.existsSync(backendPython), 'Layout capture needs the backend virtualenv')

  test.beforeAll(() => {
    if (!fs.existsSync(backendPython)) return
    fs.mkdirSync(outDir, { recursive: true })
    seedUser()
  })

  test.afterAll(() => {
    if (!fs.existsSync(backendPython)) return
    fs.writeFileSync(path.join(outDir, 'inventory.json'), JSON.stringify({ generated_at: new Date().toISOString(), captures }, null, 2))
    eraseUser()
  })

  test('capture every public and signed-in screen', async ({ page }) => {
    test.setTimeout(600_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    for (const route of publicRoutes) {
      await capture(page, route, 'desktop')
    }
    await capture(page, '/app/login', 'desktop')
    await capture(page, '/app/signup', 'desktop')

    await page.setViewportSize({ width: 390, height: 844 })
    for (const route of ['/', '/pricing', '/features', '/app/login', '/app/signup']) {
      await capture(page, route, 'mobile')
    }

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/app/login')
    await page.getByPlaceholder('aswath@pocketfi.in').fill(session.email)
    await page.getByPlaceholder('••••••••••••').first().fill(session.password)
    await page.getByRole('button', { name: /^Sign In$/i }).click()
    await expect(page).toHaveURL(/\/app\/overview/, { timeout: 30_000 })
    await dismissCheckIn(page)

    for (const route of appRoutes) {
      await page.waitForTimeout(800)
      await capture(page, route, 'desktop')
      if (route === '/app/settings') {
        for (const tab of settingsTabs) {
          const tabButton = page.getByRole('button', { name: tab }).first()
          if (await tabButton.isVisible().catch(() => false)) {
            await tabButton.click()
            const fileName = `desktop-settings-${slug(tab)}.png`
            await page.screenshot({ path: path.join(outDir, fileName), fullPage: true })
            captures.push({
              route: `/app/settings#${tab}`,
              viewport: 'desktop',
              title: await page.title(),
              headings: (await page.getByRole('heading').allTextContents()).map((item) => item.trim()).filter(Boolean).slice(0, 8),
              buttons: (await page.getByRole('button').allTextContents()).map((item) => item.trim()).filter(Boolean).slice(0, 12),
              excerpt: (await page.locator('body').innerText()).replace(/\s+\n/g, '\n').trim().slice(0, 900),
              screenshot: fileName,
            })
          }
        }
      }
    }

    await page.setViewportSize({ width: 390, height: 844 })
    for (const route of ['/app/overview', '/app/ledger', '/app/budget', '/app/goals', '/app/settings']) {
      await capture(page, route, 'mobile')
    }
  })
})
