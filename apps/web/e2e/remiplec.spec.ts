import { expect, test, type Page } from '@playwright/test';
import { playNext, startLevel } from './nivells';
import levels from '../src/remiplec/levels';
import { canFinish, clashOf, creases, decode, fold, isDone, isSet, landing, moves, press, replay, solve, type Crease, type Sheet } from '../src/remiplec/puzzle';

const all = levels.map(decode);
const count = (sheet: Sheet) => sheet.piles.flat().length;
const biggest = all.findIndex(sheet => sheet.cols === 6 && sheet.rows === 6 && count(sheet) === Math.max(...all.map(count)));
const message = (page: Page) => page.locator('.rj-message');
const solution = (sheet: Sheet) => solve(sheet).way!;

/** On comença el full que queda després d'uns plecs, en caselles de la taula. */
function corner(level: Sheet, way: readonly Crease[]) {
  let sheet = level, x = 0, y = 0;
  for (const crease of way) {
    const { upright, shift } = landing(sheet, crease);
    if (upright) x += shift; else y += shift;
    sheet = fold(sheet, crease)!;
  }
  return { sheet, x, y };
}
/** Un punt de la pantalla damunt d'una ratlla. Al voltant del full hi ha .3 caselles de taula. */
async function spot(page: Page, level: Sheet, way: readonly Crease[], crease: Crease) {
  const box = (await page.locator('.rp-board').boundingBox())!, cell = box.width / (level.cols + .6), { x, y } = corner(level, way);
  return { x: box.x + cell * (.3 + x + (crease > 0 ? crease : .5)), y: box.y + cell * (.3 + y + (crease > 0 ? .5 : -crease)) };
}
async function tap(page: Page, level: Sheet, way: readonly Crease[], crease: Crease) {
  const { x, y } = await spot(page, level, way, crease);
  await page.mouse.click(x, y);
}
/** Fa uns plecs, a partir dels que ja s'han fet. */
async function play(page: Page, level: Sheet, way: readonly Crease[], before: readonly Crease[] = []) {
  for (let i = 0; i < way.length; i++) await tap(page, level, [...before, ...way.slice(0, i)], way[i]);
}
/** Comprova que les fitxes es dibuixen a la casella que toca, i que les que han marxat no es veuen. */
async function showing(page: Page, level: Sheet, way: readonly Crease[]) {
  const { sheet, x, y } = corner(level, way);
  const expected = Object.fromEntries(sheet.piles.flatMap((pile, cell) => pile.map(tile => [tile, `${x + cell % sheet.cols},${y + Math.floor(cell / sheet.cols)}`])));
  await expect.poll(() => page.locator('.rp-board').evaluate((board, cols) => {
    const box = board.getBoundingClientRect(), cell = box.width / (cols + .6);
    return Object.fromEntries([...board.querySelectorAll<HTMLElement>('.rp-tile:not([data-gone])')].map(tile => {
      const { x, y, width, height } = tile.getBoundingClientRect(), at = (v: number) => Math.floor(v / cell - .3);
      return [tile.dataset.tile, `${at(x + width / 2 - box.x)},${at(y + height / 2 - box.y)}`];
    }));
  }, level.cols)).toEqual(expected);
}

/** La partida més curta que arriba a una situació que compleix la condició. */
function find(level: Sheet, wanted: (sheet: Sheet, way: Crease[]) => boolean) {
  const queue = [{ sheet: level, way: [] as Crease[] }];
  for (const { sheet, way } of queue) {
    if (wanted(sheet, way)) return way;
    if (queue.length < 3000) queue.push(...moves(sheet).map(crease => ({ sheet: fold(sheet, crease)!, way: [...way, crease] })));
  }
  return null;
}
const unshared = (level: Sheet) => find(level, (sheet, way) => way.length > 1 && moves(sheet).length > 0 && !canFinish(sheet));
const blocked = (level: Sheet) => find(level, sheet => !isDone(sheet) && !moves(sheet).length);
const lost = all.findIndex((level, i) => i > 9 && unshared(level));

