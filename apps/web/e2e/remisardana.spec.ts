import { expect, test, type Page } from '@playwright/test';
import { playNext, startLevel } from './nivells';
import levels from '../src/remisardana/levels';
import { decode, remove, sets, solve, type Ring } from '../src/remisardana/puzzle';

const rings = levels.map(decode);
const tile = (page: Page, t: number) => page.locator(`.sa-tile[data-tile="${t}"]`);
const message = (page: Page) => page.locator('.rj-message');
const solution = (ring: Ring) => solve(ring).path!;

/** Les fitxes que es veuen a la rotllana. */
const seen = (page: Page) => page.locator('.sa-tile:not([data-gone])').evaluateAll(all => all.map(t => Number(t.getAttribute('data-tile'))));
const center = (page: Page, t: number) => tile(page, t).evaluate(async button => {
  // La fitxa pot estar anant cap al seu lloc nou.
  await Promise.all(button.getAnimations().map(a => a.finished.catch(() => {})));
  const { x, y, width, height } = button.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
});

/** Ressegueix un conjunt amb el dit. */
async function trace(page: Page, tiles: readonly number[], steps = 4) {
  for (const [i, t] of tiles.entries()) {
    const { x, y } = await center(page, t);
    await page.mouse.move(x, y, { steps: i ? steps : 1 });
    if (!i) await page.mouse.down();
  }
  await page.mouse.up();
}
async function tap(page: Page, t: number) {
  const { x, y } = await center(page, t);
  await page.mouse.click(x, y);
}
async function solveLevel(page: Page, id: number) {
  let ring = rings[id];
  for (const tiles of solution(ring)) {
    await trace(page, tiles);
    ring = remove(ring, tiles);
    await expect.poll(() => seen(page)).toEqual(ring);
  }
}

/** Una partida que es queda sense sortida. */
function deadEnd(ring: Ring) {
  const queue: number[][][] = [[]];
  for (const route of queue) {
    const left = route.reduce<Ring>(remove, ring);
    const options = sets(left);
    if (left.length && !options.length) return route;
    if (queue.length < 5000) queue.push(...options.map(tiles => [...route, tiles]));
  }
  return null;
}

