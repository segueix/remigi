import { expect, test, type Page } from '@playwright/test';
import levels from '../src/togans/circuit';
import { playNext, startLevel } from './nivells';

const cell = (page: Page, i: number) => page.locator('.rj-togans [data-cell="' + i + '"]');
const level = (page: Page) => page.locator('.mj-level');
const win = (page: Page) => page.getByRole('dialog', { name: /Tauler complet!|Circuit complet!/ });

test('el primer 6 baixa, es pot desfer i es recupera la prova sense tocar RemiGraons', async ({ page }) => {
  await startLevel(page, 'togans');
  // El segon color no té l’arribada a la vista.
  const [start, five, four] = levels[0].paths[1];
  await expect(page.getByRole('heading', { name: 'Togans' })).toBeVisible();
  await expect(page.locator('.mj-detail')).toHaveText('6×6');
  await expect(page.locator('.st-board [data-fixed]')).toHaveCount(8);
  await page.getByRole('button', { name: 'Prova', exact: true }).click();
  await cell(page, start).click();
  await cell(page, five).click();
  await cell(page, four).click();
  await expect(cell(page, four)).toContainText('4');
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(cell(page, four)).toBeEmpty();
  await page.reload();
  await playNext(page);
  await expect(cell(page, five)).toContainText('5');
  await page.getByRole('button', { name: 'Descarta' }).click();
  await expect(cell(page, five)).toBeEmpty();
  await page.getByRole('button', { name: 'Pista', exact: true }).click();
  await expect(page.locator('.st-board [data-tip]')).toHaveAttribute('data-next', /^[25]$/);
  await page.getByRole('button', { name: 'Posa-la' }).click();
  await expect(page.locator('.st-board .st-cell:not([data-fixed]) .st-tile')).toContainText(/[25]/);
  expect(await page.evaluate(() => localStorage.getItem('remigi:remigraons:v2'))).toBeNull();
});

test('els sis colors acaben a l’1 i només puntuen al perfil personal', async ({ page }) => {
  test.slow();
  await startLevel(page, 'togans');
  const { paths, visible } = levels[0];
  for (const [color, path] of paths.entries()) {
    for (const x of visible.includes(color) ? path.slice(0, -1) : path) await cell(page, x).click();
    await expect(cell(page, path[4])).toContainText('2');
  }
  await expect(win(page).getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
  await win(page).getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-togans')).toContainText('1 de 140');
  await expect(page.locator('.repte-stairs')).toHaveAttribute('data-progress', 'pending');
  expect(await page.evaluate(() => localStorage.getItem('remigi:remigraons:progres:v2'))).toBeNull();
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.goto('./togans/');
  await playNext(page);
  await expect(level(page)).toHaveText('Nivell 2');
});

test('es dibuixa arrossegant el dit i tornar enrere retira la fitxa', async ({ page, isMobile }) => {
  test.skip(isMobile, 'el ratolí només a l’escriptori');
  await startLevel(page, 'togans');
  const path = levels[0].paths[1];
  const center = async (x: number) => {
    const box = (await cell(page, x).boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height / 2] as const;
  };
  await page.mouse.move(...await center(path[0]));
  await page.mouse.down();
  for (const x of path.slice(1, 4)) await page.mouse.move(...await center(x), { steps: 3 });
  await expect(cell(page, path[3])).toContainText('3');
  await page.mouse.move(...await center(path[2]), { steps: 3 });
  await page.mouse.up();
  await expect(cell(page, path[3])).toBeEmpty();
  await expect(cell(page, path[2])).toContainText('4');
});

test('qui venia dels 176 nivells continua al mapa després dels que havia fet', async ({ page }) => {
  const rows = levels[18].paths.map(([start]) => [start, -1, -1, -1, -1, -1]);
  await page.addInitScript(rows => {
    const best = Object.fromEntries([0, 1, 2, 3, 175].map(level => [level, { day: '2026-12-20', level, seconds: 90, hints: 0, tiles: 30 }]));
    localStorage.setItem('remigi:togans:progres:v3', JSON.stringify({ current: 18, started: true, days: ['2026-12-20'], best }));
    localStorage.setItem('remigi:togans:v3', JSON.stringify({ sound: false, stars: { 175: 1 },
      plays: { 18: { rows, history: [], trial: null, elapsed: 9000, hints: 0, undos: 0 } } }));
  }, rows);
  await page.goto('./togans/');
  await expect(page.locator('.mj-map-foot')).toContainText('5 de 140 nivells fets');
  await expect(page.locator('.mj-map').getByRole('button', { name: 'Nivell 5, fet' })).toBeEnabled();
  await expect(page.locator('.mj-map').getByRole('button', { name: 'Nivell 7, tancat' })).toBeDisabled();
  await playNext(page);
  await expect(level(page)).toHaveText('Nivell 6');
  await expect(page.locator('.st-board .st-tile')).toHaveCount(8);
  await expect(page.getByRole('button', { name: 'Activa el so' })).toBeVisible();
});

test('en aixecar el dit de l’última fitxa no s’activa el botó de la finestra, i el circuit es tanca', async ({ page, isMobile }) => {
  const id = levels.length - 1;
  const { paths, visible } = levels[id];
  const rows = paths.map(path => [...path]);
  const open = paths.findIndex((_, color) => !visible.includes(color));
  const last = rows[open][5];
  rows[open][5] = -1;
  await page.addInitScript(({ saved, id }) => localStorage.setItem('remigi:togans:v4', JSON.stringify({
    plays: { [id]: { rows: saved, history: [], trial: null, elapsed: 0, hints: 0, undos: 0 } } })), { saved: rows, id });
  await startLevel(page, 'togans', id);
  for (const x of [rows[open][4], last]) {
    if (isMobile) await cell(page, x).tap();
    else await cell(page, x).click();
  }
  await expect(win(page)).toContainText('Has fet els 140 nivells!');
  await win(page).getByRole('button', { name: 'Mapa' }).click();
  await expect(page.locator('.mj-map-foot')).toContainText('140 de 140 nivells fets');
  await expect(page.locator('.mj-goal')).toBeInViewport();
  await page.getByRole('button', { name: 'Circuit complet! Torna a l’1' }).click();
  await expect(level(page)).toHaveText('Nivell 1');
});
