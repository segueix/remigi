import { expect, test, type Page } from '@playwright/test';
import levels from '../src/remipinya/levels';
import { decode, freeScales, isFull, solve, start, take, type Level, type State } from '../src/remipinya/puzzle';

const boards = levels.map(decode);
const scale = (page: Page, i: number) => page.locator(`.py-tile[data-scale="${i}"]`);
const message = (page: Page) => page.locator('.rj-message');
const solution = (level: Level, state = start) => solve(level, state).path!;
const after = (level: Level, route: number[]) => route.reduce((state, i) => take(level, state, i).state, start);

/** Les fitxes de la pinya i les del faristol, tal com es veuen. */
const seen = (page: Page) => page.locator('.py-tile:not([data-gone])').evaluateAll(all =>
  all.map(t => t.getAttribute('data-tile') + '@' + t.getAttribute('data-place')).sort());
function expected(level: Level, state: State) {
  const free = freeScales(level, state);
  return level.scales.flatMap(({ tile }, i) => !state.taken.has(i) ? [tile + (free.includes(i) ? '@free' : '@covered')] :
    state.rack.includes(tile) ? [tile + '@rack'] : []).sort();
}

function solvedUntil(level: number) {
  if (localStorage.getItem('remigi:remipinya:progres:v1')) return;
  const best = Object.fromEntries(Array.from({ length: level }, (_, i) =>
    [i, { day: '2026-12-20', level: i, seconds: 9, hints: 0, tiles: 6 }]));
  localStorage.setItem('remigi:remipinya:progres:v1', JSON.stringify({ best, days: [], recent: [], current: level }));
}

async function solveLevel(page: Page, id: number) {
  let state = start;
  for (const i of solution(boards[id])) {
    await scale(page, i).click();
    state = take(boards[id], state, i).state;
    await expect.poll(() => seen(page)).toEqual(expected(boards[id], state));
  }
}

/** Una partida curta que omple el faristol. */
function fill(level: Level) {
  const queue: number[][] = [[]];
  for (const route of queue) {
    const state = after(level, route);
    if (isFull(level, state)) return route;
    if (queue.length > 3000) return null;
    for (const i of freeScales(level, state)) queue.push([...route, i]);
  }
  return null;
}

