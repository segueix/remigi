import type { Page } from '@playwright/test';

/** Obre el selector i tria un nivell. */
export async function openLevel(page: Page, number: number) {
  await page.locator('.mj-level').click();
  await page.locator('.mj-list').getByRole('button', { name: new RegExp('^Nivell ' + number + '(,|$)') }).click();
}

/** Torna al repte del dia des del selector. */
export async function openToday(page: Page) {
  await page.locator('.mj-level').click();
  await page.locator('.mj-today').click();
}