test('plega el full, enllaça amb el següent nivell i només puntua al perfil', async ({ page }) => {
  await page.goto('./');
  await page.locator('.home-more summary').click();
  await page.locator('.home-more').getByRole('button', { name: 'RemiPlec' }).click();
  await playNext(page);
  await showing(page, all[0], []);
  // Sense res per desfer, el retrocés no ha de comptar com un pas enrere.
  await page.keyboard.press('Backspace');
  await play(page, all[0], solution(all[0]));
  const win = page.getByRole('dialog', { name: 'Tot plegat!' });
  await expect(win.getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
  await expect(win.locator('.mj-strip [data-fresh]')).toHaveText('1✓');
  await win.getByRole('button', { name: 'Juga el 2' }).click();
  await expect(page.locator('.mj-level')).toContainText('Nivell 2');
  await play(page, all[1], solution(all[1]));
  await win.getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-plec')).toContainText('2 de 140');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.locator('.journey-games summary').filter({ hasText: 'RemiPlec' })).toContainText('2 de 140 nivells');
  await page.goto('./remiplec/');
  await expect(page.locator('.mj-map [data-state="now"]')).toHaveText('3');
  await playNext(page);
  await expect(page.locator('.mj-level')).toContainText('Nivell 3');
});

test('avisa quan les fitxes ja no es poden repartir, desa la partida i es pot desfer', async ({ page }) => {
  const level = all[lost], way = unshared(level)!;
  // «Desfés» i la pista bateguen, i Playwright esperaria que s’aturessin.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remiplec', lost);
  await play(page, level, way);
  await expect(message(page)).toContainText('ja no poden marxar totes');
  await page.reload();
  await playNext(page);
  await expect(message(page)).toContainText('ja no poden marxar totes');
  await showing(page, level, way);
  await page.getByRole('button', { name: 'Desfés' }).click();
  await showing(page, level, way.slice(0, -1));
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await showing(page, level, []);
  await play(page, level, solution(level));
  await expect(page.locator('.mj-win').getByRole('img', { name: '2 estrelles de 3' })).toBeVisible();
});

test('avisa quan ja no es pot plegar per cap ratlla', async ({ page }) => {
  const id = all.findIndex(level => blocked(level)), level = all[id], way = blocked(level)!;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remiplec', id);
  await play(page, level, way);
  await expect(message(page)).toContainText('Ja no es pot plegar més');
  await expect(page.locator('.rp-crease[data-open]')).toHaveCount(0);
  await showing(page, level, way);
});

test('per una ratlla que barreja fitxes no es plega, i diu quines són', async ({ page }) => {
  const level = all[0], crease = creases(level).find(crease => !fold(level, crease))!;
  await startLevel(page, 'remiplec', 0);
  await tap(page, level, [], crease);
  await expect(message(page)).toContainText('no poden anar junts');
  await expect(page.locator('.rp-tile [data-refused]')).toHaveCount(2);
  await expect(page.locator(`.rp-crease[data-crease="${crease}"]`)).toHaveAttribute('aria-label', /No es pot/);
  await showing(page, level, []);
  await expect(page.getByRole('button', { name: 'Desfés' })).toBeDisabled();
  // Al mig d'una fitxa no se sap quina ratlla es vol.
  const { x, y } = await spot(page, level, [], 1), box = (await page.locator('.rp-board').boundingBox())!;
  await page.mouse.click(x + box.width / (level.cols + .6) / 2, y);
  await expect(message(page)).toContainText('Toca una ratlla, entre dues fileres');
  await showing(page, level, []);
});

test('la pista marca la ratlla, i torna enrere quan ja no hi ha sortida', async ({ page }) => {
  const level = all[lost], way = unshared(level)!, done: Crease[] = [];
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remiplec', lost);
  for (let i = 0; i < 3; i++) {
    const [crease] = solution(replay(level, done));
    await page.getByRole('button', { name: 'Pista' }).click();
    await expect(message(page)).toContainText('Plega per la ratlla marcada');
    await expect(page.locator('.rp-crease[data-tip]')).toHaveAttribute('data-crease', String(crease));
    // I ensenya com quedaria.
    await expect(page.locator('.rp-flap')).toBeVisible();
    await tap(page, level, done, crease);
    done.push(crease);
  }
  await showing(page, level, done);
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await play(page, level, way);
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText('l’últim punt bo');
  let last = way.length;
  while (!solve(replay(level, way.slice(0, last))).way) last--;
  await showing(page, level, way.slice(0, last));
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText('Plega per la ratlla marcada');
});

test('mentre es prem una ratlla es veu com quedaria, i fora del full no es plega', async ({ page }) => {
  const id = 40, level = all[id], open = moves(level), first = open[0], other = open[open.length - 1];
  const falling = (crease: Crease) => {
    const { flap: [from, to], upright } = landing(level, crease);
    return level.piles.flatMap((pile, cell) => { const k = upright ? cell % level.cols : Math.floor(cell / level.cols); return k >= from && k < to ? pile : []; });
  };
  await startLevel(page, 'remiplec', id);
  const a = await spot(page, level, [], first), b = await spot(page, level, [], other);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await expect(page.locator('.rp-ghost')).toHaveCount(falling(first).length);
  await expect(page.locator('.rp-tile[data-flying]')).toHaveCount(falling(first).length);
  await expect(page.locator('.rp-mark[data-ok]')).toHaveCount(press(level, first).piles.filter(isSet).length);
  await expect(page.locator('.rp-crease[data-aim]')).toHaveAttribute('data-crease', String(first));
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await expect(page.locator('.rp-crease[data-aim]')).toHaveAttribute('data-crease', String(other));
  await expect(page.locator('.rp-ghost')).toHaveCount(falling(other).length);
  await page.mouse.move(b.x, 2, { steps: 4 });
  await expect(page.locator('.rp-ghost')).toHaveCount(0);
  await page.mouse.up();
  await showing(page, level, []);
  // Per una ratlla on no es pot, es veu quines caselles barreja.
  const closed = creases(level).find(crease => !fold(level, crease));
  if (closed) {
    const c = await spot(page, level, [], closed);
    await page.mouse.move(c.x, c.y);
    await page.mouse.down();
    await expect(page.locator('.rp-mark:not([data-ok])')).toHaveCount(press(level, closed).piles.filter(clashOf).length);
    await page.mouse.move(b.x, b.y);
  } else {
    await page.mouse.move(b.x, b.y);
    await page.mouse.down();
  }
  await page.mouse.up();
  await showing(page, level, [other]);
});

test('es pot jugar amb el teclat', async ({ page }) => {
  const level = all[20], crease = moves(level).find(crease => crease > 0)!;
  await startLevel(page, 'remiplec', 20);
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('.rp-crease[data-way="h"]').last()).toBeFocused();
  for (let i = 0; i < crease; i++) await page.keyboard.press('ArrowRight');
  await expect(page.locator(`.rp-crease[data-crease="${crease}"]`)).toBeFocused();
  await expect(page.locator('.rp-flap')).toBeVisible();
  await page.keyboard.press('Space');
  await showing(page, level, [crease]);
  // Encara que la ratlla ja no hi sigui, es pot continuar des d'una altra.
  await expect(page.locator('.rp-crease:focus')).toHaveCount(1);
  const [next] = moves(fold(level, crease)!);
  await page.locator(`.rp-crease[data-crease="${next}"]`).focus();
  await page.keyboard.press('Enter');
  await showing(page, level, [crease, next]);
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await showing(page, level, []);
  // Després de provar una ratlla que no es pot plegar, les altres encara ensenyen com quedaria.
  const closed = creases(level).find(crease => !fold(level, crease))!;
  await page.locator(`.rp-crease[data-crease="${closed}"]`).focus();
  await page.keyboard.press('Enter');
  await expect(message(page)).toContainText('no poden anar junts');
  await page.keyboard.press(closed > 0 ? 'ArrowRight' : 'ArrowDown');
  await expect(page.locator('.rp-crease[data-aim]')).toHaveCount(1);
  await expect(page.locator('.rp-crease[data-aim]')).toBeFocused();
});

