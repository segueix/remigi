import { expect, test, type Page } from '@playwright/test';
import levels from '../src/remivent/levels';
import { blow, canClear, decode, search, tilesLeft, winds, type Board, type Wind } from '../src/remivent/puzzle';

const boards = levels.map(decode);
const arrows = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
const button = (page: Page, wind: Wind) => page.locator(`.rv-wind[data-wind="${wind}"]`);
const message = (page: Page) => page.locator('.rj-message');
const solution = (board: Board) => search(board).path!;

/** Les fitxes que es veuen, cadascuna amb la seva casella. */
const seen = (page: Page) => page.locator('.rv-tile:not([data-gone])').evaluateAll(all =>
  all.map(t => t.getAttribute('data-tile') + '@' + t.getAttribute('data-cell')).sort());
const expected = (board: Board) => board.flatMap((tile, cell) => tile > 0 ? [tile + '@' + cell] : []).sort();

function solvedUntil(level: number) {
  if (localStorage.getItem('remigi:remivent:progres:v1')) return;
  const best = Object.fromEntries(Array.from({ length: level }, (_, i) =>
    [i, { day: '2026-12-20', level: i, seconds: 9, hints: 0, tiles: 3 }]));
  localStorage.setItem('remigi:remivent:progres:v1', JSON.stringify({ best, days: [], recent: [], current: level }));
}

async function solve(page: Page, level: number) {
  let { board } = boards[level];
  for (const wind of solution(board)) {
    await button(page, wind).click();
    board = blow(board, wind).board;
    await expect.poll(() => seen(page)).toEqual(expected(board));
  }
}

