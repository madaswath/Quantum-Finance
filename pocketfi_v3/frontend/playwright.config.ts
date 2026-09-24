import { defineConfig, devices } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  globalSetup: path.join(__dirname, 'e2e/global-setup.ts'),
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:4173',
    storageState: path.join(__dirname, 'e2e/.auth/user.json'),
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command:
        'cd ../backend && ENVIRONMENT=test REDIS_ENABLED=false DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/pocketfi_test SECRET_KEY=${SECRET_KEY:-ci-e2e-import-secret-key-change-me} python3 -m uvicorn main:app --host 127.0.0.1 --port 8000',
      url: 'http://127.0.0.1:8000/api/v1/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'npm run preview -- --host 127.0.0.1 --port 4173',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
})
