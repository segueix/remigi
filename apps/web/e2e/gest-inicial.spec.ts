import { dailyId, puzzle, solutions } from '../src/remiquatre/game';
import { expect, test, type Page } from '@playwright/test';
import { openToday } from './nivells';

const games = [
  ['remidoku', 'remidoku', '.rd-tauler'],
  ['remiglific', 'remiglific', '.rg-unica .board'],
  ['remiquatre', 'remiquatre', '.rq-board'],
  ['remiponts', 'remiponts', '.rp .rq-board'],
  ['remicrackdia', 'remicrack-del-dia', '.rcd-tauler'],
];

/** Dos d’aquests jocs s’obren pel mapa. */
const enter = async (page: Page, game: string) => { if (['remiponts', 'remicrackdia'].includes(game)) await openToday(page); };

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-18T12:00:00Z'));
});

for (const [game, path, selector] of games) {
  test(game + ' · gest visual les dues primeres obertures, sense jugar', async ({ page }) => {
    const guide = page.locator(`[data-gest="${game}"]`);
    const board = page.locator(selector);
    const count = () => page.evaluate(g => localStorage.getItem('remigi:' + g + ':gest:v1'), game);
    await page.goto(`./${path}/`);
    await enter(page, game);
    await expect(board).toBeVisible();
    const before = await board.textContent();
    await expect(guide.locator('.gest-ma')).toBeInViewport();
    await expect(guide).toHaveAttribute('aria-hidden', 'true');
    await expect(guide).toHaveCSS('pointer-events', 'none');
    await expect(guide.locator('button')).toHaveCount(0);
    expect(await count()).toBe('1');
    // La punta del dit i el centre de la fitxa viatgen junts, també en pantalles petites.
    const distance = await guide.evaluate(layer => {
      for (const animation of layer.getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = Number(animation.effect!.getTiming().duration) / 2;
      }
      const svg = layer.querySelector('svg.gest-ma') as SVGSVGElement;
      const tip = new DOMPoint(0, 0).matrixTransform(svg.getScreenCTM()!);
      const tile = layer.querySelector('.gest-viatge .gest-peca')!.getBoundingClientRect();
      return Math.hypot(tip.x - tile.x - tile.width / 2, tip.y - tile.y - tile.height / 2);
    });
    expect(distance).toBeLessThan(3);
    await page.mouse.click(2, 2);
    await expect(guide).toHaveCount(0);
    expect(await board.textContent()).toEqual(before);

    await page.reload();
    await enter(page, game);
    await expect(guide.locator('.gest-ma')).toBeInViewport();
    expect(await count()).toBe('2');
    await expect(guide).toHaveCount(0);
    expect(await board.textContent()).toEqual(before);
    await page.reload();
    await enter(page, game);
    await expect(board).toBeVisible();
    await page.waitForTimeout(600);
    await expect(guide).toHaveCount(0);
    expect(await count()).toBe('2');
  });
}

test('amb moviment reduït no es consumeix cap mostra i el primer toc juga directament', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./remiquatre/');
  const board = puzzle(dailyId('2026-12-18'));
  const i = board.indexOf(-1);
  const rack = page.locator('[data-rq-tile="' + solutions(board)[0][i] + '"]');
  await expect(rack).toBeVisible();
  await page.waitForTimeout(600);
  await expect(page.locator('.gest-guia')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('remigi:remiquatre:gest:v1'))).toBeNull();
  await rack.click();
  await page.locator('[data-rq-cell="' + i + '"]').click();
  await expect(page.locator('.rq-board button:not([data-fixed]) .rq-tile')).toHaveCount(1);
  await page.reload();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('.rq-board button:not([data-fixed]) .rq-tile')).toHaveCount(1);
  await page.waitForTimeout(600);
  await expect(page.locator('.gest-guia')).toHaveCount(0);
});

test('RemiDoku · el faristol i la casella es veuen junts en una pantalla curta', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('./remidoku/');
  const guide = page.locator('[data-gest="remidoku"]');
  await expect(guide.locator('.gest-ma')).toBeInViewport();
  await expect(guide.locator('.gest-desti')).toBeInViewport();
  const tile = page.locator('.rd-faristol-fitxa').first();
  await expect(tile).toBeInViewport();
  await tile.click();
  await expect(guide).toHaveCount(0);
  await expect(tile).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.rd-etiqueta')).toContainText('0 moviments');
});
