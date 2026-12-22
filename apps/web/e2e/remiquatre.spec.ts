import { expect, test } from '@playwright/test';
import { cells, dailyId, levelId, puzzle, solutions } from '../src/remiquatre/game';
import { rollDice, rolledBoard } from './nivells';

const day = '2026-12-19';
const start = puzzle(dailyId(day));
const answers = solutions(start);
const cell = (i: number) => '[data-rq-cell="' + i + '"]';
const tile = (i: number) => '[data-rq-tile="' + i + '"]';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(day + 'T12:00:00Z'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('la portada mostra tres marcs blancs i obre el tauler del dia', async ({ page }) => {
  await page.goto('./');
  const banner = page.locator('.repte-quatre');
  await expect(banner.locator('[data-fixed]')).toHaveCount(3);
  await expect(banner.locator('.repte-art > span')).toHaveCount(16);
  await expect(banner).not.toContainText('?');
  await banner.getByRole('button', { name: 'RemiQuatre' }).click();
  await expect(page.locator('.rq-board [data-fixed]')).toHaveCount(3);
  await expect(page.locator('.rq-rack button:enabled')).toHaveCount(13);
  await expect(page.getByRole('button', { name: /^[123] pist/ })).toHaveCount(0);
  const fixed = page.locator('.rq-board [data-fixed]').first();
  const border = await fixed.locator('.rq-tile').evaluate(el => getComputedStyle(el, '::after').boxShadow);
  expect(border).toContain('255, 255, 255');
  await fixed.click();
  await expect(page.locator('.rq-notice')).toContainText('fixes');
  await page.getByRole('button', { name: 'Comprova', exact: true }).click();
  await expect(page.locator('.rq-notice')).toContainText('dues solucions');
  const i = start.indexOf(-1);
  await page.locator(tile(answers[0][i])).dragTo(page.locator(cell(i)));
  await expect(page.locator('.rq-board .rq-tile')).toHaveCount(4);
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(page.locator('.rq-board .rq-tile')).toHaveCount(3);
  const id = await rollDice(page, 'remiquatre');
  await expect(page.locator('.rq-board [data-fixed]')).toHaveCount(puzzle(levelId(id)).filter(t => t >= 0).length);
  await page.getByRole('button', { name: 'Torna al repte del dia' }).click();
  await expect(page.locator('.rq-board [data-fixed]')).toHaveCount(3);
  await page.getByRole('button', { name: 'Classificació del RemiQuatre' }).click();
  await expect(page.getByRole('tab', { name: 'RemiQuatre' })).toHaveAttribute('aria-selected', 'true');
});

for (const i of [0, 1]) {
  test('RemiQuatre, solució ' + (i + 1), async ({ page }) => {
    await page.goto('./remiquatre/');
    await expect(page.locator('.rq-board')).toBeVisible();
    for (const j of cells) {
      if (start[j] >= 0) continue;
      await page.locator(tile(answers[i][j])).click();
      await page.locator(cell(j)).click();
    }
    await expect(page.getByRole('dialog', { name: 'Resultat del RemiQuatre' })).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'Següent repte RemiGlífic' }).click();
    await expect(page.locator('.rg-unica')).toBeVisible();
    await page.goto('./');
    await expect(page.locator('.repte-quatre')).toContainText('13 moviments');
  });
}

test('el primer toc després de retornar una fitxa arrossegant-la també compta', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Seqüència exclusiva de la pantalla tàctil');
  await page.goto('./remiquatre/');
  const i = start.indexOf(-1);
  const piece = page.locator(tile(answers[0][i]));
  const dest = page.locator(cell(i));
  await piece.tap();
  await dest.tap();
  await expect(dest.locator('.rq-tile')).toHaveCount(1);
  const a = (await dest.boundingBox())!;
  const b = (await page.locator('.rq-rack').boundingBox())!;
  const session = await page.context().newCDPSession(page);
  for (let k = 0; k <= 6; k++) {
    await session.send('Input.dispatchTouchEvent', {
      type: k === 0 ? 'touchStart' : 'touchMove',
      touchPoints: [{
        x: ((a.x + a.width / 2) * (6 - k) + (b.x + b.width / 2) * k) / 6,
        y: ((a.y + a.height / 2) * (6 - k) + (b.y + b.height / 2) * k) / 6,
      }],
    });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(piece).toBeEnabled();
  await piece.tap();
  await dest.tap();
  await expect(dest.locator('.rq-tile')).toHaveCount(1);
  await session.detach();
});

test('les partides a l’atzar segueixen el repte del dia i donen estrelles', async ({ page }) => {
  await page.goto('./remiquatre/');
  for (const j of cells) {
    if (start[j] >= 0) continue;
    await page.locator(tile(answers[0][j])).click();
    await page.locator(cell(j)).click();
  }
  await page.getByRole('dialog', { name: 'Resultat del RemiQuatre' }).getByRole('button', { name: 'Partida a l’atzar' }).click();
  await expect(page.locator('.mj-info')).toContainText('A l’atzar');
  const id = await rolledBoard(page, 'remiquatre');
  const board = puzzle(levelId(id));
  const [answer] = solutions(board);
  for (const j of cells) {
    if (board[j] >= 0) continue;
    await page.locator(tile(answer[j])).click();
    await page.locator(cell(j)).click();
  }
  const win = page.locator('.mj-win');
  await expect(win.getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
  await win.getByRole('button', { name: 'Una altra partida a l’atzar' }).click();
  expect(await rolledBoard(page, 'remiquatre')).not.toBe(id);
  await page.reload();
  // En tornar, el repte del dia continua fet.
  await expect(page.getByRole('dialog', { name: 'Resultat del RemiQuatre' }).getByRole('button', { name: 'Partida a l’atzar' })).toBeVisible();
});
