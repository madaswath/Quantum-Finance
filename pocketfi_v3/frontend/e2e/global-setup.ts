import { execSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { chromium } from '@playwright/test'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const authDir = path.join(__dirname, '.auth')
const authFile = path.join(authDir, 'user.json')

export default async function globalSetup() {
  fs.mkdirSync(authDir, { recursive: true })
  const backendDir = path.join(__dirname, '../../backend')
  const raw = execSync('python3 scripts/e2e_seed_user.py', {
    cwd: backendDir,
    env: {
      ...process.env,
      DATABASE_URL: process.env.DATABASE_URL || 'postgresql://postgres:postgres@127.0.0.1:5432/pocketfi_test',
      REDIS_ENABLED: 'false',
      ENVIRONMENT: 'test',
    },
  }).toString()
  const creds = JSON.parse(raw.trim()) as {
    token: string
    user_id: string
    email: string
    profile: Record<string, unknown>
  }

  const browser = await chromium.launch()
  const context = await browser.newContext()
  await context.addInitScript((c) => {
    localStorage.setItem('pocketfi_token', c.token)
    localStorage.setItem('pocketfi_user_id', c.user_id)
    localStorage.setItem('pocketfi_user_email', c.email)
    sessionStorage.setItem('pocketfi_profile_cache', JSON.stringify(c.profile))
  }, creds)
  const page = await context.newPage()
  await page.goto('about:blank')
  await context.storageState({ path: authFile })
  await browser.close()
}