test('neteja el tauler, enllaça amb el següent nivell i només puntua al perfil', async ({ page }) => {
  await page.goto('./');
  await page.locator('.home-more summary').click();
  await page.locator('.home-more').getByRole('button', { name: 'RemiVent' }).click();
  await solve(page, 0);
  const win = page.getByRole('dialog', { name: 'Cel net!' });
  await expect(win).toContainText('Sense pistes · els vents justos');
  await expect(win.getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
  await win.getByRole('button', { name: 'Nivell 2' }).click();
  await expect(page.locator('.mj-level')).toContainText('Nivell 2');
  await solve(page, 1);
  await win.getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-vent')).toContainText('2 de 120');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.locator('.journey-games summary').filter({ hasText: 'RemiVent' })).toContainText('2 de 120 resolts');
  await page.goto('./remivent/');
  await expect(page.locator('.mj-level')).toContainText('Nivell 3');
});

test('desar, desfer i els vents que no mouen res', async ({ page }) => {
  // Un nivell on un vent no mou cap fitxa al començament.
  const id = boards.findIndex(({ board }, i) => i > 9 && winds.some(w => !blow(board, w).moved));
  const { board, shortest } = boards[id];
  const still = winds.find(w => !blow(board, w).moved)!;
  await page.addInitScript(solvedUntil, id);
  await page.goto('./remivent/');
  await button(page, still).click();
  await expect(message(page)).toContainText('Cap fitxa no es pot moure');
  await expect(page.locator('.mj-detail')).toHaveText('Vents 0/' + shortest);
  const [first, second] = solution(board);
  const after = blow(blow(board, first).board, second).board;
  await page.keyboard.press(arrows[first]);
  await page.keyboard.press(arrows[second]);
  await expect.poll(() => seen(page)).toEqual(expected(after));
  await page.reload();
  await expect.poll(() => seen(page)).toEqual(expected(after));
  await expect(page.locator('.mj-detail')).toHaveText('Vents 2/' + shortest);
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect.poll(() => seen(page)).toEqual(expected(blow(board, first).board));
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await expect.poll(() => seen(page)).toEqual(expected(board));
  // El que s’ha desfet no compta per a les estrelles.
  await solve(page, id);
  await expect(page.locator('.mj-win').getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
});

test('un vent de més treu la tercera estrella', async ({ page }) => {
  // Un primer vent que allarga la solució.
  const slow = (board: Board) => winds.find(w => {
    const next = blow(board, w);
    const path = next.moved && search(next.board).path;
    return path && path.length >= search(board).path!.length;
  });
  const id = boards.findIndex(({ board }, i) => i > 9 && slow(board) !== undefined);
  let { board } = boards[id];
  await page.addInitScript(solvedUntil, id);
  await page.goto('./remivent/');
  const wind = slow(board)!;
  board = blow(board, wind).board;
  for (const w of [wind, ...solution(board)]) await button(page, w).click();
  await expect(page.locator('.mj-win')).toContainText('de més');
  await expect(page.locator('.mj-win').getByRole('img', { name: '2 estrelles de 3' })).toBeVisible();
});

test('la pista indica el vent, i torna enrere quan ja no hi ha sortida', async ({ page }) => {
  // Un nivell que es pot espatllar: fer marxar una combinació que en deixa una altra coixa.
  const spoil = (start: Board): Wind[] | null => {
    const queue: { board: Board; route: Wind[] }[] = [{ board: start, route: [] }];
    const known = new Set([start.join()]);
    for (const { board, route } of queue) {
      if (route.length > 7) return null;
      for (const w of winds) {
        const next = blow(board, w);
        if (!next.moved || known.has(next.board.join())) continue;
        if (next.gone.size && tilesLeft(next.board) && !canClear(next.board)) return [...route, w];
        known.add(next.board.join());
        queue.push({ board: next.board, route: [...route, w] });
      }
    }
    return null;
  };
  const id = boards.findIndex(({ board }, i) => i > 9 && spoil(board));
  const { board } = boards[id];
  const route = spoil(board)!;
  await page.addInitScript(solvedUntil, id);
  await page.goto('./remivent/');
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText('Fes bufar el vent');
  await expect(page.locator('.rv-wind[data-tip]')).toHaveAttribute('data-wind', String(solution(board)[0]));
  for (const w of route) await button(page, w).click();
  await expect(message(page)).toContainText('ja no es poden ajuntar');
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(message(page)).toContainText('l’últim punt amb sortida');
  let good = route.length;
  const at = (n: number) => route.slice(0, n).reduce((now, w) => blow(now, w).board, board);
  while (!search(at(good)).path) good--;
  await expect.poll(() => seen(page)).toEqual(expected(at(good)));
});

test('es pot jugar lliscant el dit pel tauler', async ({ page }) => {
  await page.addInitScript(solvedUntil, 3);
  await page.goto('./remivent/');
  await expect(page.locator('.rj-board')).toBeVisible();
  const box = (await page.locator('.rj-board').boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  let { board } = boards[3];
  for (const wind of solution(board)) {
    const [dx, dy] = [[0, -60], [60, 0], [0, 60], [-60, 0]][wind];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy);
    await page.mouse.up();
    board = blow(board, wind).board;
    await expect.poll(() => seen(page)).toEqual(expected(board));
  }
  await expect(page.locator('.mj-win')).toBeVisible();
});

// Repartits en blocs perquè es puguin resoldre en paral·lel.
for (let first = 0; first < boards.length; first += 20) {
  test(`els nivells del ${first + 1} al ${first + 20} es poden completar al navegador`, async ({ page }) => {
    test.slow();
    await page.addInitScript(solvedUntil, first);
    await page.goto('./remivent/');
    for (let i = first; i < first + 20; i++) {
      await expect(page.locator('.mj-level')).toContainText('Nivell ' + (i + 1) + ' ');
      await page.evaluate(async route => {
        for (const w of route) {
          document.querySelector<HTMLButtonElement>(`.rv-wind[data-wind="${w}"]`)!.click();
          await new Promise(requestAnimationFrame);
        }
      }, solution(boards[i].board));
      const win = page.locator('.mj-win');
      await expect(win).toBeVisible();
      if (i + 1 < boards.length) await win.locator('.mj-primary').click();
      else await expect(win).toContainText('Has resolt els 120 nivells!');
    }
  });
}

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 800]]) {
  test(`el tauler i els controls hi caben a ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(solvedUntil, 110);
    await page.goto('./remivent/');
    await expect(page.locator('.rj-board')).toBeVisible();
    for (const target of ['.rj-board', '.rj .mj-controls']) {
      const box = (await page.locator(target).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
  });
}
