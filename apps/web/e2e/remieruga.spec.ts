import { expect, test, type Page } from '@playwright/test';
import { playNext, startLevel } from './nivells';
import levels from '../src/remieruga/levels';
import { begin, canBite, canFinish, decode, explore, isDone, replay, solve, wayTo, type Level, type State } from '../src/remieruga/puzzle';

const all = levels.map(decode);
const count = (level: Level) => level.cells.filter(tile => tile > 0).length;
const biggest = all.findIndex(level => level.cells.length === Math.max(...all.map(l => l.cells.length)) && count(level) === Math.max(...all.map(count)));
const message = (page: Page) => page.locator('.rj-message');
const solution = (level: Level) => solve(level, begin(level)).way!;
const ways = { [-1]: 'ArrowLeft', 1: 'ArrowRight' } as Record<number, string>;
const keyFor = (level: Level, from: number, to: number) => to - from === level.cols ? 'ArrowDown' : from - to === level.cols ? 'ArrowUp' : ways[to - from];

/** El centre d'una casella. */
const center = (page: Page, level: Level, cell: number) => page.locator('.re-board').evaluate((board, [col, row, cols, rows]) => {
  const box = board.getBoundingClientRect();
  return { x: box.x + (col + .5) * box.width / cols, y: box.y + (row + .5) * box.height / rows };
}, [cell % level.cols, Math.floor(cell / level.cols), level.cols, level.cells.length / level.cols]);
async function tap(page: Page, level: Level, cell: number) {
  const { x, y } = await center(page, level, cell);
  await page.mouse.click(x, y);
}
/** El que es veu quan l'eruga ja no es mou: el cap, les fitxes que porta per ordre i les del tauler. */
const seen = (page: Page) => page.locator('.re-board').evaluate(board => {
  const tiles = [...board.querySelectorAll<HTMLElement>('.re-tile:not([data-gone])')];
  const numbers = (list: HTMLElement[]) => list.map(t => Number(t.dataset.tile));
  return {
    still: board.hasAttribute('data-still'), head: Number(board.querySelector<HTMLElement>('.re-head')!.dataset.cell),
    body: numbers(tiles.filter(t => t.hasAttribute('data-eaten')).sort((a, b) => parseInt(a.ariaLabel!.split('a l’eruga, ')[1]) - parseInt(b.ariaLabel!.split('a l’eruga, ')[1]))),
    left: numbers(tiles.filter(t => !t.hasAttribute('data-eaten'))).sort((a, b) => a - b),
  };
});
const shape = ({ path, body, left }: State) => ({ still: true, head: path[0], body: [...body], left: left.filter(t => t).sort((a, b) => a - b) });
const showing = (page: Page, state: State) => expect.poll(() => seen(page)).toEqual(shape(state));
/** Toca les caselles d'una en una. */
async function walk(page: Page, level: Level, route: readonly number[]) {
  for (const cell of route) await tap(page, level, cell);
}

/** El camí més curt fins a una posició que compleix la condició. */
function find(level: Level, wanted: (state: State) => boolean) {
  const queue = [{ state: begin(level), route: [] as number[] }];
  for (const { state, route } of queue) {
    if (wanted(state)) return route;
    if (queue.length < 2000 && canFinish(state.body, state.left)) queue.push(...explore(level, state).bites.map(bite => ({ state: bite.state, route: [...route, ...bite.way] })));
  }
  return null;
}
const eaten = (level: Level, state: State) => count(level) - state.left.filter(tile => tile).length;
/** Tres mossos, i l'últim fa que les altres fitxes ja no es puguin repartir. */
const unshared = (level: Level) => find(level, state => eaten(level, state) === 3 && !canFinish(state.body, state.left));
const locked = (level: Level) => find(level, state => !isDone(state) && canFinish(state.body, state.left) && !canBite(level, state));
const lost = all.findIndex((level, i) => i > 9 && unshared(level));
const shut = all.findIndex(level => locked(level));

