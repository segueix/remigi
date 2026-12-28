import { expect, test, type Page } from '@playwright/test';
import { playNext, startLevel } from './nivells';
import levels from '../src/remihort/levels';
import { canFinish, canSow, decode, isDone, isRipe, moves, replay, scatter, solve, sow, type Beds } from '../src/remihort/puzzle';

const all = levels.map(decode);
const count = (beds: Beds) => beds.flat().length;
const biggest = all.findIndex(beds => beds.length === 8 && count(beds) === Math.max(...all.map(count)));
const message = (page: Page) => page.locator('.rj-message');
const solution = (beds: Beds) => solve(beds).way!;

/** El mig d'un solc a la pantalla. L'hort fa 100 d'ample per 97 d'alt. */
async function middle(page: Page, beds: Beds, at: number) {
  const box = (await page.locator('.rh-board').boundingBox())!;
  return { x: box.x + box.width * (at + .5) / beds.length, y: box.y + box.height * .4 };
}
async function tap(page: Page, beds: Beds, at: number) {
  const { x, y } = await middle(page, beds, at);
  await page.mouse.click(x, y);
}
async function play(page: Page, beds: Beds, way: readonly number[]) {
  for (const at of way) await tap(page, beds, at);
}
/** Les fitxes de cada solc, de baix a dalt, segons on es dibuixen, i les de la caixa. */
const seen = (page: Page, columns: number) => page.locator('.rh-board').evaluate((board, columns) => {
  const box = board.getBoundingClientRect(), beds: { tile: number; y: number }[][] = Array.from({ length: columns }, () => []);
  let picked = 0;
  for (const tile of board.querySelectorAll<HTMLElement>('.rh-tile')) {
    const { x, y, width } = tile.getBoundingClientRect();
    if (tile.dataset.picked !== undefined) picked++;
    else beds[Math.floor((x + width / 2 - box.x) / box.width * columns)].push({ tile: Number(tile.dataset.tile), y });
  }
  return { beds: beds.map(bed => bed.sort((a, b) => b.y - a.y).map(({ tile }) => tile)), picked };
}, columns);
const showing = (page: Page, level: Beds, beds: Beds) =>
  expect.poll(() => seen(page, level.length)).toEqual({ beds, picked: count(level) - count(beds) });

/** La partida més curta que arriba a una situació que compleix la condició. */
function find(level: Beds, wanted: (beds: Beds, way: number[]) => boolean) {
  const queue = [{ beds: level, way: [] as number[] }];
  for (const { beds, way } of queue) {
    if (wanted(beds, way)) return way;
    if (queue.length < 3000) queue.push(...moves(beds).map(at => ({ beds: sow(beds, at)!, way: [...way, at] })));
  }
  return null;
}
const unshared = (level: Beds) => find(level, (beds, way) => way.length > 2 && count(beds) < count(level) && moves(beds).length > 0 && !canFinish(beds));
const blocked = (level: Beds) => find(level, beds => !isDone(beds) && !moves(beds).length);
const lost = all.findIndex((level, i) => i > 9 && unshared(level));

