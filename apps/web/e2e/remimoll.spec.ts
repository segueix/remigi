import { expect, test, type Page } from '@playwright/test';
import { playNext, startLevel } from './nivells';
import levels from '../src/remimoll/levels';
import { begin, canFinish, decode, DOCK, isDone, moves, replay, shipAt, solve, step, type Level, type Move, type State } from '../src/remimoll/puzzle';

const all = levels.map(decode);
const biggest = all.findIndex(level => level.queue.length === Math.max(...all.map(l => l.queue.length)));
const message = (page: Page) => page.locator('.rj-message');
const solution = (level: Level) => solve(level, begin(level)).way!;
const front = [11, 64], yard = [50, 82], quay = [92, 64];
const berth = (n: number) => [38 + 17.5 * n, 64];
const ship = (level: Level, mooring: number) => [100 / level.moorings * (mooring + .5), 34];

/** Un punt del port, que fa 100 d'ample per 97 d'alt. */
async function point(page: Page, [x, y]: number[]) {
  const box = (await page.locator('.rm-board').boundingBox())!;
  return { x: box.x + x / 100 * box.width, y: box.y + y / 97 * box.height };
}
async function tap(page: Page, place: number[]) {
  const { x, y } = await point(page, place);
  await page.mouse.click(x, y);
}
/** Els llocs que cal tocar per fer un moviment. */
const touches = (level: Level, state: State, { tile, to }: Move) =>
  [...state.dock.includes(tile) ? [berth(state.dock.indexOf(tile))] : [], to === DOCK ? quay : ship(level, to)];
async function play(page: Page, level: Level, way: readonly Move[], from = begin(level)) {
  let state = from;
  for (const move of way) {
    for (const place of touches(level, state, move)) await tap(page, place);
    state = step(level, state, move)!;
  }
}
/** La fitxa que arriba, les que hi ha al moll i les carregades. */
const seen = (page: Page) => page.locator('.rm-board').evaluate(board => {
  const at = (place: string) => [...board.querySelectorAll<HTMLElement>(`.rm-tile[data-place="${place}"]`)].map(tile => Number(tile.dataset.tile)).sort((a, b) => a - b);
  return { front: at('front'), dock: at('dock'), loaded: at('ship') };
});
const sorted = (tiles: readonly number[]) => [...tiles].sort((a, b) => a - b);
const showing = (page: Page, level: Level, state: State) => expect.poll(() => seen(page)).toEqual({
  front: level.queue.slice(state.next, state.next + 1), dock: sorted(state.dock.filter(tile => tile)), loaded: sorted(state.cargo.flat()),
});

/** La partida més curta que arriba a una situació que compleix la condició. */
function find(level: Level, wanted: (state: State) => boolean) {
  const queue = [{ state: begin(level), way: [] as Move[] }];
  for (const { state, way } of queue) {
    if (wanted(state)) return way;
    if (queue.length < 3000) queue.push(...moves(level, state).map(move => ({ state: step(level, state, move)!, way: [...way, move] })));
  }
  return null;
}
const unshared = (level: Level) => find(level, state => state.next > 2 && moves(level, state).length > 0 && !canFinish(level, state));
const blocked = (level: Level) => find(level, state => !isDone(level, state) && !moves(level, state).length);
const lost = all.findIndex((level, i) => i > 9 && unshared(level));

