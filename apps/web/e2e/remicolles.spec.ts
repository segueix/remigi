import { expect, test, type Page } from '@playwright/test';
import { leaveBoards, rollDice, rolledBoard } from './nivells';
import levels from '../src/remicolles/levels';
import daily from '../src/remicolles/daily';
import { dailyId } from '../src/remicolles/diari';
import { candidates, decode, neighbours, sameColla } from '../src/remicolles/puzzle';

const boards = levels.map(decode);
const cell = (page: Page, i: number) => page.locator('.rj [data-cell="' + i + '"]');
const joined = (page: Page) => page.locator('.rj [data-joined]');

async function trace(page: Page, cells: number[], steps = 3) {
  for (const [i, c] of cells.entries()) {
    const box = (await cell(page, c).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps });
    if (!i) await page.mouse.down();
  }
  await page.mouse.up();
}

/** Des del repte del dia, els daus obren una partida a l’atzar. En aquesta prova només poden treure els taulers triats. */
async function openRandom(page: Page, ...boards: number[]) {
  await leaveBoards(page, 'remicolles', boards);
  await page.goto('./remicolles/');
  return rollDice(page, 'remicolles');
}

async function solve(page: Page, level: number, board = boards[level]) {
  let count = 0;
  for (const colla of board.solution) {
    await trace(page, colla);
    await expect(joined(page)).toHaveCount(count += colla.length);
  }
}

const today = '2026-12-27'; // Diumenge, el tauler més gran.
const board = decode(daily[dailyId(today)]);
const store = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicolles:diari:v1')!));

/** Avança el rellotge. Amb l’ordinador carregat, el de Playwright pot tornar enrere just després del salt. */
async function skip(page: Page, ms: number) {
  const now = () => page.evaluate(() => Date.now());
  const end = await now() + ms;
  await expect(async () => {
    await page.clock.fastForward(Math.max(0, end - await now()));
    await page.waitForTimeout(50);
    expect(await now()).toBeGreaterThanOrEqual(end);
  }).toPass();
}

