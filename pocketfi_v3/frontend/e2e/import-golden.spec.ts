import path from 'path'
import { fileURLToPath } from 'url'
import { expect, test } from '@playwright/test'
import { dismissDailyCheckinIfPresent } from './helpers'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const goldenCsv = path.join(__dirname, 'fixtures/golden-import.csv')

async function openImportWizard(page: import('@playwright/test').Page) {
  await page.goto('/app/ledger')
  await expect(page.getByTestId('ledger-table')).toBeVisible({ timeout: 90_000 })
  await dismissDailyCheckinIfPresent(page)
  await page.evaluate(() => {
    sessionStorage.setItem('pocketfi_pending_quick_action', 'import-csv')
    window.dispatchEvent(new CustomEvent('pocketfi-quick-action', { detail: 'import-csv' }))
  })
  await expect(page.getByTestId('import-wizard')).toBeVisible()
}

async function uploadAndReachReview(page: import('@playwright/test').Page, filePath: string) {
  await page.getByTestId('import-file-input').setInputFiles(filePath)
  await expect(page.getByText('PocketFi recognized your statement')).toBeVisible({ timeout: 60_000 })
  await page.getByTestId('import-next').click()
  await expect(page.getByText('Match statement accounts')).toBeVisible()
  await page.getByTestId('import-next').click()
  await expect(page.getByRole('tab', { name: 'Needs Review' })).toBeVisible()
}

test.describe('Import wizard golden path', () => {
  test('CSV upload through commit, ledger verify, and idempotent replay', async ({ page }) => {
    await openImportWizard(page)
    await uploadAndReachReview(page, goldenCsv)

    const wizard = page.getByTestId('import-wizard')
    await expect(wizard.getByRole('tab', { name: 'Expenses' })).toBeVisible()
    await expect(wizard.getByRole('tab', { name: 'Income' })).toBeVisible()
    await expect(wizard.getByRole('tab', { name: 'Transfers' })).toBeVisible()

    await page.getByRole('tab', { name: 'Duplicates' }).click()
    await expect(wizard.getByRole('tab', { name: 'Duplicates' })).toHaveAttribute('aria-selected', 'true')
    const duplicatesStat = wizard.locator('div').filter({ has: wizard.getByText('Duplicates', { exact: true }) })
    await expect(duplicatesStat.getByText('1', { exact: true })).toBeVisible()
    await expect(
      wizard.locator('tbody tr').filter({ has: wizard.getByRole('cell', { name: 'Duplicate', exact: true }) }),
    ).toHaveCount(1)

    await expect(page.getByRole('checkbox', { name: /Skip duplicate/i })).toBeChecked()
    await page.getByTestId('import-commit').click()
    await expect(page.getByTestId('import-complete')).toBeVisible({ timeout: 90_000 })
    await expect(page.getByTestId('import-complete')).toContainText(/Imported:/)

    await page.getByTestId('import-view-ledger').click()
    await expect(page.getByTestId('import-wizard')).toBeHidden()

    const ledger = page.getByTestId('ledger-table')
    await expect(ledger.getByText(/swiggy/i)).toBeVisible({ timeout: 30_000 })
    await expect(ledger.getByText(/SALARY|ACME/i)).toBeVisible()

    const swiggyCountBefore = await ledger.getByText(/swiggy/i).count()

    await openImportWizard(page)
    await uploadAndReachReview(page, goldenCsv)
    await page.getByTestId('import-commit').click()
    await expect(page.getByTestId('import-complete')).toBeVisible({ timeout: 90_000 })
    const completeText = await page.getByTestId('import-complete').innerText()
    expect(completeText).toMatch(/Imported:\s*0|Duplicates skipped/i)

    await page.getByTestId('import-view-ledger').click()
    const swiggyCountAfter = await page.getByTestId('ledger-table').getByText(/swiggy/i).count()
    expect(swiggyCountAfter).toBe(swiggyCountBefore)
  })

  test('XLSX upload reaches detection step', async ({ page }) => {
    const xlsxPath = path.join(__dirname, 'fixtures/golden-import.xlsx')
    await openImportWizard(page)
    await page.getByTestId('import-file-input').setInputFiles(xlsxPath)
    await expect(page.getByText('PocketFi recognized your statement')).toBeVisible({ timeout: 60_000 })
  })
})
