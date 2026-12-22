import { expect, test, type Page } from '@playwright/test';
import levels from '../src/remigraons/levels';
import { openLevel, playNext, reachLevel, startLevel } from './nivells';

const cell = (page: Page, i: number) => page.locator('.rj-graons [data-cell="' + i + '"]');

async function solve(page: Page, index: number) {
  const { paths, visible } = levels[index];
  for (const [c, path] of paths.entries()) {
    for (const x of visible.includes(c) ? path.slice(0, -1) : path) await cell(page, x).click();
  }
  await expect(page.getByRole('dialog', { name: 'Tauler complet!' })).toBeVisible();
}

test('la prova i els extrems ocults es conserven quan es torna a obrir el RemiGraons', async ({ page }) => {
  const [start, second] = levels[0].paths[0];
  await page.goto('./');
  await page.locator('.home-more summary').click();
  await page.getByRole('button', { name: 'RemiGraons', exact: true }).click();
  await playNext(page);
  await expect(page.locator('.st-board [data-fixed]')).toHaveCount(5);
  await page.getByRole('button', { name: 'Prova', exact: true }).click();
  await cell(page, start).click();
  await cell(page, second).click();
  await expect(page.locator('.st-board [data-trying]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Torna a l’inici' }).click();
  await page.goto('./remigraons/');
  await playNext(page);
  await expect(cell(page, second).locator('.st-tile')).toContainText('2');
  await page.getByRole('button', { name: 'Descarta' }).click();
  await expect(cell(page, second)).toBeEmpty();
  // Al mapa només es pot obrir el nivell que toca.
  await page.locator('.mj-level').click();
  const steps = page.locator('.mj-map button.mj-step');
  await expect(steps).toHaveCount(140);
  await expect(steps.nth(0)).toBeEnabled();
  await expect(steps.nth(1)).toBeDisabled();
  await steps.nth(0).click({ force: true });
  await page.getByRole('button', { name: 'Pista', exact: true }).click();
  await expect(page.locator('.st-board [data-tip]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Posa-la' }).click();
  await expect(page.locator('.st-board [data-tip]')).toHaveCount(0);
});

test('«Comprova» retira les fitxes mal posades i «Reinicia» es pot desfer', async ({ page }) => {
  await startLevel(page, 'remigraons');
  const [start, right] = levels[0].paths[0];
  const wrong = [start - 1, start + 1, start - 5, start + 5].find(x => x !== right && x >= 0 && x < 25 &&
    Math.abs(x % 5 - start % 5) < 2 && !levels[0].paths.some((p, c) => p[0] === x || levels[0].visible.includes(c) && p[4] === x))!;
  await cell(page, start).click();
  await cell(page, wrong).click();
  await expect(cell(page, wrong)).not.toBeEmpty();
  await page.getByRole('button', { name: 'Comprova' }).click();
  await expect(page.locator('.st-board [data-bad]')).toHaveCount(1);
  await expect(cell(page, wrong)).toBeEmpty({ timeout: 4000 });
  await cell(page, start).click();
  await cell(page, right).click();
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await expect(cell(page, right)).toBeEmpty();
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(cell(page, right)).not.toBeEmpty();
});

test('dos dies amb victòria dibuixen la corba personal sense sumar cap repte oficial', async ({ page }) => {
  test.slow();
  await page.clock.setFixedTime(new Date('2026-12-19T12:00:00Z'));
  await startLevel(page, 'remigraons');
  await solve(page, 0);
  await page.reload();
  await page.clock.setFixedTime(new Date('2026-12-20T12:00:00Z'));
  await playNext(page);
  await expect(page.locator('.mj-level')).toHaveText('Nivell 2');
  await solve(page, 1);
  await page.getByRole('dialog').getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-stairs')).toContainText('2 de 140');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  const game = page.locator('.journey-games details').filter({ hasText: 'RemiGraons' });
  await game.locator('summary').click();
  await expect(game.locator('dd')).toHaveText(['2', '2', '2']);
  await expect(game.locator('.journey-trend circle')).toHaveCount(2);
  await expect(game.locator('.journey-trend')).toContainText('Nivell 2 ·');
  await game.getByRole('slider').press('ArrowLeft');
  await expect(game.locator('.journey-trend')).toContainText('Nivell 1 ·');
  await expect(page.locator('.journey-figures b')).toHaveText(['0','0','0','0']);
});

test('un nivell resolt es pot repetir', async ({ page }) => {
  await reachLevel(page, 'remigraons', 1);
  await page.goto('./remigraons/');
  await openLevel(page, 1);
  await expect(page.locator('.mj-level')).toHaveText('Nivell 1');
  await expect(page.locator('.st-board .st-tile')).toHaveCount(5);
});

test('el temps no corre amb l’app amagada', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-22T12:00:00Z') });
  await startLevel(page, 'remigraons');
  const [start, next, third] = levels[0].paths[0];
  const hide = (hidden: boolean) => page.evaluate(hidden => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  const elapsed = () => page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remigraons:v2')!).plays[0].elapsed as number);
  await cell(page, start).click();
  await cell(page, next).click();
  await expect(cell(page, next)).not.toBeEmpty();
  const before = await elapsed();
  await hide(true);
  await page.clock.fastForward(100_000);
  await hide(false);
  await cell(page, third).click();
  await expect(cell(page, third)).not.toBeEmpty();
  expect(await elapsed() - before).toBeLessThan(20_000);
});
