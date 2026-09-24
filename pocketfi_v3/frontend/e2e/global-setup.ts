import { execSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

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
      SECRET_KEY: process.env.SECRET_KEY || 'ci-e2e-import-secret-key-change-me',
    },
  }).toString()
  const creds = JSON.parse(raw.trim()) as {
    token: string
    user_id: string
    email: string
    profile: Record<string, unknown>
  }

  const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:4173'
  const profileJson = JSON.stringify(creds.profile)

  // Playwright globalSetup runs before webServer; persist auth for the preview origin explicitly.
  fs.writeFileSync(
    authFile,
    JSON.stringify(
      {
        cookies: [],
        origins: [
          {
            origin: baseURL,
            localStorage: [
              { name: 'pocketfi_token', value: creds.token },
              { name: 'pocketfi_user_id', value: creds.user_id },
              { name: 'pocketfi_user_email', value: creds.email },
            ],
            sessionStorage: [{ name: 'pocketfi_profile_cache', value: profileJson }],
          },
        ],
      },
      null,
      2,
    ),
  )
}
