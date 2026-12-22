import { expect, test, type Page } from '@playwright/test';
import levels from '../src/togans/levels';

const cell = (page: Page, i: number) => page.locator('.rj-togans [data-cell="' + i + '"]');
const level = (page: Page) => page.locator('.mj-level');
const win = (page: Page) => page.getByRole('dialog', { name: /Tauler complet!|Cim de la sèrie/ });

test('el primer 6 baixa, es pot desfer i es recupera la prova sense tocar RemiGraons', async ({ page }) => {
  await page.goto('./togans/');
  const [start, five, four] = levels[0].paths[0];
  await expect(page.getByRole('heading', { name: 'Togans' })).toBeVisible();
  await expect(level(page)).toContainText('Nivell 1');
  await expect(page.locator('.mj-detail')).toHaveText('6×6');
  await expect(page.locator('.st-board [data-fixed]')).toHaveCount(6);
  await page.getByRole('button', { name: 'Prova', exact: true }).click();
  await cell(page, start).click();
  await cell(page, five).click();
  await cell(page, four).click();
  await expect(cell(page, four)).toContainText('4');
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(cell(page, four)).toBeEmpty();
  await page.reload();
  await expect(cell(page, five)).toContainText('5');
  await page.getByRole('button', { name: 'Descarta' }).click();
  await expect(cell(page, five)).toBeEmpty();
  await page.getByRole('button', { name: 'Pista', exact: true }).click();
  await expect(page.locator('.st-board [data-tip]')).toHaveAttribute('data-next', '5');
  await page.getByRole('button', { name: 'Posa-la' }).click();
  await expect(page.locator('.st-board .st-cell:not([data-fixed]) .st-tile')).toContainText('5');
  expect(await page.evaluate(() => localStorage.getItem('remigi:remigraons:v1'))).toBeNull();
});

test('els sis colors acaben a l’1 i només puntuen al perfil personal', async ({ page }) => {
  test.slow();
  await page.goto('./togans/');
  for (const path of levels[0].paths) {
    for (const x of path) await cell(page, x).click();
    await expect(cell(page, path[5])).toContainText('1');
  }
  await expect(win(page).getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
  await win(page).getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-togans')).toContainText('1 de 176');
  await expect(page.locator('.repte-stairs')).toHaveAttribute('data-progress', 'pending');
  expect(await page.evaluate(() => localStorage.getItem('remigi:remigraons:progres:v1'))).toBeNull();
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.goto('./togans/');
  await expect(level(page)).toContainText('Nivell 2');
});

test('es dibuixa arrossegant el dit i tornar enrere retira la fitxa', async ({ page, isMobile }) => {
  test.skip(isMobile, 'el ratolí només a l’escriptori');
  await page.goto('./togans/');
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

test('qui venia dels reptes numerats conserva els resolts i les partides', async ({ page }) => {
  // El 59 d’abans és el nivell 19. El 216 és el 176.
  const rows = levels[18].paths.map(([start]) => [start, -1, -1, -1, -1, -1]);
  rows[0][1] = levels[18].paths[0][1];
  await page.addInitScript(rows => {
    if (localStorage.getItem('remigi:togans:progres:v3')) return;
    localStorage.setItem('remigi:togans:progres:v3', JSON.stringify({ current: 18, started: true, days: ['2026-12-20'],
      best: { 175: { day: '2026-12-20', level: 175, seconds: 90, hints: 0, tiles: 30 } } }));
    localStorage.setItem('remigi:togans:v3', JSON.stringify({ sound: false, plays: { 18: { rows, history: [], trial: null, elapsed: 9000, hints: 0, steps: 1 } } }));
  }, rows);
  await page.goto('./togans/');
  await expect(level(page)).toContainText('Nivell 19');
  await expect(cell(page, rows[0][1])).toContainText('5');
  await expect(page.getByRole('button', { name: 'Activa el so' })).toBeVisible();
  await level(page).click();
  await expect(page.locator('.mj-chooser > p')).toContainText('1 de 176 resolts');
  await expect(page.locator('.mj-list').getByRole('button', { name: 'Nivell 19', exact: true })).toBeEnabled();
  await expect(page.locator('.mj-list').getByRole('button', { name: 'Nivell 20, tancat' })).toBeDisabled();
  await page.locator('.mj-list').getByRole('button', { name: 'Nivell 176, 1 estrella' }).click();
  await expect(level(page)).toContainText('Nivell 176');
  await expect(page.locator('.st-board .st-tile')).toHaveCount(6);
});

test('en aixecar el dit de l’última fitxa no s’activa el botó de la finestra, i el catàleg es tanca', async ({ page, isMobile }) => {
  const rows = levels[175].paths.map(path => [...path]);
  const last = rows[5][5];
  rows[5][5] = -1;
  await page.addInitScript(saved => {
    const best = { ...Array.from({ length: 175 }, (_, level) => ({ day: '2026-12-20', level, seconds: 90, hints: 0, tiles: 30 })) };
    localStorage.setItem('remigi:togans:progres:v3', JSON.stringify({ best, current: 175 }));
    localStorage.setItem('remigi:togans:v3', JSON.stringify({ plays: { 175: { rows: saved, history: [], trial: null, elapsed: 0, hints: 0 } } }));
  }, rows);
  await page.goto('./togans/');
  await expect(level(page)).toContainText('Nivell 176');
  for (const x of [rows[5][4], last]) {
    if (isMobile) await cell(page, x).tap();
    else await cell(page, x).click();
  }
  await expect(win(page)).toContainText('Has resolt els 176 nivells!');
  await win(page).getByRole('button', { name: 'Nivells' }).click();
  await expect(page.locator('.mj-chooser > p')).toContainText('176 de 176 resolts');
});
