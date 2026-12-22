import { expect, test, type Page } from '@playwright/test';
import { openLevel, playNext, reachLevel, startLevel } from './nivells';
import levels from '../src/remisalts/levels';
import { decode, jumps } from '../src/remisalts/puzzle';

const boards = levels.map(decode);
const cell = (page: Page, i: number) => page.locator('.rj [data-cell="' + i + '"]');
const current = (page: Page) => page.locator('.rj [data-current]');

async function solve(page: Page, level: number, from = 1) {
  for (const i of boards[level].path.slice(from)) {
    await cell(page, i).click();
    await expect(current(page)).toHaveAttribute('data-cell', String(i));
  }
}

test('buida el tauler, enllaça amb el següent repte i només puntua al perfil', async ({ page }) => {
  await page.goto('./');
  await page.locator('.home-more summary').click();
  await page.locator('.home-more').getByRole('button', { name: 'RemiSalts' }).click();
  await playNext(page);
  await expect(page.locator('.rj-board')).toBeVisible();
  // Sense res per desfer, el retrocés no ha de comptar com un pas enrere.
  await page.keyboard.press('Backspace');
  await solve(page, 0);
  const win = page.getByRole('dialog', { name: 'Tauler buidat!' });
  await expect(win).toBeVisible();
  await expect(win.getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
  await expect(win.locator('.mj-strip [data-fresh]')).toHaveText('1✓');
  await win.getByRole('button', { name: 'Juga el 2' }).click();
  await expect(page.locator('.mj-level')).toContainText('Nivell 2');
  await solve(page, 1);
  await expect(win).toBeVisible();
  await win.getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-salts')).toContainText('2 de 140');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.locator('.journey-games summary').filter({ hasText: 'RemiSalts' })).toContainText('2 de 140 nivells');
  await page.goto('./remisalts/');
  await expect(page.locator('.mj-map [data-state="now"]')).toHaveText('3');
  await playNext(page);
  await expect(page.locator('.mj-level')).toContainText('Nivell 3');
});

test('rebutja els salts que no lliguen, desa la partida i avisa quan no hi ha sortida', async ({ page }) => {
  const level = boards[2];
  const dead = (route: number[]): number[] | null => {
    const next = jumps(level, route);
    if (!next.length) return route.length < level.path.length ? route : null;
    for (const i of next) { const found = dead([...route, i]); if (found) return found; }
    return null;
  };
  const wrong = dead([level.path[0]])!;
  await reachLevel(page, 'remisalts', 2);
  await page.goto('./remisalts/');
  await expect(page.getByRole('button', { name: 'Nivell 2, fet' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Nivell 4, tancat' })).toBeDisabled();
  await openLevel(page, 3);
  const options = jumps(level, [level.path[0]]);
  const illegal = level.path.find((i, n) => n && !options.includes(i))!;
  await cell(page, illegal).click();
  await expect(current(page)).toHaveAttribute('data-cell', String(level.path[0]));
  await expect(page.locator('.rj-message')).toContainText(/no lliguen|al mig|línia recta/);
  for (const i of wrong.slice(1)) await cell(page, i).click();
  await expect(page.locator('.rj-message')).toContainText('Sense sortida');
  await page.reload();
  await playNext(page);
  await expect(page.locator('.rj-message')).toContainText('Sense sortida');
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(page.locator('.rj [data-tip]')).toHaveAttribute('data-cell', String(level.path[1]));
  await solve(page, 2);
  await expect(page.getByRole('img', { name: '1 estrella de 3' })).toBeVisible();
});

test('la pista recula fins a l’últim punt amb sortida', async ({ page }) => {
  // Un repte amb un camí fals de dos salts o més.
  const id = boards.findIndex(({ path }, i) => i > 2 && path.length > 0 && falseStart(i).length > 2);
  function falseStart(i: number) {
    const level = boards[i];
    for (let n = 1; n < level.path.length; n++) {
      const route = level.path.slice(0, n);
      for (const wrong of jumps(level, route).filter(x => x !== level.path[n])) {
        const after = jumps(level, [...route, wrong]);
        if (after.length) return [n, wrong, after[0]];
      }
    }
    return [];
  }
  const [good, ...wrong] = falseStart(id);
  await startLevel(page, 'remisalts', id);
  await expect(page.locator('.mj-level')).toContainText('Nivell ' + (id + 1));
  for (const i of [...boards[id].path.slice(1, good), ...wrong]) await cell(page, i).click();
  await page.getByRole('button', { name: 'Pista' }).click();
  await expect(page.locator('.rj-message')).toContainText('Els últims 2 salts');
  await expect(current(page)).toHaveAttribute('data-cell', String(boards[id].path[good - 1]));
  await solve(page, id, good);
  await expect(page.locator('.mj-win')).toBeVisible();
});

test('es pot jugar amb les fletxes i lliscant', async ({ page }) => {
  await startLevel(page, 'remisalts');
  await expect(page.locator('.rj-board')).toBeVisible();
  const { path, size } = boards[0];
  const horizontal = (i: number) => Math.floor(path[i] / size) === Math.floor(path[i - 1] / size);
  for (let i = 1; i < path.length; i++) {
    const back = path[i] < path[i - 1];
    if (i % 2) await page.keyboard.press(horizontal(i) ? back ? 'ArrowLeft' : 'ArrowRight' : back ? 'ArrowUp' : 'ArrowDown');
    else {
      const box = (await page.locator('.rj-board').boundingBox())!;
      const x = box.x + box.width / 2, y = box.y + box.height / 2, d = back ? -60 : 60;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + (horizontal(i) ? d : 0), y + (horizontal(i) ? 0 : d));
      await page.mouse.up();
    }
    await expect(current(page)).toHaveAttribute('data-cell', String(path[i]));
  }
  await expect(page.getByRole('dialog', { name: 'Tauler buidat!' })).toBeVisible();
});

// Repartits en blocs perquè es puguin resoldre en paral·lel.
for (let first = 0; first < boards.length; first += 20) {
  test(`els reptes del ${first + 1} al ${first + 20} es poden completar al navegador`, async ({ page }) => {
    test.slow();
    await startLevel(page, 'remisalts', first);
    for (let i = first; i < first + 20; i++) {
      await expect(page.locator('.mj-level')).toHaveText('Nivell ' + (i + 1));
      await page.evaluate(async cells => {
        for (const x of cells) {
          document.querySelector<HTMLButtonElement>('.rj [data-cell="' + x + '"]')!.click();
          await new Promise(requestAnimationFrame);
        }
      }, boards[i].path.slice(1));
      const win = page.locator('.mj-win');
      await expect(win).toBeVisible();
      if (i + 1 < boards.length) await win.locator('.mj-primary').click();
      else await expect(win).toContainText('Has fet els 140 nivells!');
    }
  });
}

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 800]]) {
  test(`el tauler i els controls hi caben a ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await startLevel(page, 'remisalts', 139);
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
