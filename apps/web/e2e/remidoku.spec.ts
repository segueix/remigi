import { expect, test, type Page } from '@playwright/test';
import { rollDice, rolledBoard } from './nivells';

const board = (page: Page) => page.getByRole('grid', { name: 'Tauler del Remidoku' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const cell = (page: Page, i: number) => page.locator('[data-cela="' + i + '"]');

async function downloadCsv(page: Page) {
  const wait = page.waitForEvent('download');
  await button(page, 'Exporta l’historial (CSV)').click();
  const file = await wait;
  expect(file.suggestedFilename()).toBe('remidoku-historial-2026-12-14.csv');
  const { readFile } = await import('node:fs/promises');
  const csv = await readFile(await file.path(), 'utf8');
  expect(csv).toMatch(/^\uFEFFData;Modalitat;Estat;Nivell;Tauler;Números fixos;/);
  return csv.trim().split('\r\n').slice(1).map(row => row.split(';'));
}

/** L’historial i les exportacions s’obren des del dia. */
async function openHistory(page: Page) {
  await page.locator('.mj-level').click();
  await expect(page.locator('.rd-dates')).toBeVisible();
}
const closeHistory = (page: Page) => page.getByRole('dialog', { name: 'Tria un dia' }).getByRole('button', { name: 'Tanca', exact: true }).click();

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
});

