import { expect, test, type Page } from '@playwright/test';
import { playNext, startLevel } from './nivells';
import levels from '../src/remitruita/levels';
import { canServe, decode, flipped, replay, solve, type Pile } from '../src/remitruita/puzzle';

const all = levels.map(decode);
const longest = all.findIndex(level => level.pile.length === Math.max(...all.map(l => l.pile.length)));
const tile = (page: Page, t: number) => page.locator(`.tr-tile[data-tile="${t}"]`);
const message = (page: Page) => page.locator('.rj-message');
const solution = (pile: Pile, girs: number) => solve(pile, girs).path!;

/** Les fitxes de la paella, de dalt a baix, quan ja no es mou res. */
const seen = (page: Page) => page.locator('.tr-board[data-still] .tr-tile:not([data-gone])').evaluateAll(tiles => tiles
  .map(t => ({ tile: Number(t.getAttribute('data-tile')), y: Number((t as HTMLElement).style.getPropertyValue('--y')) }))
  .sort((a, b) => a.y - b.y).map(t => t.tile));

/** On queda la fitxa quan acaba de moure's. */
const center = (page: Page, t: number) => tile(page, t).evaluate(button => {
  const board = button.parentElement!.getBoundingClientRect();
  const y = Number(button.style.getPropertyValue('--y')), rows = Number(getComputedStyle(button).getPropertyValue('--rows'));
  return { x: board.x + board.width / 2, y: board.y + (y + .5) * board.height / rows };
});
async function tap(page: Page, t: number) {
  const { x, y } = await center(page, t);
  await page.mouse.click(x, y);
}
async function play(page: Page, pile: Pile, route: readonly number[]) {
  let now = pile;
  for (const count of route) {
    await tap(page, now[count - 1]);
    now = flipped(now, count);
    await expect.poll(() => seen(page)).toEqual(now);
  }
}

/** Una partida que ja no es pot acabar: encara queden girs, però les fitxes no es poden repartir. */
function deadEnd(id: number) {
  const { pile, limit } = all[id];
  const queue: number[][] = [[]];
  for (const route of queue) {
    const now = replay(pile, route);
    if (!canServe(now)) return route;
    if (route.length + 2 < limit) queue.push(...now.slice(1).map((_, i) => [...route, i + 2]));
  }
  return null;
}
const lost = all.findIndex((_, i) => i > 9 && deadEnd(i));

test('buida la paella, enllaça amb el següent nivell i només puntua al perfil', async ({ page }) => {
  await page.goto('./');
  await page.locator('.home-more summary').click();
  await page.locator('.home-more').getByRole('button', { name: 'RemiTruita' }).click();
  await playNext(page);
  await expect(page.locator('.tr-tile')).toHaveCount(all[0].pile.length);
  // Sense res per desfer, el retrocés no ha de comptar com un pas enrere.
  await page.keyboard.press('Backspace');
  await play(page, all[0].pile, solution(all[0].pile, all[0].limit));
  const win = page.getByRole('dialog', { name: 'Bon profit!' });
  await expect(win.getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
  await expect(win.locator('.mj-strip [data-fresh]')).toHaveText('1✓');
  await win.getByRole('button', { name: 'Juga el 2' }).click();
  await expect(page.locator('.mj-level')).toContainText('Nivell 2');
  await play(page, all[1].pile, solution(all[1].pile, all[1].limit));
  await win.getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-truita')).toContainText('2 de 140');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.locator('.journey-games summary').filter({ hasText: 'RemiTruita' })).toContainText('2 de 140 nivells');
  await page.goto('./remitruita/');
  await expect(page.locator('.mj-map [data-state="now"]')).toHaveText('3');
  await playNext(page);
  await expect(page.locator('.mj-level')).toContainText('Nivell 3');
});

test('avisa quan les fitxes ja no es poden repartir, desa la partida i es pot desfer', async ({ page }) => {
  const { pile, limit } = all[lost], route = deadEnd(lost)!;
  // «Desfés» i la pista bateguen, i Playwright esperaria que s’aturessin.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remitruita', lost);
  await play(page, pile, route);
  await expect(message(page)).toContainText('ja no es poden repartir');
  await page.reload();
  await playNext(page);
  await expect(message(page)).toContainText('ja no es poden repartir');
  await expect.poll(() => seen(page)).toEqual(replay(pile, route));
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect.poll(() => seen(page)).toEqual(replay(pile, route.slice(0, -1)));
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await expect.poll(() => seen(page)).toEqual(pile);
  await play(page, pile, solution(pile, limit));
  await expect(page.locator('.mj-win').getByRole('img', { name: '2 estrelles de 3' })).toBeVisible();
});

test('sense girs no es pot continuar fins que es desfà', async ({ page }) => {
  const { pile, limit } = all[0];
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remitruita', 0);
  // Girar sempre el mateix no arregla res, però gasta els girs.
  const route = Array<number>(limit).fill(pile.length);
  await play(page, pile, route);
  await expect(message(page)).toContainText('No queden més girs');
  await expect(page.locator('.mj-info')).toContainText(`Girs ${limit}/${limit}`);
  const end = replay(pile, route);
  await tap(page, end[3]);
  await page.waitForTimeout(100);
  expect(await seen(page)).toEqual(end);
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(page.locator('.mj-info')).toContainText(`Girs ${limit - 1}/${limit}`);
});

test('la pista posa la pala, i torna enrere quan ja no hi ha sortida', async ({ page }) => {
  const { pile, limit } = all[lost], route = deadEnd(lost)!;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remitruita', lost);
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText(/^Posa la pala/);
  await expect(page.locator('.tr-spatula[data-tip]')).toBeVisible();
  await expect(page.locator('.tr-tile[data-lift]')).toHaveCount(solution(pile, limit)[0]);
  await play(page, pile, route);
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText('l’últim punt bo');
  let good = route.length;
  while (!solve(replay(pile, route.slice(0, good)), limit - good).path) good--;
  await expect.poll(() => seen(page)).toEqual(replay(pile, route.slice(0, good)));
});

test('la pala es pot moure abans d’aixecar el dit, i també es juga amb el teclat', async ({ page }) => {
  const { pile } = all[20];
  await startLevel(page, 'remitruita', 20);
  const from = await center(page, pile[2]), to = await center(page, pile[4]);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await expect(page.locator('.tr-tile[data-lift]')).toHaveCount(3);
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await expect(page.locator('.tr-tile[data-lift]')).toHaveCount(5);
  await expect(message(page)).toContainText('quedarà damunt');
  await page.mouse.up();
  await expect.poll(() => seen(page)).toEqual(flipped(pile, 5));
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect.poll(() => seen(page)).toEqual(pile);
  // Fora del tauler no gira res.
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, 1, { steps: 3 });
  await expect(page.locator('.tr-spatula')).toHaveCount(0);
  await page.mouse.up();
  await expect.poll(() => seen(page)).toEqual(pile);
  // La de dalt sola tampoc, i no gasta cap gir.
  await tap(page, pile[0]);
  await expect(message(page)).toContainText('Posa la pala més avall');
  await expect(page.locator('.mj-info')).toContainText('Girs 0/');
  await tile(page, pile[0]).focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
  await expect(tile(page, pile[4])).toBeFocused();
  await expect(page.locator('.tr-tile[data-lift]')).toHaveCount(5);
  await page.keyboard.press('Space');
  await expect.poll(() => seen(page)).toEqual(flipped(pile, 5));
  await page.keyboard.press('Backspace');
  await expect.poll(() => seen(page)).toEqual(pile);
  // La pala de la pista brilla, però no es mou d’entre les dues fitxes.
  await page.getByRole('button', { name: 'Pista' }).click();
  const above = page.locator(`.tr-tile[data-tile="${pile[solution(pile, all[20].limit)[0] - 1]}"]`);
  const gap = await page.locator('.tr-spatula').evaluate((blade, tile) => {
    for (const glow of blade.getAnimations()) { glow.pause(); glow.currentTime = 800; }
    return Math.abs(blade.getBoundingClientRect().bottom - tile!.getBoundingClientRect().bottom);
  }, await above.elementHandle());
  expect(gap).toBeLessThan(1);
});