test('cull totes les fitxes, enllaça amb el següent nivell i només puntua al perfil', async ({ page }) => {
  await page.goto('./');
  await page.locator('.home-more summary').click();
  await page.locator('.home-more').getByRole('button', { name: 'RemiHort' }).click();
  await playNext(page);
  await showing(page, all[0], all[0]);
  // Sense res per desfer, el retrocés no ha de comptar com un pas enrere.
  await page.keyboard.press('Backspace');
  await play(page, all[0], solution(all[0]));
  const win = page.getByRole('dialog', { name: 'Tot collit!' });
  await expect(win.getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
  await expect(win.locator('.mj-strip [data-fresh]')).toHaveText('1✓');
  await win.getByRole('button', { name: 'Juga el 2' }).click();
  await expect(page.locator('.mj-level')).toContainText('Nivell 2');
  await play(page, all[1], solution(all[1]));
  await win.getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-hort')).toContainText('2 de 140');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.locator('.journey-games summary').filter({ hasText: 'RemiHort' })).toContainText('2 de 140 nivells');
  await page.goto('./remihort/');
  await expect(page.locator('.mj-map [data-state="now"]')).toHaveText('3');
  await playNext(page);
  await expect(page.locator('.mj-level')).toContainText('Nivell 3');
});

test('avisa quan les fitxes ja no es poden repartir, desa la partida i es pot desfer', async ({ page }) => {
  const level = all[lost], way = unshared(level)!;
  // «Desfés» i la pista bateguen, i Playwright esperaria que s’aturessin.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remihort', lost);
  await play(page, level, way);
  await expect(message(page)).toContainText('ja no es poden collir totes');
  await page.reload();
  await playNext(page);
  await expect(message(page)).toContainText('ja no es poden collir totes');
  await showing(page, level, replay(level, way));
  await page.getByRole('button', { name: 'Desfés' }).click();
  await showing(page, level, replay(level, way.slice(0, -1)));
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await showing(page, level, level);
  await play(page, level, solution(level));
  await expect(page.locator('.mj-win').getByRole('img', { name: '2 estrelles de 3' })).toBeVisible();
});

test('avisa quan no es pot sembrar cap solc i diu per què', async ({ page }) => {
  const id = all.findIndex(level => blocked(level)), level = all[id], way = blocked(level)!, end = replay(level, way);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remihort', id);
  await play(page, level, way);
  await expect(message(page)).toContainText('Ja no es pot sembrar cap solc');
  await tap(page, level, end.findIndex(bed => !bed.length));
  await expect(message(page)).toContainText('Aquest solc és buit');
  if (end[end.length - 1].length) {
    await tap(page, level, end.length - 1);
    await expect(message(page)).toContainText('Des de l’últim solc ja no es pot sembrar');
  }
  await showing(page, level, end);
  await expect(page.locator('.rh-bed[data-open]')).toHaveCount(0);
});

test('un solc amb massa fitxes no se sembra', async ({ page }) => {
  const id = all.findIndex(level => level.some((bed, at) => at < level.length - 1 && bed.length > 1 && !canSow(level, at))), level = all[id];
  const at = level.findIndex((bed, i) => i < level.length - 1 && bed.length > 1 && !canSow(level, i));
  await startLevel(page, 'remihort', id);
  await tap(page, level, at);
  await expect(message(page)).toContainText(`Hi ha ${level[at].length} fitxes i a la dreta només`);
  await showing(page, level, level);
  await expect(page.getByRole('button', { name: 'Desfés' })).toBeDisabled();
});

test('la pista marca el solc, i torna enrere quan ja no hi ha sortida', async ({ page }) => {
  const level = all[lost], way = unshared(level)!;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remihort', lost);
  let beds = level;
  for (let i = 0; i < 5; i++) {
    const [at] = solution(beds);
    await page.getByRole('button', { name: 'Pista' }).click();
    await expect(message(page)).toContainText('Sembra el solc marcat');
    await expect(page.locator('.rh-bed[data-tip]')).toHaveAttribute('data-bed', String(at));
    // I ensenya on cauran.
    await expect(page.locator('.rh-ghost')).toHaveCount(beds[at].length);
    await tap(page, level, at);
    beds = sow(beds, at)!;
  }
  await showing(page, level, beds);
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await play(page, level, way);
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText('l’últim punt bo');
  let last = way.length;
  while (!solve(replay(level, way.slice(0, last))).way) last--;
  await showing(page, level, replay(level, way.slice(0, last)));
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText('Sembra el solc marcat');
});

test('mentre es prem un solc es veu on cauran les fitxes, i fora de l’hort no se sembra', async ({ page }) => {
  const id = 40, level = all[id], open = moves(level), first = open[0], other = open[open.length - 1];
  await startLevel(page, 'remihort', id);
  const a = await middle(page, level, first), b = await middle(page, level, other);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await expect(page.locator('.rh-ghost')).toHaveText(level[first].map(tile => String(tile % 10)));
  await expect(page.locator('.rh-bed[data-aim]')).toHaveAttribute('data-bed', String(first));
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await expect(page.locator('.rh-ghost')).toHaveText(level[other].map(tile => String(tile % 10)));
  await page.mouse.move(b.x, 2, { steps: 4 });
  await expect(page.locator('.rh-ghost')).toHaveCount(0);
  await page.mouse.up();
  await showing(page, level, level);
  // Un segon solc premut amb el ratolí també s'ha de veure, encara que el primer perdi el focus.
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y);
  await page.mouse.up();
  await showing(page, level, sow(level, other)!);
  const next = sow(level, other)!, at = moves(next)[0], c = await middle(page, level, at);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.waitForTimeout(80);
  await expect(page.locator('.rh-ghost')).toHaveCount(next[at].length);
  await page.mouse.up();
  await showing(page, level, sow(next, at)!);
});