test('l’inici obre només la partida del dia i les pistes la resolen sense repetir-la', async ({ page }) => {
  await page.goto('./');
  await button(page, 'RemiDoku del dia').click();
  await expect(board(page)).toBeVisible();
  await expect(page.locator('.mj-level')).toContainText('Avui · 14/12');
  await expect(page.locator('.rd-missatge')).toContainText('número blanc');
  await expect(page.locator('.rd-etiqueta')).toContainText('Mínim 15');
  for (let i = 0; i < 15; i++) {
    for (const action of ['Pista', 'Mostra', 'Fes-ho']) await button(page, action).click();
  }
  const final = page.getByRole('dialog', { name: 'Trencaclosques resolt' });
  await expect(final.locator('dd')).toHaveText(['15', '15', '15', /^\d+:\d{2}$/]);
  await expect(final).toContainText('Ratxa de 1 dia');
  await expect(page.locator('.rd-score')).toContainText('punts');
  // La finestra de resultats comuna, amb el color del RemiDoku.
  await expect(final).toHaveClass(/fr-remidoku/);
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:remidoku:')))).toBe(true);
  await expect(final.getByRole('button', { name: 'Classificació' })).toBeVisible();
  await expect(final.getByRole('button', { name: 'Partida a l’atzar' })).toBeVisible();
  await expect(final.getByRole('button', { name: 'Comparteix' })).toBeVisible();
  await final.getByRole('button', { name: 'Mira el tauler' }).click();
  await openHistory(page);
  const [solved, duplicate] = await downloadCsv(page);
  expect(duplicate).toBeUndefined();
  expect(solved.slice(0, 3)).toEqual(['2026-12-14', 'Repte del dia', 'Resolta']);
  expect(solved.slice(6, 10)).toEqual(['15', '15', '0', '15']);
  expect(Number(solved[11])).toBeGreaterThan(0);
  expect(solved[15]).toBe('15');
  // El nom del joc, a dalt a la dreta.
  await expect(page.getByRole('heading', { name: 'RemiDoku' })).toBeVisible();
  await page.goto('./remidoku/');
  await expect(final).toBeVisible();
  await page.getByRole('button', { name: 'Següent repte RemiQuatre' }).click();
  await expect(page.locator('.rq')).toBeVisible();
  await page.goto('./remidoku/');
  await expect(final).toBeVisible();
  await page.clock.setFixedTime(new Date('2026-12-14T23:00:01Z'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(board(page)).toBeVisible();
  await expect(page.locator('.mj-level')).toContainText('Avui · 15/12');
});

test('el número és fix, el color és lliure i el desat el conserva', async ({ page }) => {
  await page.goto('./remidoku/');
  const rack = page.locator('.rd-faristol-fitxa');
  const a = cell(page, 0);
  await expect(a).toHaveText('2');
  await expect(a.locator('.rd-number')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(a).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(a).toHaveCSS('background-image', 'none');
  await rack.nth(1).click();
  await a.click();
  await expect(page.locator('.rd-missatge')).toContainText('només hi va un 2');
  await expect(rack).toHaveCount(15);
  const blue = rack.nth(5).locator('.rd-fitxa');
  const appearance = await blue.evaluate(el => {
    const style = getComputedStyle(el);
    return { color: style.color, background: style.background, border: style.border };
  });
  await rack.nth(5).click();
  await a.click();
  await expect(page.locator('.rd-fitxa svg')).toHaveCount(0);
  const placed = a.locator('.tile-blue');
  await expect(placed).toHaveCSS('color', appearance.color);
  await expect(placed).toHaveCSS('background', appearance.background);
  await expect(placed).toHaveCSS('border', appearance.border);
  await expect(a.locator('.rd-number')).toHaveCount(0);
  await page.reload();
  await expect(a.locator('.tile-blue')).toBeVisible();
  await expect(a.locator('.tile-blue')).toHaveCSS('color', appearance.color);
  await button(page, 'Reinicia').click();
  await expect(a.locator('.rd-number')).toHaveText('2');
  await expect(a.locator('.rd-number')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(a).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(a).toHaveCSS('background-image', 'none');
});

test('les notes i el faristol només van als buits, i desfer manté el recompte', async ({ page }) => {
  await page.goto('./remidoku/');
  const rack = page.getByRole('listbox', { name: 'Faristol' }).getByRole('option');
  await expect(rack).toHaveCount(15);
  const empty = cell(page, 3);
  await button(page, 'Notes').click();
  await empty.click();
  await rack.first().click();
  await expect(empty.locator('.rd-nota')).toHaveCount(1);
  await button(page, 'Notes').click();
  await rack.first().click();
  await cell(page, 5).click();
  await expect(rack).toHaveCount(15);
  await rack.first().click();
  await empty.click();
  await expect(rack).toHaveCount(14);
  await button(page, 'Desfés').click();
  await expect(rack).toHaveCount(15);
  await expect(empty.locator('.rd-nota')).toHaveCount(1);
  await expect(page.locator('.rd-etiqueta')).toContainText('1 moviment');
});

test('retorn al faristol i desfer moviment a moviment', async ({ page }) => {
  await page.goto('./remidoku/');
  const rack = page.locator('.rd-faristol-fitxa');
  const a = cell(page, 0), b = cell(page, 7);
  await rack.first().dblclick();
  await expect(rack).toHaveCount(15);
  await rack.first().dragTo(a);
  await expect(a).toHaveClass(/mobil/);
  await a.dragTo(b);
  await expect(a.locator('.rd-number')).toHaveText('2');
  await b.dragTo(page.locator('.rd-faristol'));
  await expect(rack).toHaveCount(15);
  await button(page, 'Desfés').click();
  await expect(b).toHaveClass(/mobil/);
  await button(page, 'Desfés').click();
  await expect(a).toHaveClass(/mobil/);
  await button(page, 'Desfés').click();
  await expect(rack).toHaveCount(15);
  await expect(button(page, 'Desfés')).toBeDisabled();
});

test('l’historial conserva el progrés i separa els resultats antics', async ({ page }) => {
  await page.goto('./remidoku/');
  await page.locator('.rd-faristol-fitxa').first().click();
  await cell(page, 3).click();
  await openHistory(page);
  await page.locator('.rd-dates button').nth(1).click();
  await expect(board(page)).toBeVisible();
  const minimum = Number((await page.locator('.rd-etiqueta').innerText()).split(' ').pop());
  for (let i = 0; i < minimum; i++) {
    for (const action of ['Pista', 'Mostra', 'Fes-ho']) await button(page, action).click();
  }
  await expect(page.locator('.rd-final')).toBeVisible();
  await expect(page.locator('.rd-final')).toContainText('Repte anterior');
  await page.locator('.rd-final').getByRole('button', { name: 'Repte del dia' }).click();
  await expect(cell(page, 3)).toHaveClass(/mobil/);
  await openHistory(page);
  await expect(page.locator('.rd-dates button').nth(1)).toContainText('✓ Fet');
});

test('exporta el progrés des del selector de dies sense alterar el tauler', async ({ page }) => {
  await page.goto('./remidoku/');
  await expect(board(page)).toBeVisible();
  await page.locator('.rd-faristol-fitxa').first().click();
  await cell(page, 3).click();
  await openHistory(page);
  const rows = await downloadCsv(page);
  await closeHistory(page);
  expect(rows).toHaveLength(1);
  expect(rows[0].slice(0, 5)).toEqual(['2026-12-14', 'Repte del dia', 'Sense acabar', 'Mitjà', '5 × 5']);
  expect(rows[0].slice(6, 10)).toEqual(['1', '15', '', '0']);
  expect(rows[0][11]).toBe('');
  await expect(cell(page, 3)).toHaveClass(/mobil/);
  await button(page, 'Desfés').click();
  await expect(cell(page, 3)).not.toHaveClass(/mobil/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
});

test('les partides a l’atzar tenen progrés propi i no alteren el repte del dia', async ({ page }) => {
  await page.goto('./remidoku/');
  await page.locator('.rd-faristol-fitxa').first().click();
  await cell(page, 3).click();
  const id = await rollDice(page, 'remidoku');
  await expect(board(page)).toBeVisible();
  await expect(page.locator('.rd-etiqueta')).toContainText('0 moviments');
  const minimum = Number((await page.locator('.rd-etiqueta').innerText()).split(' ').pop());
  await button(page, 'Pista').click();
  await button(page, 'Torna al repte del dia').click();
  await expect(cell(page, 3)).toHaveClass(/mobil/);
  // Els daus recuperen la partida a mitges.
  expect(await rollDice(page, 'remidoku')).toBe(id);
  await expect(board(page)).toBeVisible();
  for (let i = 0; i < minimum; i++) {
    for (const action of ['Pista', 'Mostra', 'Fes-ho']) await button(page, action).click();
  }
  const win = page.locator('.mj-win');
  await expect(win.getByRole('img', { name: '2 estrelles de 3' })).toBeVisible();
  await expect(win).toContainText('sense moviments de més');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:remidoku:')))).toBe(false);
  await win.getByRole('button', { name: 'Una altra partida a l’atzar' }).click();
  await expect(page.locator('.rd-etiqueta')).toContainText('0 moviments');
  expect(await rolledBoard(page, 'remidoku')).not.toBe(id);
  await button(page, 'Torna al repte del dia').click();
  await expect(cell(page, 3)).toHaveClass(/mobil/);
});

test('resultats centrats a la tauleta i rellotge persistent', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('./remidoku/');
  await expect(board(page)).toBeVisible();
  await expect(page.locator('.mj-detail time')).not.toHaveText('0:00');
  await page.reload();
  await expect(page.locator('.mj-detail time')).toHaveText(/0:0[1-9]/);
  for (let i = 0; i < 15; i++) {
    for (const action of ['Pista', 'Mostra', 'Fes-ho']) await button(page, action).click();
  }
  for (const [width, height] of [[1024, 768], [768, 1024], [360, 740], [1440, 900], [740, 360]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(async () => {
      const card = (await page.locator('.rd-final').boundingBox())!;
      // Si no hi cap, comença a dalt i la resta es llegeix desplaçant-la.
      return card.height + 24 > height ? Math.abs(card.y - 12) : Math.abs(card.y + card.height / 2 - height / 2);
    }).toBeLessThan(2);
    for (const selector of ['.rd-final', '.rd-final-dades']) {
      const box = (await page.locator(selector).boundingBox())!;
      expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test('retira una fitxa tocant-la i recupera-la amb la fletxa superior', async ({ page }) => {
  await page.goto('./remidoku/');
  const a = cell(page, 0);
  const red = page.locator('.rd-faristol-fitxa').first().locator('.rd-fitxa');
  const color = await red.evaluate(el => getComputedStyle(el).color);
  await page.locator('.rd-faristol-fitxa').first().click();
  await a.click();
  await a.click();
  await button(page, 'Retira').click();
  await expect(a.locator('.rd-number')).toHaveText('2');
  await button(page, 'Desfés').click();
  await expect(a.locator('.tile-red')).toHaveCSS('color', color);
});

test('el bàner de l’inici obre el RemiDoku del dia i la seva classificació, sota la partida del dia', async ({ page }) => {
  await page.goto('./');
  const banner = page.locator('.rd-banner');
  await expect(banner).toContainText('RemiDoku');
  await expect(banner).toContainText('Dilluns · Mitjà · 5×5');
  await expect(banner.getByRole('button', { name: 'RemiDoku del dia' })).toHaveText('Juga');
  await banner.getByRole('button', { name: 'Classificació del RemiDoku' }).click();
  // Les classificacions s'obren pel RemiDoku, el segon joc, just després de la partida del dia.
  const jocs = page.getByRole('tablist', { name: 'Joc' });
  await expect(jocs.getByRole('tab').nth(1)).toHaveText('RemiDoku');
  await expect(jocs.getByRole('tab', { name: 'RemiDoku' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tablist', { name: 'Període' }).getByRole('tab', { name: 'Avui' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.dia-ranking-nota')).toContainText('RemiDoku d’avui');
});
