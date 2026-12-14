import { expect, test, type Page } from '@playwright/test';

const board = (page: Page) => page.getByRole('grid', { name: 'Tauler del Remidoku' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const cell = (page: Page, i: number) => page.locator('[data-cela="' + i + '"]');

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
});

test('l’inici obre només la partida del dia i les pistes la resolen sense repetir-la', async ({ page }) => {
  await page.goto('./');
  await button(page, 'Remidoku').click();
  await expect(board(page)).toBeVisible();
  await expect(page.locator('.rd-resum')).toContainText('Partida del dia');
  await expect(page.locator('.rd-missatge')).toContainText('marc daurat');
  await expect(page.locator('.rd-etiqueta')).toContainText('Mínim 11');
  for (let i = 0; i < 11; i++) {
    for (const action of ['Pista', 'Mostra', 'Fes-ho']) await button(page, action).click();
  }
  const final = page.getByRole('dialog', { name: 'Trencaclosques resolt' });
  await expect(final.locator('dd')).toHaveText(['11', '11', '11', /^\d+:\d{2}$/]);
  await expect(page.locator('.rd-resum')).toContainText('Ratxa 1');
  await expect(page.locator('.rd-score')).toContainText('punts');
  await expect(page.locator('.rd-jo')).toContainText('Tu');
  await expect(button(page, 'Veure els 50 primers')).toBeVisible();
  await page.goto('./remidoku/');
  await expect(final).toBeVisible();
  await expect(board(page)).toHaveCount(0);
  await page.clock.setFixedTime(new Date('2026-12-14T23:00:01Z'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(board(page)).toBeVisible();
  await expect(page.locator('.rd-resum')).toContainText('Dimarts 15/12');
  await expect(page.locator('.rd-resum')).toContainText('Ratxa 1');
});

test('un intercanvi només val entre veïnes i es conserva en tornar', async ({ page }) => {
  await page.goto('./remidoku/');
  const a = cell(page, 0), b = cell(page, 5);
  await expect(a).toBeVisible();
  const first = await a.innerText(), second = await b.innerText();
  await a.click();
  await expect(b).toHaveClass(/veina/);
  await cell(page, 7).click();
  await expect(page.locator('.rd-missatge')).toContainText('sense diagonals');
  await expect(page.locator('.rd-etiqueta')).toContainText('0 moviments');
  await b.click();
  await expect(b).toHaveText(first);
  await expect(a).toHaveText(second);
  await page.reload();
  await expect(b).toHaveText(first);
  await button(page, 'Reinicia').click();
  await expect(b).toHaveText(second);
  await expect(page.locator('.rd-etiqueta')).toContainText('1 moviment');
});

test('les notes i el faristol només van als buits, i desfer manté el recompte', async ({ page }) => {
  await page.goto('./remidoku/');
  const rack = page.getByRole('listbox', { name: 'Faristol' }).getByRole('option');
  await expect(rack).toHaveCount(10);
  const empty = cell(page, 3);
  await button(page, 'Notes').click();
  await empty.click();
  await rack.first().click();
  await expect(empty.locator('.rd-nota')).toHaveCount(1);
  await button(page, 'Notes').click();
  await rack.first().click();
  await cell(page, 0).click();
  await expect(rack).toHaveCount(10);
  await empty.click();
  await expect(rack).toHaveCount(9);
  await button(page, 'Desfés').click();
  await expect(rack).toHaveCount(10);
  await expect(empty.locator('.rd-nota')).toHaveCount(1);
  await expect(page.locator('.rd-etiqueta')).toContainText('1 moviment');
});

test('el marc segueix la fitxa i el faristol admet arrossegament sense doble clic automàtic', async ({ page }) => {
  await page.goto('./remidoku/');
  const rack = page.locator('.rd-faristol-fitxa');
  await rack.first().dblclick();
  await expect(rack).toHaveCount(10);
  const a = cell(page, 5), b = cell(page, 6);
  await a.click();
  await b.click();
  await expect(b).toHaveClass(/inicial/);
  await expect(a).not.toHaveClass(/mobil/);
  await b.dragTo(a);
  await expect(a).toHaveClass(/inicial/);
  await rack.first().dragTo(b);
  await expect(rack).toHaveCount(9);
  await a.dragTo(b);
  await expect(b).toHaveClass(/inicial/);
  await expect(a).not.toHaveClass(/inicial/);
  await a.click();
  await cell(page, 22).click();
  await expect(cell(page, 22)).toHaveClass(/inicial/);
  await cell(page, 3).click();
  await expect(cell(page, 3)).toHaveClass(/mobil/);
});

test('l’historial conserva el progrés i separa els resultats antics', async ({ page }) => {
  await page.goto('./remidoku/');
  await page.locator('.rd-faristol-fitxa').first().click();
  await cell(page, 3).click();
  await page.getByText('Historial', { exact: true }).click();
  await page.locator('.rd-dates button').nth(1).click();
  await expect(board(page)).toBeVisible();
  const minimum = Number((await page.locator('.rd-etiqueta').innerText()).split(' ').pop());
  for (let i = 0; i < minimum; i++) {
    for (const action of ['Pista', 'Mostra', 'Fes-ho']) await button(page, action).click();
  }
  await expect(page.locator('.rd-final')).toBeVisible();
  await expect(page.locator('.rd-classificacio')).toHaveCount(0);
  await button(page, 'Torna a avui').click();
  await expect(cell(page, 3)).toHaveClass(/mobil/);
  await expect(page.locator('.rd-resum')).toContainText('Ratxa 0');
  await page.getByText('Historial', { exact: true }).click();
  await expect(page.locator('.rd-dates button').nth(1)).toContainText('✓ Fet');
});

test('pràctica il·limitada, progrés diari independent i exportació sense perfil', async ({ page }) => {
  await page.goto('./remidoku/');
  await page.locator('.rd-faristol-fitxa').first().click();
  await cell(page, 3).click();
  await button(page, 'Mitjà').click();
  await expect(board(page)).toBeVisible();
  await expect(page.locator('.rd-resum')).toContainText('Pràctica lliure');
  await expect(page.locator('.rd-casella')).toHaveCount(25);
  await button(page, 'Difícil').click();
  await expect(page.locator('.rd-casella')).toHaveCount(36);
  await button(page, 'Pista').click();
  await button(page, 'Torna a avui').click();
  await expect(cell(page, 3)).toHaveClass(/mobil/);
  await page.getByText('Historial', { exact: true }).click();
  const download = page.waitForEvent('download');
  await button(page, 'Exporta l’historial (JSON)').click();
  const file = await download;
  const { readFile } = await import('node:fs/promises');
  const data = JSON.parse(await readFile(await file.path(), 'utf8'));
  expect(data.sessions.map((s: { mode: string }) => s.mode)).toEqual(['daily', 'practice', 'practice']);
  expect(data.sessions[0].actions[0]).toMatchObject({ kind: 'move', to: 3 });
  expect(data.sessions[1].actions[0].kind).toBe('hint');
  expect(JSON.stringify(data)).not.toMatch(/playerName|email|uid/);
});

test('la pràctica es resol, es pot repetir i no altera la ratxa', async ({ page }) => {
  await page.goto('./remidoku/');
  await button(page, 'Mitjà').click();
  await expect(board(page)).toBeVisible();
  const minimum = Number((await page.locator('.rd-etiqueta').innerText()).split(' ').pop());
  for (let i = 0; i < minimum; i++) {
    for (const action of ['Pista', 'Mostra', 'Fes-ho']) await button(page, action).click();
  }
  await expect(page.locator('.rd-score')).toBeVisible();
  await expect(page.locator('.rd-classificacio')).toHaveCount(0);
  await button(page, 'Una altra partida').click();
  await expect(page.locator('.rd-etiqueta')).toContainText('0 moviments');
  await button(page, 'Torna a avui').click();
  await expect(page.locator('.rd-resum')).toContainText('Ratxa 0');
});

test('resultats centrats a la tauleta i rellotge persistent', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('./remidoku/');
  await expect(board(page)).toBeVisible();
  await expect(page.locator('.rd-time')).not.toHaveText('0:00');
  await page.reload();
  await expect(page.locator('.rd-time')).toHaveText(/0:0[1-9]/);
  for (let i = 0; i < 11; i++) {
    for (const action of ['Pista', 'Mostra', 'Fes-ho']) await button(page, action).click();
  }
  for (const [width, height] of [[1024, 768], [768, 1024], [360, 740]]) {
    await page.setViewportSize({ width, height });
    for (const selector of ['.rd-final', '.rd-final-dades', '.rd-classificacio']) {
      const box = (await page.locator(selector).boundingBox())!;
      expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test('les inicials mostren fletxes i llisquen un pas amb un gest curt', async ({ page }) => {
  await page.goto('./remidoku/');
  const a = cell(page, 5), b = cell(page, 6);
  await a.click();
  await expect(b).toHaveAttribute('data-arrow', '→');
  await a.click();
  await expect(cell(page, 7)).not.toHaveClass(/veina/);
  const pos = (await a.boundingBox())!;
  await page.mouse.move(pos.x + pos.width * .45, pos.y + pos.height / 2);
  await page.mouse.down();
  await page.mouse.move(pos.x + pos.width * .85, pos.y + pos.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(b).toHaveClass(/inicial/);
  await expect(a).not.toHaveClass(/mobil/);
  await expect(page.locator('.rd-etiqueta')).toContainText('1 moviment');
  await button(page, 'Desfés').click();
  await expect(a).toHaveClass(/inicial/);
});
