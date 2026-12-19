import { expect, test, type Page } from '@playwright/test';
import levels from '../src/remigraons/levels';

const cell = (page: Page, i: number) => page.locator('.remigraons [data-x="' + i + '"]');

async function solve(page: Page, index: number) {
  const { paths, visible } = levels[index];
  for (const [c, path] of paths.entries()) {
    for (const x of visible.includes(c) ? path.slice(0, -1) : path) await cell(page, x).click();
  }
  await expect(page.getByRole('dialog', { name: 'Tauler complet!' })).toBeVisible();
}

test('la prova i els extrems ocults es conserven quan es torna a obrir el RemiGraons', async ({ page }) => {
  await page.goto('./');
  await page.locator('.home-more summary').click();
  await page.getByRole('button', { name: 'RemiGraons', exact: true }).click();
  await expect(page.locator('.remigraons #board .fixed')).toHaveCount(7);
  await page.locator('.remigraons #trial').click();
  await cell(page, 5).click();
  await cell(page, 0).click();
  await page.getByRole('button', { name: 'Inici', exact: true }).click();
  await page.goto('./remigraons/');
  await expect(cell(page, 0)).toHaveText('2');
  await page.getByRole('button', { name: 'Descarta' }).click();
  await expect(cell(page, 0)).toHaveText('');
  await page.locator('.remigraons #choose').click();
  await page.getByRole('button', { name: 'Repte 60, arribades visibles 0' }).click();
  await expect(page.locator('.remigraons #board .fixed')).toHaveCount(7);
  await expect(page.locator('.remigraons #board .slot')).toHaveCount(49);
  await page.getByRole('button', { name: 'Pista', exact: true }).click();
  await expect(page.locator('.remigraons .hint')).toHaveCount(1);
});

test('dos dies amb victòria dibuixen la corba personal sense sumar cap repte oficial', async ({ page }) => {
  test.slow();
  await page.clock.setFixedTime(new Date('2026-12-19T12:00:00Z'));
  await page.goto('./remigraons/');
  await solve(page, 0);
  await page.reload();
  await page.clock.setFixedTime(new Date('2026-12-20T12:00:00Z'));
  await page.locator('.remigraons #check').click();
  await solve(page, 1);
  await page.getByRole('dialog').getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-stairs')).toContainText('2 de 60');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  const game = page.locator('.journey-games details').filter({ hasText: 'RemiGraons' });
  await game.locator('summary').click();
  await expect(game.locator('dd')).toHaveText(['2', '2', '2']);
  await expect(game.locator('.journey-trend circle')).toHaveCount(2);
  await expect(game.locator('.journey-trend')).toContainText('Repte 2 ·');
  await game.getByRole('slider').press('ArrowLeft');
  await expect(game.locator('.journey-trend')).toContainText('Repte 1 ·');
  await expect(page.locator('.journey-figures b')).toHaveText(['0','0','0','0']);
});
