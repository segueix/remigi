import { expect, test } from '@playwright/test';
import { dailyCode } from '../src/remicodi/codi';
import { openToday, playNext } from './nivells';

test('Altres jocs conserva el resultat del RemiCodi només al perfil', async ({ page }) => {
  const day = '2026-12-19';
  await page.clock.setFixedTime(new Date(day + 'T12:00:00Z'));
  await page.goto('./');
  const more = page.locator('.home-more');
  await more.locator('summary').click();
  await expect(more.locator('strong')).toHaveText(['RemiPlec', 'RemiHort', 'RemiMoll', 'RemiEruga', 'RemiTruita', 'RemiSardana', 'RemiPinya', 'RemiVent', 'RemiCrack del dia', 'RemiCodi', 'RemiSospita', 'RemiSalts', 'RemiPonts', 'RemiPiles', 'RemiGraons', 'Togans']);
  await more.getByRole('button', { name: 'RemiCodi' }).click();
  await openToday(page);
  const rack = page.locator('.cd-faristol-fitxa');
  await expect(rack).toHaveCount(15);
  for (const [i, id] of dailyCode(day, 15).entries()) {
    await page.locator('[data-casella="' + i + '"]').click();
    await rack.nth(id).click();
  }
  await page.getByRole('button', { name: 'Valida', exact: true }).click();
  const result = page.getByRole('dialog', { name: 'Resultat del RemiCodi' });
  await expect(result).toBeVisible();
  await expect(result.getByRole('button', { name: 'Classificació' })).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:remicodi:')))).toBe(false);
  await result.getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(more.locator('.repte-codi')).toContainText('1 intent');
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  const games = page.locator('.journey-games summary');
  await expect(games.filter({ hasText: 'RemiCodi' }).first()).toContainText('1 de 1 resolts');
  await expect(games.filter({ hasText: 'RemiCrack del dia' }).first()).toBeVisible();
  await page.goto('./remicode/');
  await openToday(page);
  await expect(result).toBeVisible();
});

test('Togans comparteix fila amb RemiGraons i mostra només els sisos com a pistes', async ({ page }) => {
  await page.goto('./');
  await page.locator('.home-more summary').click();
  const banners = page.locator('.home-more .repte-stairs, .home-more .repte-togans');
  await expect(banners.locator('strong')).toHaveText(['RemiGraons', 'Togans']);
  const [stairs, togans] = await banners.evaluateAll(cards => cards.map(card => card.getBoundingClientRect().toJSON()));
  expect(stairs.y).toBe(togans.y);
  expect(stairs.right).toBeLessThan(togans.left);
  await expect(banners.last().locator('[data-fixed]')).toHaveText(['6', '6']);
  await banners.last().getByRole('button', { name: 'Togans' }).click();
  await playNext(page);
  await expect(page.locator('.st-board .st-cell')).toHaveCount(36);
  await expect(page.locator('.st-board [data-fixed]')).toContainText(['6', '6', '6', '6', '6', '6']);
});