test('marca el solc que es collirà, i la collita va a la caixa', async ({ page }) => {
  const level = all[0], way = solution(level);
  const last = way.findIndex((_, i) => count(replay(level, way.slice(0, i + 1))) < count(level));
  const before = replay(level, way.slice(0, last)), after = sow(before, way[last])!;
  await startLevel(page, 'remihort', 0);
  await play(page, level, way.slice(0, last));
  await showing(page, level, before);
  const { x, y } = await middle(page, level, way[last]);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(page.locator('.rh-bed[data-ripe]')).toHaveCount(scatter(before, way[last]).filter(isRipe).length);
  await page.mouse.up();
  await expect(page.locator('.rh-tile[data-picked]')).toHaveCount(count(level) - count(after));
  await showing(page, level, after);
});

test('es pot jugar amb el teclat', async ({ page }) => {
  const level = all[20], [at] = moves(level);
  await startLevel(page, 'remihort', 20);
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.rh-bed').last()).toBeFocused();
  for (let i = 0; i <= at; i++) await page.keyboard.press('ArrowRight');
  await expect(page.locator(`.rh-bed[data-bed="${at}"]`)).toBeFocused();
  await expect(page.locator('.rh-ghost')).toHaveCount(level[at].length);
  await page.keyboard.press('Space');
  await showing(page, level, sow(level, at)!);
  await page.keyboard.press('Backspace');
  await showing(page, level, level);
  await page.keyboard.press(String(at + 1));
  await showing(page, level, sow(level, at)!);
  await expect(page.locator(`.rh-bed[data-bed="${at}"]`)).toHaveAttribute('aria-label', /buit/);
});

test('jugant de pressa no es perd cap toc', async ({ page }) => {
  await startLevel(page, 'remihort', biggest);
  const level = all[biggest], box = (await page.locator('.rh-board').boundingBox())!;
  // Sense esperar que les fitxes s'aturin.
  for (const at of solution(level)) await page.mouse.click(box.x + box.width * (at + .5) / level.length, box.y + box.height * .4);
  await expect(page.locator('.mj-win').getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
});

// Repartits en blocs perquè es puguin resoldre en paral·lel.
for (let first = 0; first < all.length; first += 20) {
  test(`els nivells del ${first + 1} al ${first + 20} es poden completar al navegador`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startLevel(page, 'remihort', first);
    for (let id = first; id < first + 20; id++) {
      await expect(page.locator('.mj-level')).toHaveText('Nivell ' + (id + 1));
      await page.evaluate(async way => {
        for (const at of way) {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: String(at + 1), bubbles: true }));
          await new Promise(resolve => setTimeout(resolve));
        }
      }, solution(all[id]));
      const win = page.locator('.mj-win');
      await expect(win).toBeVisible();
      if (id + 1 < all.length) await win.locator('.mj-primary').click();
      else await expect(win).toContainText('Has fet els 140 nivells!');
    }
  });
}

for (const [width, height] of [[320, 568], [390, 664], [390, 844], [844, 390], [1280, 800]]) {
  test(`l’hort i els controls hi caben a ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await startLevel(page, 'remihort', biggest);
    const board = page.locator('.rj-board');
    await expect(board).toBeVisible();
    for (const target of ['.rj-board', '.rj .mj-controls']) {
      const box = (await page.locator(target).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
    const garden = (await board.boundingBox())!;
    for (const tile of await page.locator('.rh-tile').all()) {
      const box = (await tile.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(garden.x);
      expect(box.x + box.width).toBeLessThanOrEqual(garden.x + garden.width);
      expect(box.width).toBeGreaterThan(25);
    }
    expect((await page.locator('.rh-bed').first().boundingBox())!.width).toBeGreaterThan(28);
    // Encara que s'ajuntin moltes fitxes en un solc, totes s'hi han de veure.
    const level = all[biggest];
    for (let beds = level; moves(beds).length;) {
      const at = moves(beds).at(-1)!;
      await page.keyboard.press(String(at + 1));
      beds = sow(beds, at)!;
    }
    await expect(message(page)).toContainText('Ja no es pot sembrar cap solc');
    await page.waitForTimeout(700);
    for (const tile of await page.locator('.rh-tile').all()) {
      const box = (await tile.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(garden.y);
      expect(box.y + box.height).toBeLessThanOrEqual(garden.y + garden.height);
    }
  });
}