test('es menja totes les fitxes, enllaça amb el següent nivell i només puntua al perfil', async ({ page }) => {
  await page.goto('./');
  await page.locator('.home-more summary').click();
  await page.locator('.home-more').getByRole('button', { name: 'RemiEruga' }).click();
  await playNext(page);
  await expect(page.locator('.re-tile')).toHaveCount(count(all[0]));
  // Sense res per desfer, el retrocés no ha de comptar com un pas enrere.
  await page.keyboard.press('Backspace');
  await walk(page, all[0], solution(all[0]));
  await expect(page.locator('.re-head')).toHaveAttribute('data-done');
  const win = page.getByRole('dialog', { name: 'Ja és papallona!' });
  await expect(win.getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
  await expect(win.locator('.mj-strip [data-fresh]')).toHaveText('1✓');
  await win.getByRole('button', { name: 'Juga el 2' }).click();
  await expect(page.locator('.mj-level')).toContainText('Nivell 2');
  await walk(page, all[1], solution(all[1]));
  await win.getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-eruga')).toContainText('2 de 140');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.locator('.journey-games summary').filter({ hasText: 'RemiEruga' })).toContainText('2 de 140 nivells');
  await page.goto('./remieruga/');
  await expect(page.locator('.mj-map [data-state="now"]')).toHaveText('3');
  await playNext(page);
  await expect(page.locator('.mj-level')).toContainText('Nivell 3');
});

test('avisa quan les fitxes ja no es poden repartir, desa la partida i es pot desfer mos a mos', async ({ page }) => {
  const level = all[lost], route = unshared(level)!;
  // «Desfés» i la pista bateguen, i Playwright esperaria que s’aturessin.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remieruga', lost);
  await walk(page, level, route);
  await expect(message(page)).toContainText('ja no es poden repartir');
  await page.reload();
  await playNext(page);
  await expect(message(page)).toContainText('ja no es poden repartir');
  await showing(page, replay(level, route));
  // El primer «Desfés» torna just després del mos d'abans.
  const start = begin(level);
  const before = route.map((_, i) => i).filter(i => i && replay(level, route.slice(0, i - 1)).left[route[i - 1]]).pop() ?? 0;
  await page.getByRole('button', { name: 'Desfés' }).click();
  await showing(page, replay(level, route.slice(0, before)));
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await showing(page, start);
  await walk(page, level, solution(level));
  await expect(page.locator('.mj-win').getByRole('img', { name: '2 estrelles de 3' })).toBeVisible();
});

test('avisa quan l’eruga ja no arriba a cap fitxa', async ({ page }) => {
  const level = all[shut], route = locked(level)!;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remieruga', shut);
  await walk(page, level, route);
  await expect(message(page)).toContainText('ja no arriba a cap fitxa');
  await expect(page.locator('.re-head')).toHaveAttribute('data-sad');
  const state = replay(level, route), out = state.left.findIndex(tile => tile);
  await tap(page, level, out);
  await expect(message(page)).toContainText('no arriba a aquesta fitxa');
  await showing(page, state);
});

test('la pista marca el camí fins al mos següent, i torna enrere quan ja no hi ha sortida', async ({ page }) => {
  const level = all[lost], route = unshared(level)!;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remieruga', lost);
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText(/^Ves a buscar el/);
  const way = solution(level), bite = way.findIndex(to => level.cells[to] > 0);
  await expect(page.locator('.re-grass[data-way]')).toHaveCount(new Set(way.slice(0, bite)).size);
  await expect(page.locator('.re-tile[data-tip]')).toHaveAttribute('data-tile', String(level.cells[way[bite]]));
  // Tocar la fitxa marcada hi va pel camí de la pista.
  await tap(page, level, way[bite]);
  await showing(page, replay(level, way.slice(0, bite + 1)));
  await expect(page.locator('.re-tile[data-tip]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await walk(page, level, route);
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText('l’últim punt bo');
  let good = route.length;
  while (!solve(level, replay(level, route.slice(0, good))).way) good--;
  await showing(page, replay(level, route.slice(0, good)));
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText(/^Ves a buscar el/);
});

test('es pot arrossegar pel camí que es vulgui, i també es juga amb el teclat', async ({ page }) => {
  const id = 40, level = all[id], route = solution(level);
  await startLevel(page, 'remieruga', id);
  // Un sol gest pot fer més d'un mos.
  const part = route.slice(0, route.findIndex((_, i) => replay(level, route.slice(0, i + 1)).body.length === 2) + 1);
  const from = await center(page, level, level.start);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (const cell of part) {
    const { x, y } = await center(page, level, cell);
    await page.mouse.move(x, y, { steps: 4 });
  }
  // Un bolet, el seu cos o fora del tauler no la mouen.
  await page.mouse.move(1, 1, { steps: 2 });
  await page.mouse.up();
  const body = replay(level, part);
  expect((await seen(page)).body).toEqual([...body.body]);
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await showing(page, begin(level));
  let at = level.start;
  for (const cell of part) {
    await page.keyboard.press(keyFor(level, at, cell));
    at = cell;
  }
  await showing(page, body);
  await page.keyboard.press('Backspace');
  await expect.poll(async () => (await seen(page)).body.length).toBe(1);
  // Contra la vora o un bolet no es mou, i ho diu.
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await showing(page, begin(level));
  const { cols, cells, start } = level;
  const blocked = Object.entries({ ArrowUp: start - cols, ArrowDown: start + cols, ArrowLeft: start % cols ? start - 1 : -1, ArrowRight: start % cols < cols - 1 ? start + 1 : -1 })
    .find(([, to]) => to < 0 || to >= cells.length || cells[to] < 0);
  if (blocked) {
    await page.keyboard.press(blocked[0]);
    await expect(message(page)).toContainText('L’eruga no pot');
    await showing(page, begin(level));
  }
  // Amb el tabulador s'arriba a les fitxes, i la tecla d'espai hi porta l'eruga.
  const near = cells.findIndex((tile, cell) => tile > 0 && wayTo(level, begin(level), cell));
  await page.locator(`.re-tile[data-tile="${cells[near]}"]`).focus();
  await page.keyboard.press('Space');
  await showing(page, replay(level, wayTo(level, begin(level), near)!));
});

test('un gest ràpid no es salta cap casella', async ({ page }) => {
  // Tres caselles buides en línia recta des del cap.
  const lines = all.flatMap((level, id) => [1, -1, level.cols, -level.cols].map(way => ({ id, level, cells: [1, 2, 3].map(i => level.start + way * i) })))
    .filter(({ level, cells }) => cells.every(cell => level.cells[cell] === 0) && wayTo(level, begin(level), cells[2])?.length === 3);
  const { id, level, cells } = lines[0];
  await startLevel(page, 'remieruga', id);
  const from = await center(page, level, level.start), to = await center(page, level, cells[2]);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y);
  await page.mouse.up();
  await showing(page, replay(level, cells));
});

test('en diagonal passa per la casella buida del costat', async ({ page }) => {
  const corner = all.findIndex(({ cols, start, cells }) => start % cols < cols - 1 && cells[start + cols + 1] === 0 && (cells[start + 1] === 0) !== (cells[start + cols] === 0));
  const level = all[corner], { start, cols, cells } = level, target = start + cols + 1;
  await startLevel(page, 'remieruga', corner);
  const from = await center(page, level, start), to = await center(page, level, target);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y);
  await page.mouse.up();
  await showing(page, replay(level, [cells[start + 1] === 0 ? start + 1 : start + cols, target]));
});

test('tocar una fitxa hi va pel camí més curt, i les voltes sense menjar no s’acumulen', async ({ page }) => {
  const id = all.findIndex(level => level.cells.some((tile, cell) => tile > 0 && (wayTo(level, begin(level), cell)?.length ?? 0) > 3));
  const level = all[id], start = begin(level);
  const far = level.cells.findIndex((tile, cell) => tile > 0 && (wayTo(level, start, cell)?.length ?? 0) > 3), way = wayTo(level, start, far)!;
  await startLevel(page, 'remieruga', id);
  await tap(page, level, way[0]);
  await showing(page, replay(level, way.slice(0, 1)));
  await tap(page, level, level.start);
  await showing(page, start);
  // Ha tornat on era: no hi ha res per desfer.
  await expect(page.getByRole('button', { name: 'Desfés' })).toBeDisabled();
  await tap(page, level, far);
  await showing(page, replay(level, way));
  await expect(page.locator('.re-tile[data-eaten]')).toHaveCount(1);
});

test('jugant de pressa no es perd cap toc', async ({ page }) => {
  await startLevel(page, 'remieruga', biggest);
  const level = all[biggest];
  const box = (await page.locator('.re-board').boundingBox())!, size = box.width / level.cols;
  // Sense esperar que l'eruga s'aturi.
  for (const cell of solution(level)) await page.mouse.click(box.x + (cell % level.cols + .5) * size, box.y + (Math.floor(cell / level.cols) + .5) * size);
  await expect(page.locator('.mj-win').getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
});

// Repartits en blocs perquè es puguin resoldre en paral·lel.
for (let first = 0; first < all.length; first += 20) {
  test(`els nivells del ${first + 1} al ${first + 20} es poden completar al navegador`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startLevel(page, 'remieruga', first);
    for (let id = first; id < first + 20; id++) {
      await expect(page.locator('.mj-level')).toHaveText('Nivell ' + (id + 1));
      const level = all[id], route = solution(level);
      await page.evaluate(async keys => {
        for (const key of keys) {
          document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
          await new Promise(resolve => setTimeout(resolve));
        }
      }, route.map((to, i) => keyFor(level, i ? route[i - 1] : level.start, to)));
      const win = page.locator('.mj-win');
      await expect(win).toBeVisible();
      if (id + 1 < all.length) await win.locator('.mj-primary').click();
      else await expect(win).toContainText('Has fet els 140 nivells!');
    }
  });
}

for (const [width, height] of [[320, 568], [390, 664], [390, 844], [844, 390], [1280, 800]]) {
  test(`el jardí i els controls hi caben a ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await startLevel(page, 'remieruga', biggest);
    await expect(page.locator('.rj-board')).toBeVisible();
    for (const target of ['.rj-board', '.rj .mj-controls']) {
      const box = (await page.locator(target).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
    // Prou grosses per tocar-les i llegir-les.
    expect((await page.locator('.re-tile').first().boundingBox())!.width).toBeGreaterThan(41);
  });
}
