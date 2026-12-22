import { expect, test, type Page } from '@playwright/test';
import { openLevel, openToday } from './nivells';
import { completions, discrepancies, generate, initialValues } from '../src/remisospita/puzzle';

const day = '2026-12-19';
const puzzle = generate(day);
const cell = (page: Page, i: number) => page.locator(`[data-cell="${i}"]`);
const sum = (page: Page, i: number) => page.locator(`[data-sum="${i}"]`);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(day + 'T12:00:00Z'));
});

test('entra des de la portada i reprèn una hipòtesi amb notes després d’un nivell', async ({ page }) => {
  await page.goto('./');
  await page.locator('.home-more summary').click();
  await button(page, 'RemiSospita').click();
  await openToday(page);
  await expect(page.getByRole('heading', { name: 'RemiSospita' })).toBeVisible();
  await expect(cell(page, puzzle.given)).toBeDisabled();
  await expect(page.locator('.rs-sum')).toHaveCount(6);
  await expect(page.locator('.rs-frame')).toBeInViewport({ ratio: 1 });
  await expect(button(page, 'Prova')).toBeInViewport({ ratio: 1 });
  await button(page, 'Com es juga').click();
  await button(page, 'Entesos').click();
  const i = (puzzle.given + 1) % 16;
  await cell(page, i).click();
  await button(page, 'Notes').click();
  await button(page, 'Número 2').click();
  await button(page, 'Número 4').click();
  await button(page, 'Notes').click();
  await button(page, 'Prova').click();
  await button(page, 'Número 3').click();
  await sum(page, 0).click();
  await openLevel(page, 1);
  await expect(page.locator('.mj-level')).toHaveText('Nivell 1');
  await openToday(page);
  await expect(cell(page, i)).toHaveText('3');
  await expect(sum(page, 0)).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Descarta').click();
  await expect(cell(page, i)).toHaveText('24');
  await expect(sum(page, 0)).toHaveAttribute('aria-pressed', 'false');
  await button(page, 'Desfés').click();
  await expect(cell(page, i)).toHaveText('3');
  await button(page, 'Conserva').click();
  await button(page, 'Torna a l’inici').click();
  await page.locator('.home-more summary').click();
  await button(page, 'RemiSospita').click();
  await expect(page.locator('.mj-today')).toContainText('Pendent');
  await openToday(page);
  await expect(cell(page, i)).toHaveText('3');
});

test('la suma ratllada decideix el resultat i a mitjanit hi ha un cas nou', async ({ page }) => {
  await page.goto('./remisospita/');
  await openToday(page);
  await button(page, 'Pista').click();
  await expect(page.locator('.rs-cell[data-tip]')).toHaveCount(1);
  await expect(page.locator('.rs-message')).toContainText('Quin número');
  await button(page, 'Revela').click();
  await expect(page.locator('.rs-message')).toContainText('només hi encaixa');
  const solution = completions(puzzle.zones, initialValues(puzzle))
    .find(b => discrepancies(b, puzzle.sums).length === 1)!;
  const [falseIndex] = discrepancies(solution, puzzle.sums);
  await sum(page, (falseIndex + 1) % 6).click();
  for (const [i, n] of solution.entries()) {
    if (i === puzzle.given) continue;
    await cell(page, i).click();
    await button(page, 'Número ' + n).click();
  }
  await expect(page.locator('.rs-message')).toContainText('Encara no quadra');
  await sum(page, falseIndex).click();
  await expect(page.locator('.mj-overlay')).toContainText(/Pistes\s*1/);
  await page.reload();
  await expect(page.locator('.mj-today')).toContainText('✓ Fet');
  await openToday(page);
  await expect(page.locator('.rs-result')).toBeVisible();
  await page.clock.setFixedTime(new Date('2026-12-19T23:00:01Z'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('.mj-level')).toContainText('20/12');
  await expect(page.locator('.rs-result')).toHaveCount(0);
  await button(page, 'Torna a l’inici').click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await button(page, 'Historial').click();
  await expect(page.locator('.journey-games summary').filter({ hasText: 'RemiSospita' }).first()).toContainText('1 cas resolt');
});

test('distribueix els controls i les sumes en pantalles petites i horitzontals', async ({ page }) => {
  await page.goto('./remisospita/');
  await openToday(page);
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('.rs-frame')).toBeInViewport({ ratio: 1 });
    await expect(button(page, 'Prova')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const [i, s] of puzzle.sums.entries()) {
      const centers = await Promise.all([cell(page, s.a), cell(page, s.b), sum(page, i)].map(async el => {
        const box = (await el.boundingBox())!;
        return [box.x + box.width / 2, box.y + box.height / 2];
      }));
      for (const k of [0, 1]) expect(Math.abs((centers[0][k] + centers[1][k]) / 2 - centers[2][k])).toBeLessThan(1);
    }
  }
});