test('carrega totes les fitxes, enllaça amb el següent nivell i només puntua al perfil', async ({ page }) => {
  await page.goto('./');
  await page.locator('.home-more summary').click();
  await page.locator('.home-more').getByRole('button', { name: 'RemiMoll' }).click();
  await playNext(page);
  await expect(page.locator('.rm-tile')).toHaveCount(all[0].queue.length);
  // Sense res per desfer, el retrocés no ha de comptar com un pas enrere.
  await page.keyboard.press('Backspace');
  await play(page, all[0], solution(all[0]));
  const win = page.getByRole('dialog', { name: 'Tot carregat!' });
  await expect(win.getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
  await expect(win.locator('.mj-strip [data-fresh]')).toHaveText('1✓');
  await win.getByRole('button', { name: 'Juga el 2' }).click();
  await expect(page.locator('.mj-level')).toContainText('Nivell 2');
  await play(page, all[1], solution(all[1]));
  await win.getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-moll')).toContainText('2 de 140');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.locator('.journey-games summary').filter({ hasText: 'RemiMoll' })).toContainText('2 de 140 nivells');
  await page.goto('./remimoll/');
  await expect(page.locator('.mj-map [data-state="now"]')).toHaveText('3');
  await playNext(page);
  await expect(page.locator('.mj-level')).toContainText('Nivell 3');
});

test('avisa quan les fitxes ja no poden omplir els vaixells, desa la partida i es pot desfer', async ({ page }) => {
  const level = all[lost], way = unshared(level)!;
  // «Desfés» i la pista bateguen, i Playwright esperaria que s’aturessin.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remimoll', lost);
  await play(page, level, way);
  await expect(message(page)).toContainText('ja no es poden omplir tots els vaixells');
  await page.reload();
  await playNext(page);
  await expect(message(page)).toContainText('ja no es poden omplir tots els vaixells');
  await showing(page, level, replay(level, way));
  await page.getByRole('button', { name: 'Desfés' }).click();
  await showing(page, level, replay(level, way.slice(0, -1)));
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await showing(page, level, begin(level));
  await play(page, level, solution(level));
  await expect(page.locator('.mj-win').getByRole('img', { name: '2 estrelles de 3' })).toBeVisible();
});

test('avisa quan no queda lloc per a cap fitxa', async ({ page }) => {
  const id = all.findIndex(level => blocked(level)), level = all[id], way = blocked(level)!;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remimoll', id);
  await play(page, level, way);
  await expect(message(page)).toContainText('No queda lloc per a cap fitxa');
  const state = replay(level, way);
  await tap(page, quay);
  await expect(message(page)).toContainText('El moll és ple');
  await tap(page, ship(level, 0));
  await expect(message(page)).toContainText('no faria cap grup ni escala');
  await showing(page, level, state);
});

test('la pista marca la fitxa i on va, i torna enrere quan ja no hi ha sortida', async ({ page }) => {
  const level = all[lost], way = unshared(level)!, good = solution(level);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remimoll', lost);
  let state = begin(level);
  // Tota la partida amb pistes: cadascuna deixa triada la fitxa que toca.
  for (let left = 0; !isDone(level, state); left++) {
    const [move] = solve(level, state).way!;
    await page.getByRole('button', { name: 'Pista' }).click();
    await expect(message(page)).toContainText(move.to === DOCK ? /^Deixa el .* al moll/ : /^Carrega el .* al vaixell marcat/);
    await expect(page.locator('.rm-tile[data-tip]')).toHaveAttribute('data-tile', String(move.tile));
    if (move.to === DOCK) await expect(page.locator('.rm-dock')).toHaveAttribute('data-tip');
    else await expect(page.locator('.rm-ship[data-tip]')).toHaveAttribute('data-ship', String(shipAt(level, state, move.to)));
    await tap(page, move.to === DOCK ? quay : ship(level, move.to));
    state = step(level, state, move)!;
    if (left === 4) break;
  }
  await showing(page, level, replay(level, good.slice(0, 5)));
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await play(page, level, way);
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText('l’últim punt bo');
  let last = way.length;
  while (!solve(level, replay(level, way.slice(0, last))).way) last--;
  await showing(page, level, replay(level, way.slice(0, last)));
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText(/^(Carrega|Deixa) el/);
});

test('es pot arrossegar, triar una fitxa del moll i jugar amb el teclat', async ({ page }) => {
  const id = 40, level = all[id], [first, second] = level.queue;
  await startLevel(page, 'remimoll', id);
  const drag = async (from: number[], to: number[]) => {
    const a = await point(page, from), b = await point(page, to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 3 });
    await expect(page.locator('.rm-tile[data-held]')).toHaveCount(1);
    await page.mouse.move(b.x, b.y, { steps: 3 });
    await page.mouse.up();
    await expect(page.locator('.rm-tile[data-held]')).toHaveCount(0);
  };
  await drag(front, berth(0));
  let state = replay(level, [{ tile: first, to: DOCK }]);
  await showing(page, level, state);
  // Deixar-la a la cua o fora del port no fa res.
  await drag(berth(0), yard);
  await drag(front, [50, -20]);
  await showing(page, level, state);
  await drag(berth(0), ship(level, 1));
  state = step(level, state, { tile: first, to: 1 })!;
  await showing(page, level, state);
  await expect(page.locator('.rm-ship[data-ship="1"]')).toHaveAttribute('aria-label', /porta/);
  // Amb una del moll triada, el vaixell rep aquella i no la que arriba.
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await tap(page, quay);
  await tap(page, berth(0));
  await expect(page.locator('.rm-tile[data-active]')).toHaveAttribute('data-tile', String(first));
  // Tornar-la a tocar, o tocar un lloc buit, la deixa on era.
  await tap(page, berth(0));
  await expect(page.locator('.rm-tile[data-active]')).toHaveAttribute('data-tile', String(second));
  await tap(page, berth(0));
  await tap(page, quay);
  await expect(page.locator('.rm-tile[data-active]')).toHaveAttribute('data-tile', String(second));
  await showing(page, level, replay(level, [{ tile: first, to: DOCK }]));
  await tap(page, berth(0));
  await tap(page, ship(level, 0));
  await showing(page, level, replay(level, [{ tile: first, to: DOCK }, { tile: first, to: 0 }]));
  // Les de la cua no es poden triar.
  await tap(page, yard);
  await expect(message(page)).toContainText('Les fitxes surten per ordre');
  // I amb el teclat: la M per al moll, els números per als vaixells i l'espai per triar.
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await showing(page, level, begin(level));
  await expect(page.getByRole('button', { name: 'Desfés' })).toBeDisabled();
  await page.keyboard.press('m');
  await page.locator(`.rm-tile[data-tile="${first}"]`).focus();
  await page.keyboard.press('Space');
  await expect(page.locator('.rm-tile[data-active]')).toHaveAttribute('data-tile', String(first));
  await page.keyboard.press('2');
  await showing(page, level, replay(level, [{ tile: first, to: DOCK }, { tile: first, to: 1 }]));
});

