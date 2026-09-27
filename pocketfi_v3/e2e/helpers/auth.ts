import { expect, type Page } from '@playwright/test'

/** PocketFi native sign-in (email/password against live API). */
export async function signInWithPassword(page: Page, email: string, password: string) {
  await page.goto('/app/login')
  await page.getByLabel(/Username or Email Address/i).fill(email)
  await page.getByLabel(/^Password \*$/i).fill(password)
  await page.getByRole('button', { name: /^Sign In$/i }).click()
  await expect(page).toHaveURL(/\/app/, { timeout: 90_000 })
}

export async function signOutFromTopBar(page: Page) {
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('button', { name: /Sign out/i }).click()
  await expect(page).toHaveURL(/login/, { timeout: 30_000 })
}