test('els lectors de pantalla senten què hi ha a cada fila', async ({ page }) => {
  const names = ['blau', 'vermell', 'groc', 'negre'], level = all[0], [first] = level.piles.flat();
  await startLevel(page, 'remiplec', 0);
  await expect(page.locator('.rp-sheet')).toHaveAttribute('aria-label', new RegExp(`Fila 1: .*${first % 10} ${names[Math.floor(first / 10)]}`));
  await expect(page.locator('.rp-sheet')).toHaveAttribute('aria-label', new RegExp(`Fila ${level.rows}: `));
});

test('jugant de pressa no es perd cap toc', async ({ page }) => {
  await startLevel(page, 'remiplec', biggest);
  const level = all[biggest], way = solution(level), points: { x: number; y: number }[] = [];
  for (let i = 0; i < way.length; i++) points.push(await spot(page, level, way.slice(0, i), way[i]));
  // Sense esperar que el full s'aturi.
  for (const { x, y } of points) await page.mouse.click(x, y);
  await expect(page.locator('.mj-win').getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
});

// Repartits en blocs perquè es puguin resoldre en paral·lel.
for (let first = 0; first < all.length; first += 20) {
  test(`els nivells del ${first + 1} al ${first + 20} es poden completar al navegador`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startLevel(page, 'remiplec', first);
    for (let id = first; id < first + 20; id++) {
      await expect(page.locator('.mj-level')).toHaveText('Nivell ' + (id + 1));
      await page.evaluate(async way => {
        for (const crease of way) {
          document.querySelector<HTMLElement>(`.rp-crease[data-crease="${crease}"]`)!.click();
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
  test(`el full i els controls hi caben a ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await startLevel(page, 'remiplec', biggest);
    const board = page.locator('.rj-board');
    await expect(board).toBeVisible();
    for (const target of ['.rj-board', '.rj .mj-controls']) {
      const box = (await page.locator(target).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
    const table = (await board.boundingBox())!, level = all[biggest];
    const inside = async (least: number) => {
      for (const tile of await page.locator('.rp-tile:not([data-gone])').all()) {
        const box = (await tile.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(table.x);
        expect(box.y).toBeGreaterThanOrEqual(table.y);
        expect(box.x + box.width).toBeLessThanOrEqual(table.x + table.width);
        expect(box.y + box.height).toBeLessThanOrEqual(table.y + table.height);
        expect(box.width).toBeGreaterThan(least);
      }
    };
    // Entre dues ratlles hi ha prou espai per encertar-ne una.
    await inside(38);
    // I quan comparteixen casella encara es llegeixen.
    const way = find(level, sheet => sheet.piles.some(pile => pile.length > 2)) ?? find(level, sheet => sheet.piles.some(pile => pile.length > 1))!;
    await play(page, level, way);
    await showing(page, level, way);
    await page.waitForTimeout(400);
    await inside(19);
  });
}