test('quan un vaixell és ple salpa, i el que esperava n’ocupa el lloc', async ({ page }) => {
  const level = all[0], way = solution(level);
  const last = way.findIndex((_, i) => replay(level, way.slice(0, i + 1)).cargo.some((cargo, n) => cargo.length === level.ships[n]));
  const state = replay(level, way.slice(0, last + 1)), full = state.cargo.findIndex((cargo, n) => cargo.length === level.ships[n]);
  await startLevel(page, 'remimoll', 0);
  await play(page, level, way.slice(0, last + 1));
  await expect(page.locator(`.rm-ship[data-ship="${full}"]`)).toHaveAttribute('data-away');
  await expect(page.locator('.rm-tile[data-away]')).toHaveCount(level.ships[full]);
  // El següent ja és a lloc, i no al darrere de tot.
  const next = page.locator(`.rm-ship[data-ship="${shipAt(level, state, way[last].to)}"]`);
  await expect(next).toHaveAttribute('aria-label', /buit/);
  await expect.poll(async () => (await next.boundingBox())!.width).toBeGreaterThan(70);
});

test('jugant de pressa no es perd cap toc', async ({ page }) => {
  await startLevel(page, 'remimoll', biggest);
  const level = all[biggest], box = (await page.locator('.rm-board').boundingBox())!;
  let state = begin(level);
  // Sense esperar que les fitxes ni els vaixells s'aturin.
  for (const move of solution(level)) {
    for (const [x, y] of touches(level, state, move)) await page.mouse.click(box.x + x / 100 * box.width, box.y + y / 97 * box.height);
    state = step(level, state, move)!;
  }
  await expect(page.locator('.mj-win').getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
});

// Repartits en blocs perquè es puguin resoldre en paral·lel.
for (let first = 0; first < all.length; first += 20) {
  test(`els nivells del ${first + 1} al ${first + 20} es poden completar al navegador`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startLevel(page, 'remimoll', first);
    for (let id = first; id < first + 20; id++) {
      await expect(page.locator('.mj-level')).toHaveText('Nivell ' + (id + 1));
      // Els botons, com qui juga amb el teclat.
      await page.evaluate(async way => {
        const pause = () => new Promise(resolve => setTimeout(resolve));
        for (const { tile, to } of way) {
          const button = document.querySelector<HTMLButtonElement>(`.rm-tile[data-tile="${tile}"]`)!;
          if (button.dataset.place === 'dock' && button.dataset.active === undefined) { button.click(); await pause(); }
          document.dispatchEvent(new KeyboardEvent('keydown', { key: to < 0 ? 'm' : String(to + 1), bubbles: true }));
          await pause();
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
  test(`el port i els controls hi caben a ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await startLevel(page, 'remimoll', biggest);
    const board = page.locator('.rj-board');
    await expect(board).toBeVisible();
    for (const target of ['.rj-board', '.rj .mj-controls']) {
      const box = (await page.locator(target).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
    // Tota la cua és dins del port, i es pot llegir i tocar.
    const port = (await board.boundingBox())!;
    for (const tile of await page.locator('.rm-tile').all()) {
      const box = (await tile.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(port.x);
      expect(box.x + box.width).toBeLessThanOrEqual(port.x + port.width);
      expect(box.y + box.height).toBeLessThanOrEqual(port.y + port.height);
      expect(box.width).toBeGreaterThan(20);
    }
    expect((await page.locator('.rm-tile[data-place="front"]').boundingBox())!.width).toBeGreaterThan(36);
    expect((await page.locator('.rm-ship').first().boundingBox())!.width).toBeGreaterThan(70);
  });
}
