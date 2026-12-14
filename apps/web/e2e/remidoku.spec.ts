import { expect, test, type Page } from '@playwright/test';

const board = (page: Page) => page.getByRole('grid', { name: 'Tauler del Remidoku' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const cell = (page: Page, i: number) => page.locator('[data-cela="' + i + '"]');

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
});

test('l’inici obre només la partida del dia i les pistes la resolen sense repetir-la', async ({ page }) => {
  await page.goto('./');
  await button(page, 'Remidoku').click();
  await expect(board(page)).toBeVisible();
  await expect(page.locator('.rd-resum')).toContainText('Partida del dia');
  await expect(page.locator('.rd-missatge')).toContainText('Algunes ja són al seu lloc');
  await expect(page.locator('.rd-etiqueta')).toContainText('Mínim 7');
  for (let i = 0; i < 7; i++) {
    for (const action of ['Pista', 'Mostra', 'Fes-ho']) await button(page, action).click();
  }
  const final = page.getByRole('dialog', { name: 'Trencaclosques resolt' });
  await expect(final.locator('dd')).toHaveText(['7', '7', '7']);
  await expect(page.locator('.rd-resum')).toContainText('Ratxa 1');
  await expect(button(page, 'Veure els 50 primers')).toBeVisible();
  await page.goto('./remidoku/');
  await expect(final).toBeVisible();
  await expect(board(page)).toHaveCount(0);
  await page.clock.setFixedTime(new Date('2026-12-14T23:00:01Z'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(board(page)).toBeVisible();
  await expect(page.locator('.rd-resum')).toContainText('Dimarts 15/12');
  await expect(page.locator('.rd-resum')).toContainText('Ratxa 1');
});

test('un intercanvi només val entre veïnes i es conserva en tornar', async ({ page }) => {
  await page.goto('./remidoku/');
  const a = cell(page, 1), b = cell(page, 2);
  await expect(a).toBeVisible();
  const first = await a.innerText(), second = await b.innerText();
  await a.click();
  await expect(b).toHaveClass(/veina/);
  await cell(page, 7).click();
  await expect(page.locator('.rd-missatge')).toContainText('sense diagonals');
  await expect(page.locator('.rd-etiqueta')).toContainText('0 moviments');
  await b.click();
  await expect(b).toHaveText(first);
  await expect(a).toHaveText(second);
  await page.reload();
  await expect(b).toHaveText(first);
  await button(page, 'Reinicia').click();
  await expect(b).toHaveText(second);
  await expect(page.locator('.rd-etiqueta')).toContainText('1 moviment');
});

test('les notes i el faristol només van als buits, i desfer manté el recompte', async ({ page }) => {
  await page.goto('./remidoku/');
  const rack = page.getByRole('listbox', { name: 'Faristol' }).getByRole('option');
  await expect(rack).toHaveCount(4);
  const empty = cell(page, 3);
  await button(page, 'Notes').click();
  await empty.click();
  await rack.first().click();
  await expect(empty.locator('.rd-nota')).toHaveCount(1);
  await button(page, 'Notes').click();
  await rack.first().click();
  await cell(page, 1).click();
  await expect(rack).toHaveCount(4);
  await empty.click();
  await expect(rack).toHaveCount(3);
  await button(page, 'Desfés').click();
  await expect(rack).toHaveCount(4);
  await expect(empty.locator('.rd-nota')).toHaveCount(1);
  await expect(page.locator('.rd-etiqueta')).toContainText('1 moviment');
});

test('una fitxa inicial es desplaça un sol pas a un buit', async ({ page }) => {
  await page.goto('./remidoku/');
  const a = cell(page, 2), b = cell(page, 3);
  await a.click();
  await b.click();
  await expect(a).toHaveAttribute('aria-label', /buida$/);
  await expect(b).toHaveClass(/mobil/);
  await expect(page.getByRole('listbox', { name: 'Faristol' }).getByRole('option')).toHaveCount(4);
});
