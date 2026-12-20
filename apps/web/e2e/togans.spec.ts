import { expect, test, type Page } from '@playwright/test';
import levels from '../src/togans/levels';

const cell = (page: Page, i: number) => page.locator('.togans [data-x="' + i + '"]');

test('el primer 6 baixa, es pot desfer i es recupera la prova sense tocar RemiGraons', async ({ page }) => {
  await page.goto('./togans/');
  const [start, five, four] = levels[0].paths[0];
  await expect(page.getByRole('heading', { name: 'Togans' })).toBeVisible();
  await expect(page.locator('.togans .fixed')).toHaveCount(6);
  await page.getByRole('button', { name: 'Prova', exact: true }).click();
  await cell(page, start).click();
  await cell(page, five).click();
  await cell(page, four).click();
  await expect(cell(page, four)).toHaveText('4');
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(cell(page, four)).toHaveText('');
  await page.reload();
  await expect(cell(page, five)).toHaveText('5');
  await page.getByRole('button', { name: 'Descarta' }).click();
  await expect(cell(page, five)).toHaveText('');
  await page.locator('.togans #choose').click();
  await page.getByRole('button', { name: 'Repte 60', exact: true }).click();
  await page.getByRole('button', { name: 'Pista', exact: true }).click();
  await expect(page.locator('.togans .hint')).toHaveAttribute('data-next', '5');
  await page.getByRole('button', { name: 'Posa-la' }).click();
  await expect(page.locator('.togans #board .slot:not(.fixed) .tile')).toHaveText('5');
  expect(await page.evaluate(() => localStorage.getItem('remigi:remigraons:v1'))).toBeNull();
});

test('els sis colors acaben a l’1 i només puntuen al perfil personal', async ({ page }) => {
  test.slow();
  await page.goto('./togans/');
  for (const path of levels[0].paths) {
    for (const x of path) await cell(page, x).click();
    await expect(cell(page, path[5])).toHaveText('1');
  }
  const win = page.getByRole('dialog', { name: 'Tauler complet!' });
  await expect(win).toBeVisible();
  await win.getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-togans')).toContainText('1 de 60');
  await expect(page.locator('.repte-stairs')).toHaveAttribute('data-progress', 'pending');
  expect(await page.evaluate(() => localStorage.getItem('remigi:remigraons:progres:v1'))).toBeNull();
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.goto('./togans/');
  await page.locator('.togans #check').click();
  await expect(page.locator('.togans #level')).toHaveText('Repte 02 / 60');
});