test('jugant de pressa no es perd cap toc', async ({ page }) => {
  await startLevel(page, 'remitruita', longest);
  const { pile, limit } = all[longest];
  let now = pile;
  // Sense esperar que les fitxes s’aturin: cada toc va on quedaran.
  for (const count of solution(pile, limit)) {
    const point = await page.locator('.tr-board').evaluate((board, [place, size, total]) => {
      const box = board.getBoundingClientRect(), rows = Number(getComputedStyle(board).getPropertyValue('--rows'));
      return { x: box.x + box.width / 2, y: box.y + (.8 + total - size + place + .5) * box.height / rows };
    }, [count - 1, now.length, pile.length]);
    await page.mouse.click(point.x, point.y);
    now = flipped(now, count);
  }
  await expect(page.locator('.mj-win').getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
});

// Repartits en blocs perquè es puguin resoldre en paral·lel.
for (let first = 0; first < all.length; first += 20) {
  test(`els nivells del ${first + 1} al ${first + 20} es poden completar al navegador`, async ({ page }) => {
    test.slow();
    await startLevel(page, 'remitruita', first);
    for (let id = first; id < first + 20; id++) {
      await expect(page.locator('.mj-level')).toHaveText('Nivell ' + (id + 1));
      const { pile, limit } = all[id];
      const route = solution(pile, limit), taps = route.map((count, i) => replay(pile, route.slice(0, i))[count - 1]);
      await page.evaluate(async taps => {
        for (const t of taps) {
          document.querySelector<HTMLButtonElement>(`.tr-tile[data-tile="${t}"]`)!.click();
          await new Promise(requestAnimationFrame);
        }
      }, taps);
      const win = page.locator('.mj-win');
      await expect(win).toBeVisible();
      if (id + 1 < all.length) await win.locator('.mj-primary').click();
      else await expect(win).toContainText('Has fet els 140 nivells!');
    }
  });
}

for (const [width, height] of [[320, 568], [390, 664], [390, 844], [844, 390], [1280, 800]]) {
  test(`la paella i els controls hi caben a ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await startLevel(page, 'remitruita', longest);
    await expect(page.locator('.rj-board')).toBeVisible();
    for (const target of ['.rj-board', '.rj .mj-controls']) {
      const box = (await page.locator(target).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
    const frame = (await page.locator('.rj-board').boundingBox())!;
    const tiles = (await page.locator('.tr-tile').evaluateAll(list => list.map(t => t.getBoundingClientRect().toJSON()))).sort((a, b) => a.y - b.y);
    tiles.forEach((box, i) => {
      expect(box.x).toBeGreaterThanOrEqual(frame.x);
      expect(box.right).toBeLessThanOrEqual(frame.x + frame.width);
      expect(box.y).toBeGreaterThanOrEqual(i ? tiles[i - 1].bottom - .5 : frame.y);
      expect(box.bottom).toBeLessThanOrEqual(frame.y + frame.height);
      // Prou grosses per tocar-les i llegir-les.
      expect(box.width).toBeGreaterThan(120);
      expect(box.height).toBeGreaterThan(21);
    });
  });
}
