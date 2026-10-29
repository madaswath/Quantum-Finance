import { expect, test } from "@playwright/test";

test("public pages render", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "See where your money goes" })).toBeVisible();
  await page.goto("/pricing");
  await expect(page.getByRole("heading", { name: "Pro" })).toBeVisible();
  const privacy = await page.goto("/privacy");
  expect(privacy?.url()).toContain("/legal/privacy");
});
