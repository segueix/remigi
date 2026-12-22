import { expect, test, type Page } from '@playwright/test';
import { openLevel } from './nivells';
import levels from '../src/remicolles/levels';
import daily from '../src/remicolles/daily';
import { dailyId } from '../src/remicolles/diari';
import { candidates, decode, neighbours, sameColla } from '../src/remicolles/puzzle';

const boards = levels.map(decode);
const cell = (page: Page, i: number) => page.locator('.rj [data-cell="' + i + '"]');
const joined = (page: Page) => page.locator('.rj [data-joined]');

function solvedUntil(level: number) {
  const best = Object.fromEntries(Array.from({ length: level }, (_, i) =>
    [i, { day: '2026-12-20', level: i, seconds: 9, hints: 0, tiles: 9 }]));
  localStorage.setItem('remigi:remicolles:progres:v1', JSON.stringify({ best, days: [], recent: [], current: level }));
}

async function trace(page: Page, cells: number[], steps = 3) {
  for (const [i, c] of cells.entries()) {
    const box = (await cell(page, c).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps });
    if (!i) await page.mouse.down();
  }
  await page.mouse.up();
}

/** Els 120 reptes s’obren des del repte del dia. */
async function openSeries(page: Page, number = 1) {
  await page.goto('./remicolles/');
  await openLevel(page, number);
  await expect(page.locator('.mj-level')).toBeVisible();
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

test('el repte del dia es resol, compta a Avui i queda pendent de publicar un sol cop', async ({ page }) => {
  await page.clock.install({ time: new Date(today + 'T12:00:00Z') });
  await page.goto('./');
  await page.locator('.reptes-dia').getByRole('button', { name: 'RemiColles' }).click();
  await expect(page.locator('.mj-level')).toContainText('Avui · 27/12');
  await expect(page.locator('.rj [data-cell]')).toHaveCount(36);
  const [first, ...rest] = board.solution;
  await trace(page, first);
  await expect(joined(page)).toHaveCount(first.length);
  // El temps es para fora del joc i continua en tornar-hi.
  await page.clock.fastForward(60_000);
  await page.getByRole('button', { name: 'Torna a l’inici', exact: true }).click();
  await expect(page.locator('.repte-colles .repte-juga')).toHaveText('Continua');
  await page.clock.fastForward(600_000);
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
  await expect(page.locator('.mj-level')).toContainText('Avui · 28/12');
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

test('ressegueix les colles, enllaça amb el següent repte i només puntua al perfil', async ({ page }) => {
  await openSeries(page);
  await solve(page, 0);
  const win = page.getByRole('dialog', { name: 'Tothom té colla!' });
  await expect(win).toBeVisible();
  await expect(win.getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
  await win.getByRole('button', { name: 'Nivell 2' }).click();
  await expect(page.locator('.mj-level')).toContainText('Nivell 2');
  await expect(joined(page)).toHaveCount(0);
  await solve(page, 1);
  await win.getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-colles')).toHaveAttribute('data-progress', 'pending');
  await expect(page.locator('.repte-salts')).toHaveAttribute('data-progress', 'pending');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.locator('.journey-games summary').filter({ hasText: 'RemiColles · nivells' })).toContainText('2 de 120 resolts');
  await openSeries(page, 3);
  await expect(page.locator('.mj-level')).toContainText('Nivell 3');
});

test('es pot jugar amb tocs i amb el teclat', async ({ page }) => {
  await openSeries(page);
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

test('rebutja els traços curts, desfà una colla tocant-la i recupera la partida', async ({ page }) => {
  await openSeries(page);
  await expect(page.locator('.rj-board')).toBeVisible();
  const { solution } = boards[0];
  await trace(page, solution[0].slice(0, 2));
  await expect(page.locator('.rj-message')).toContainText('tres fitxes o més');
  await expect(joined(page)).toHaveCount(0);
  await trace(page, solution[0]);
  await expect(joined(page)).toHaveCount(solution[0].length);
  await openSeries(page);
  await expect(joined(page)).toHaveCount(solution[0].length);
  await cell(page, solution[0][0]).click();
  await expect(joined(page)).toHaveCount(0);
  await solve(page, 0);
  await expect(page.getByRole('img', { name: '2 estrelles de 3' })).toBeVisible();
});

test('un traç que torna enrere s’escurça i no accepta fitxes que no encaixen', async ({ page }) => {
  await openSeries(page);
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
  await page.addInitScript(level => {
    if (!localStorage.getItem('remigi:remicolles:progres:v1')) {
      localStorage.setItem('remigi:remicolles:progres:v1', JSON.stringify({ current: level, days: [], recent: [],
        best: Object.fromEntries(Array.from({ length: level }, (_, i) => [i, { day: '2026-12-20', level: i, seconds: 9, hints: 0, tiles: 9 }])) }));
    }
  }, id);
  await openSeries(page, 13);
  await expect(page.locator('.mj-level')).toContainText('Nivell 13');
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
  await openSeries(page);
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
  await page.getByRole('button', { name: 'Nivell 2' }).tap();
  const [first] = boards[1].solution;
  for (const c of first) await cell(page, c).tap();
  await page.getByRole('button', { name: 'Fes la colla' }).tap();
  await expect(joined(page)).toHaveCount(first.length);
});

// Repartits en blocs perquè es puguin resoldre en paral·lel.
for (let first = 0; first < boards.length; first += 20) {
  test(`els reptes del ${first + 1} al ${first + 20} es poden completar resseguint el tauler`, async ({ page }) => {
    test.slow();
    await page.addInitScript(solvedUntil, first);
    await openSeries(page, first + 1);
    for (let i = first; i < first + 20; i++) {
      await expect(page.locator('.mj-level')).toContainText('Nivell ' + (i + 1) + ' ');
      const { cols, tiles, solution } = boards[i];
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
      if (i + 1 < boards.length) await win.locator('.mj-primary').click();
      else await expect(win).toContainText('Has resolt els 120 nivells!');
    }
  });
}

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 800]]) {
  test(`el tauler més gran hi cap a ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(solvedUntil, 85);
    await openSeries(page, 86);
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