test('buida la rotllana, enllaça amb el següent nivell i només puntua al perfil', async ({ page }) => {
  await page.goto('./');
  await page.locator('.home-more summary').click();
  await page.locator('.home-more').getByRole('button', { name: 'RemiSardana' }).click();
  await playNext(page);
  await expect(page.locator('.sa-tile')).toHaveCount(rings[0].length);
  // Sense res per desfer, el retrocés no ha de comptar com un pas enrere.
  await page.keyboard.press('Backspace');
  await solveLevel(page, 0);
  const win = page.getByRole('dialog', { name: 'Sardana acabada!' });
  await expect(win.getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
  await expect(win.locator('.mj-strip [data-fresh]')).toHaveText('1✓');
  await win.getByRole('button', { name: 'Juga el 2' }).click();
  await expect(page.locator('.mj-level')).toContainText('Nivell 2');
  await solveLevel(page, 1);
  await win.getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-sardana')).toContainText('2 de 140');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.locator('.journey-games summary').filter({ hasText: 'RemiSardana' })).toContainText('2 de 140 nivells');
  await page.goto('./remisardana/');
  await expect(page.locator('.mj-map [data-state="now"]')).toHaveText('3');
  await playNext(page);
  await expect(page.locator('.mj-level')).toContainText('Nivell 3');
});

test('avisa quan no hi ha sortida, desa la partida i es pot desfer', async ({ page }) => {
  const id = rings.findIndex((ring, i) => i > 9 && deadEnd(ring));
  const ring = rings[id], route = deadEnd(ring)!;
  // «Desfés» i la pista bateguen, i Playwright esperaria que s’aturessin.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remisardana', id);
  for (const tiles of route) await trace(page, tiles);
  const left = route.reduce<Ring>(remove, ring);
  await expect(message(page)).toContainText('No queda cap grup ni cap escala');
  await expect.poll(() => seen(page)).toEqual(left);
  await page.reload();
  await playNext(page);
  await expect(message(page)).toContainText('No queda cap grup ni cap escala');
  await expect.poll(() => seen(page)).toEqual(left);
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect.poll(() => seen(page)).toEqual(route.slice(0, -1).reduce<Ring>(remove, ring));
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await expect.poll(() => seen(page)).toEqual(ring);
  await solveLevel(page, id);
  await expect(page.locator('.mj-win').getByRole('img', { name: '2 estrelles de 3' })).toBeVisible();
});

test('la pista indica el conjunt, i torna enrere quan ja no hi ha sortida', async ({ page }) => {
  const id = rings.findIndex((ring, i) => i > 9 && deadEnd(ring));
  const ring = rings[id], route = deadEnd(ring)!;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remisardana', id);
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText(/^Treu (el grup de|l’escala)/);
  const tip = await page.locator('.sa-tile[data-tip]').evaluateAll(all => all.map(t => Number(t.getAttribute('data-tile'))));
  expect(tip.sort()).toEqual([...solution(ring)[0]].sort());
  for (const tiles of route) await trace(page, tiles);
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText('l’últim punt bo');
  let good = route.length;
  while (!solve(route.slice(0, good).reduce<Ring>(remove, ring)).path) good--;
  await expect.poll(() => seen(page)).toEqual(route.slice(0, good).reduce<Ring>(remove, ring));
});

test('es pot triar amb dos tocs, d’una en una o amb el teclat, i un traç dolent no treu res', async ({ page }) => {
  // Un nivell que comença amb una escala o un grup de quatre.
  const id = rings.findIndex(ring => sets(ring).some(set => set.length === 4));
  const ring = rings[id], four = sets(ring).find(set => set.length === 4)!;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remisardana', id);
  // Amb dos tocs, el d’un extrem i el de l’altre.
  await tap(page, four[0]);
  await expect(message(page)).toContainText('l’altre extrem');
  await tap(page, four[3]);
  await expect.poll(() => seen(page)).toEqual(remove(ring, four));
  await page.keyboard.press('Backspace');
  await expect.poll(() => seen(page)).toEqual(ring);
  // D’una en una. A la tercera espera, perquè encara en poden ser quatre.
  for (const t of four.slice(0, 3)) await tap(page, t);
  await expect(page.locator('.sa-tile[data-chosen]')).toHaveCount(3);
  await expect.poll(() => seen(page)).toEqual(ring);
  await tap(page, four[2]);
  await expect.poll(() => seen(page)).toEqual(remove(ring, four.slice(0, 3)));
  await page.getByRole('button', { name: 'Desfés' }).click();
  // El teclat: les fletxes recorren la rotllana i la tecla d’espai tria.
  await tile(page, four[0]).focus();
  await page.keyboard.press('Space');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect(tile(page, four[3])).toBeFocused();
  await page.keyboard.press('Space');
  await expect.poll(() => seen(page)).toEqual(remove(ring, four));
  await expect(tile(page, ring[(ring.indexOf(four[3]) + 1) % ring.length])).toBeFocused();
  await page.keyboard.press('Backspace');
  // Dues fitxes no fan res, i anar i tornar amb el dit tampoc.
  await trace(page, four.slice(0, 2));
  await expect(message(page)).toContainText('tres fitxes o més');
  await trace(page, [...four.slice(0, 3), four[0]]);
  await expect.poll(() => seen(page)).toEqual(ring);
  // Desfer una tria no compta com un pas enrere.
  const undos = () => page.evaluate(() => Object.values<{ undos: number }>(JSON.parse(localStorage.getItem('remigi:remisardana:v1')!).plays)[0].undos);
  const before = await undos();
  await tap(page, four[0]);
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(page.locator('.sa-tile[data-chosen]')).toHaveCount(0);
  expect(await undos()).toBe(before);
});

test('un gest de pressa que se salta les fitxes del mig també val', async ({ page }) => {
  await startLevel(page, 'remisardana', 90);
  let ring = rings[90];
  for (const tiles of solution(ring)) {
    await trace(page, [tiles[0], tiles[tiles.length - 1]], 1);
    ring = remove(ring, tiles);
    await expect.poll(() => seen(page)).toEqual(ring);
  }
  await expect(page.locator('.mj-win')).toBeVisible();
});

// Repartits en blocs perquè es puguin resoldre en paral·lel.
for (let first = 0; first < rings.length; first += 20) {
  test(`els nivells del ${first + 1} al ${first + 20} es poden completar al navegador`, async ({ page }) => {
    test.slow();
    await startLevel(page, 'remisardana', first);
    for (let id = first; id < first + 20; id++) {
      await expect(page.locator('.mj-level')).toHaveText('Nivell ' + (id + 1));
      await page.evaluate(async route => {
        for (const tiles of route) for (const t of [tiles[0], tiles[tiles.length - 1]]) {
          document.querySelector<HTMLButtonElement>(`.sa-tile[data-tile="${t}"]`)!.click();
          await new Promise(requestAnimationFrame);
        }
      }, solution(rings[id]));
      const win = page.locator('.mj-win');
      await expect(win).toBeVisible();
      if (id + 1 < rings.length) await win.locator('.mj-primary').click();
      else await expect(win).toContainText('Has fet els 140 nivells!');
    }
  });
}

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 800]]) {
  test(`la rotllana i els controls hi caben a ${width}×${height}`, async ({ page }) => {
    // Amb més fitxes, la rotllana és més ampla i les fitxes, més petites.
    const id = rings.findIndex(ring => ring.length === Math.max(...rings.map(r => r.length)));
    await page.setViewportSize({ width, height });
    await startLevel(page, 'remisardana', id);
    await expect(page.locator('.rj-board')).toBeVisible();
    for (const target of ['.rj-board', '.rj .mj-controls']) {
      const box = (await page.locator(target).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
    const frame = (await page.locator('.rj-board').boundingBox())!;
    const tiles = await page.locator('.sa-tile').evaluateAll(all => all.map(t => t.getBoundingClientRect().toJSON()));
    for (const box of tiles) {
      expect(box.x).toBeGreaterThanOrEqual(frame.x);
      expect(box.right).toBeLessThanOrEqual(frame.x + frame.width);
      expect(box.y).toBeGreaterThanOrEqual(frame.y);
      expect(box.bottom).toBeLessThanOrEqual(frame.y + frame.height);
      // Prou grosses per tocar-les i llegir-les.
      expect(box.width).toBeGreaterThan(28);
    }
  });
}
