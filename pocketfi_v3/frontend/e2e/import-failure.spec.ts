import path from 'path'
import { fileURLToPath } from 'url'
import { expect, test } from '@playwright/test'
import { dismissDailyCheckinIfPresent } from './helpers'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

test('unsupported upload shows error and does not change ledger', async ({ page }) => {
  await page.goto('/app/ledger')
  await expect(page.getByTestId('ledger-table')).toBeVisible({ timeout: 90_000 })
  await dismissDailyCheckinIfPresent(page)
  const ledgerBefore = await page.getByTestId('ledger-table').innerText()

  await page.evaluate(() => {
    sessionStorage.setItem('pocketfi_pending_quick_action', 'import-csv')
    window.dispatchEvent(new CustomEvent('pocketfi-quick-action', { detail: 'import-csv' }))
  })
  await expect(page.getByTestId('import-wizard')).toBeVisible()

  const badFile = path.join(__dirname, 'fixtures/unsupported-report.pdf')
  await page.getByTestId('import-file-input').setInputFiles(badFile)
  await expect(page.getByTestId('import-upload-error')).toBeVisible({ timeout: 30_000 })

  await page.getByLabel('Close import wizard').click()
  await expect(page.getByTestId('import-wizard')).toBeHidden()
  const ledgerAfter = await page.getByTestId('ledger-table').innerText()
  expect(ledgerAfter).toBe(ledgerBefore)
})