test('desfulla la pinya, enllaça amb el següent nivell i només puntua al perfil', async ({ page }) => {
  await page.goto('./');
  await page.locator('.home-more summary').click();
  await page.locator('.home-more').getByRole('button', { name: 'RemiPinya' }).click();
  await expect(page.locator('.rj-board')).toBeVisible();
  // Sense res per desfer, el retrocés no ha de comptar com un pas enrere.
  await page.keyboard.press('Backspace');
  await solveLevel(page, 0);
  const win = page.getByRole('dialog', { name: 'Pinya desfullada!' });
  await expect(win.getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
  await win.getByRole('button', { name: 'Nivell 2' }).click();
  await expect(page.locator('.mj-level')).toContainText('Nivell 2');
  await solveLevel(page, 1);
  await win.getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-pinya')).toContainText('2 de 120');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.locator('.journey-games summary').filter({ hasText: 'RemiPinya' })).toContainText('2 de 120 resolts');
  await page.goto('./remipinya/');
  await expect(page.locator('.mj-level')).toContainText('Nivell 3');
});

test('rebutja les fitxes tapades, avisa quan el faristol és ple i desa la partida', async ({ page }) => {
  const id = boards.findIndex((level, i) => i > 9 && fill(level));
  const level = boards[id];
  const route = fill(level)!;
  // «Desfés» i la pista bateguen, i Playwright esperaria que s’aturessin.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(solvedUntil, id);
  await page.goto('./remipinya/');
  const covered = level.covers.findIndex(c => c.length > 0);
  await scale(page, covered).click({ position: { x: 12, y: 8 } });
  await expect(message(page)).toContainText('té una altra fitxa a sobre');
  for (const i of route) await scale(page, i).click();
  await expect(message(page)).toContainText('El faristol és ple');
  await expect.poll(() => seen(page)).toEqual(expected(level, after(level, route)));
  await page.reload();
  await expect(message(page)).toContainText('El faristol és ple');
  await expect.poll(() => seen(page)).toEqual(expected(level, after(level, route)));
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(message(page)).toContainText('Només queda un lloc');
  await page.keyboard.press('Backspace');
  await expect.poll(() => seen(page)).toEqual(expected(level, after(level, route.slice(0, -2))));
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await expect.poll(() => seen(page)).toEqual(expected(level, start));
  await solveLevel(page, id);
  await expect(page.locator('.mj-win').getByRole('img', { name: '2 estrelles de 3' })).toBeVisible();
});

test('la pista indica la fitxa, i torna enrere quan ja no hi ha sortida', async ({ page }) => {
  const id = boards.findIndex((level, i) => i > 9 && fill(level));
  const level = boards[id];
  const route = fill(level)!;
  // «Desfés» i la pista bateguen, i Playwright esperaria que s’aturessin.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(solvedUntil, id);
  await page.goto('./remipinya/');
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText('Agafa el');
  await expect(page.locator('.py-tile[data-tip]')).toHaveAttribute('data-scale', String(solution(level)[0]));
  for (const i of route) await scale(page, i).click();
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText('l’últim punt bo');
  let good = route.length;
  while (!solve(level, after(level, route.slice(0, good))).path) good--;
  await expect.poll(() => seen(page)).toEqual(expected(level, after(level, route.slice(0, good))));
});

test('es pot jugar de pressa, sense esperar que les fitxes arribin al faristol', async ({ page }) => {
  await page.addInitScript(solvedUntil, 40);
  await page.goto('./remipinya/');
  await expect(page.locator('.rj-board')).toBeVisible();
  const spots = await page.locator('.py-tile').evaluateAll(all => all.map(t => {
    const { x, y, width, height } = t.getBoundingClientRect();
    return [x + width / 2, y + height / 4];
  }));
  for (const i of solution(boards[40])) await page.mouse.click(spots[i][0], spots[i][1]);
  await expect(page.locator('.mj-win')).toBeVisible();
});

// Repartits en blocs perquè es puguin resoldre en paral·lel.
for (let first = 0; first < boards.length; first += 20) {
  test(`els nivells del ${first + 1} al ${first + 20} es poden completar al navegador`, async ({ page }) => {
    test.slow();
    await page.addInitScript(solvedUntil, first);
    await page.goto('./remipinya/');
    for (let id = first; id < first + 20; id++) {
      await expect(page.locator('.mj-level')).toContainText('Nivell ' + (id + 1) + ' ');
      await page.evaluate(async route => {
        for (const i of route) {
          document.querySelector<HTMLButtonElement>(`.py-tile[data-scale="${i}"]`)!.click();
          await new Promise(requestAnimationFrame);
        }
      }, solution(boards[id]));
      const win = page.locator('.mj-win');
      await expect(win).toBeVisible();
      if (id + 1 < boards.length) await win.locator('.mj-primary').click();
      else await expect(win).toContainText('Has resolt els 120 nivells!');
    }
  });
}

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 800]]) {
  test(`la pinya i els controls hi caben a ${width}×${height}`, async ({ page }) => {
    // El nivell amb més fileres és el que ocupa més alçada.
    const id = boards.reduce((best, level, i) => level.rows / level.cols > boards[best].rows / boards[best].cols ? i : best, 0);
    await page.setViewportSize({ width, height });
    await page.addInitScript(solvedUntil, id);
    await page.goto('./remipinya/');
    await expect(page.locator('.rj-board')).toBeVisible();
    for (const target of ['.rj-board', '.py-rack', '.rj .mj-controls']) {
      const box = (await page.locator(target).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
  });
}