test('el repte del dia es resol, compta a Avui i queda pendent de publicar un sol cop', async ({ page }) => {
  await page.clock.install({ time: new Date(today + 'T12:00:00Z') });
  await page.goto('./');
  await page.locator('.reptes-dia').getByRole('button', { name: 'RemiColles' }).click();
  await expect(page.locator('.mj-day')).toHaveText('Avui · 27/12');
  await expect(page.locator('.rj [data-cell]')).toHaveCount(36);
  const [first, ...rest] = board.solution;
  await trace(page, first);
  await expect(joined(page)).toHaveCount(first.length);
  // El temps es para fora del joc i continua en tornar-hi.
  await skip(page, 60_000);
  await page.getByRole('button', { name: 'Torna a l’inici', exact: true }).click();
  await expect(page.locator('.repte-colles .repte-juga')).toHaveText('Continua');
  await skip(page, 600_000);
  await page.locator('.repte-colles .repte-juga').click();
  await expect(joined(page)).toHaveCount(first.length);
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(page.locator('.rj [data-tip]').first()).toBeVisible();
  for (const colla of rest) await trace(page, colla);
  await page.clock.runFor(500);
  const result = page.getByRole('dialog', { name: 'Resultat del RemiColles' });
  await expect(result).toBeVisible();
  await expect(result).toContainText('1 pista');
  await expect(result).toContainText('1 dia');
  const saved = await store(page);
  expect(saved.play).toBeNull();
  expect(saved.daily[today]).toMatchObject({ hints: 1, undos: 0 });
  expect(saved.daily[today].seconds).toBeGreaterThanOrEqual(60);
  expect(saved.daily[today].seconds).toBeLessThan(300);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:pendent:remicolles:0')!).day)).toBe(today);
  await result.getByRole('button', { name: 'Mira el tauler' }).click();
  await expect(joined(page)).toHaveCount(36);
  await page.getByRole('button', { name: 'Mostra el resultat' }).click();
  await result.getByRole('button', { name: 'Classificació' }).click();
  await expect(page.getByRole('tab', { name: 'RemiColles' })).toHaveAttribute('aria-selected', 'true');
  await page.goto('./');
  await expect(page.locator('.home-summary')).toContainText('1 de 5');
  await expect(page.locator('.repte-colles')).toContainText('1 pista');
  // Tornar-hi ensenya el resultat i l’endemà hi ha un tauler nou.
  await page.goto('./remicolles/');
  await expect(result).toBeVisible();
  await page.clock.setSystemTime(new Date('2026-12-27T23:01:00Z'));
  await page.goto('./remicolles/');
  await expect(page.locator('.mj-day')).toHaveText('Avui · 28/12');
  await expect(page.locator('.rj [data-cell]')).toHaveCount(16);
  await expect(joined(page)).toHaveCount(0);
});

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 800]]) {
  test(`el tauler de diumenge hi cap a ${width}×${height}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(today + 'T12:00:00Z'));
    await page.setViewportSize({ width, height });
    await page.goto('./remicolles/');
    await expect(page.locator('.rj-board')).toBeVisible();
    for (const target of ['.mj-top', '.rj-board', '.rj .mj-controls']) {
      const box = (await page.locator(target).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height, target).toBeLessThanOrEqual(height);
    }
  });
}

test('els daus obren partides diferents, que només puntuen al perfil', async ({ page }) => {
  const first = await openRandom(page, 0, 1);
  await solve(page, first);
  const win = page.getByRole('dialog', { name: 'Tothom té colla!' });
  await expect(win).toBeVisible();
  await expect(win.getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
  await win.getByRole('button', { name: 'Una altra partida a l’atzar' }).click();
  await expect(joined(page)).toHaveCount(0);
  expect(await rolledBoard(page, 'remicolles')).toBe(1 - first);
  await solve(page, 1 - first);
  await win.getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-colles')).toHaveAttribute('data-progress', 'pending');
  await expect(page.locator('.repte-salts')).toHaveAttribute('data-progress', 'pending');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.locator('.journey-games summary').filter({ hasText: 'RemiColles · a l’atzar' })).toContainText('140 taulers resolts');
});

test('es pot jugar amb tocs i amb el teclat', async ({ page }) => {
  await openRandom(page, 0);
  const [first, second, ...rest] = boards[0].solution;
  // Es comença pel mig i s’allarga per tots dos caps.
  for (const c of [first[1], first[2], first[0], ...first.slice(3)]) await cell(page, c).click();
  await expect(joined(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Fes la colla' }).click();
  await expect(joined(page)).toHaveCount(first.length);
  for (const c of [...second, second[second.length - 1]]) {
    await cell(page, c).focus();
    await page.keyboard.press('Enter');
  }
  await expect(joined(page)).toHaveCount(first.length + second.length);
  for (const colla of rest) await trace(page, colla);
  await expect(page.getByRole('dialog', { name: 'Tothom té colla!' })).toBeVisible();
});

test('rebutja els traços curts, desfà una colla tocant-la i els daus recuperen la partida', async ({ page }) => {
  await openRandom(page, 0, 1, 2, 3);
  const id = await rolledBoard(page, 'remicolles');
  await expect(page.locator('.rj-board')).toBeVisible();
  const { solution } = boards[id];
  await trace(page, solution[0].slice(0, 2));
  await expect(page.locator('.rj-message')).toContainText('tres fitxes o més');
  await expect(joined(page)).toHaveCount(0);
  await trace(page, solution[0]);
  await expect(joined(page)).toHaveCount(solution[0].length);
  await page.getByRole('button', { name: 'Torna al repte del dia' }).click();
  await expect(joined(page)).toHaveCount(0);
  expect(await rollDice(page, 'remicolles')).toBe(id);
  await expect(joined(page)).toHaveCount(solution[0].length);
  await cell(page, solution[0][0]).click();
  await expect(joined(page)).toHaveCount(0);
  await solve(page, id);
  await expect(page.getByRole('img', { name: '2 estrelles de 3' })).toBeVisible();
});

test('un traç que torna enrere s’escurça i no accepta fitxes que no encaixen', async ({ page }) => {
  await openRandom(page, 0);
  await expect(page.locator('.rj-board')).toBeVisible();
  const level = boards[0];
  const colla = level.solution[0];
  await trace(page, [...colla, colla[colla.length - 2], colla[colla.length - 1]]);
  await expect(joined(page)).toHaveCount(colla.length);
  await page.getByRole('button', { name: 'Desfés' }).click();
  const [a, b] = level.tiles.flatMap((tile, i) => neighbours(level, i)
    .filter(n => tile % 10 !== level.tiles[n] % 10 && Math.floor(tile / 10) !== Math.floor(level.tiles[n] / 10)).map(n => [i, n]))[0];
  await cell(page, a).click();
  await cell(page, b).click();
  await expect(page.locator('.rj-message')).toContainText('no encaixa');
  await expect(page.locator('.rj [data-traced]')).toHaveCount(1);
});

test('la pista desfà les colles falses i després assenyala una de bona', async ({ page }) => {
  const id = 12;
  const level = boards[id];
  const wrong = candidates(level).find(c => !level.solution.some(good => sameColla(good, c)))!;
  await openRandom(page, id);
  await trace(page, wrong);
  await expect(joined(page)).toHaveCount(wrong.length);
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(page.locator('.rj-message')).toContainText('He desfet una colla');
  await expect(joined(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Pista' }).click();
  const tip = await page.locator('.rj [data-tip]').evaluateAll(all => all.map(x => Number((x as HTMLElement).dataset.cell)));
  expect(level.solution.some(good => sameColla(good, tip))).toBe(true);
});

test('el gest tàctil ressegueix les colles sense desplaçar la pàgina', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Només en pantalles tàctils');
  await openRandom(page, 0);
  await expect(page.locator('.rj-board')).toBeVisible();
  const client = await page.context().newCDPSession(page);
  for (const colla of boards[0].solution) {
    for (const [i, c] of colla.entries()) {
      const box = (await cell(page, c).boundingBox())!;
      await client.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart',
        touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  await expect(page.getByRole('dialog', { name: 'Tothom té colla!' })).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByRole('dialog').getByRole('button', { name: 'Una altra partida a l’atzar' }).tap();
  const [first] = boards[await rolledBoard(page, 'remicolles')].solution;
  for (const c of first) await cell(page, c).tap();
  await page.getByRole('button', { name: 'Fes la colla' }).tap();
  await expect(joined(page)).toHaveCount(first.length);
});

// Repartits en blocs perquè es puguin resoldre en paral·lel.
for (let first = 0; first < boards.length; first += 20) {
  test(`els taulers del ${first + 1} al ${first + 20} surten als daus i es poden completar resseguint-los`, async ({ page }) => {
    test.slow();
    const left = new Set(Array.from({ length: 20 }, (_, i) => first + i));
    let id = await openRandom(page, ...left);
    for (;;) {
      // Cap tauler no es repeteix mentre en quedin per fer.
      expect(left.delete(id)).toBe(true);
      const { cols, tiles, solution } = boards[id];
      await expect(cell(page, 0)).toHaveAccessibleName(new RegExp('^' + tiles[0] % 10 + ' '));
      const box = (await page.locator('.rj-board').boundingBox())!;
      const size = box.width / cols;
      expect(Math.abs(box.height / size - tiles.length / cols)).toBeLessThan(.05);
      for (const colla of solution) {
        for (const [n, c] of colla.entries()) {
          await page.mouse.move(box.x + (c % cols + .5) * size, box.y + (Math.floor(c / cols) + .5) * size);
          if (!n) await page.mouse.down();
        }
        await page.mouse.up();
      }
      const win = page.locator('.mj-win');
      await expect(win).toBeVisible();
      if (!left.size) break;
      await win.locator('.mj-dice').click();
      await expect(win).toHaveCount(0);
      id = await rolledBoard(page, 'remicolles');
    }
  });
}

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 800]]) {
  test(`el tauler més gran hi cap a ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openRandom(page, boards.reduce((best, level, i) => level.tiles.length > boards[best].tiles.length ? i : best, 0));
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
