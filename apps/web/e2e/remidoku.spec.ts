import { expect, test, type Page } from '@playwright/test';

/**
 * Remidoku (en proves): s'obre des de l'enllaç discret de baix de tot de
 * l'inici, les fitxes van i tornen del faristol, les pistes porten fins al
 * final i la partida a mitges es reprèn.
 */
async function obreRemidoku(page: Page) {
  await page.goto('./');
  const enllac = page.getByRole('button', { name: 'Remidoku', exact: true });
  await enllac.scrollIntoViewIfNeeded();
  await enllac.click();
  await expect(page.getByText('Una fitxa. Dues jugades. Una única solució.')).toBeVisible();
}

test('l’enllaç discret de l’inici obre el Remidoku i les pistes resolen el primer nivell', async ({ page }) => {
  await obreRemidoku(page);
  await page.getByRole('button', { name: 'Juga: Aventura' }).click();
  await expect(page.getByRole('grid', { name: 'Tauler del Remidoku' })).toBeVisible();
  await expect(page.getByText('Aventura · nivell 1 · Aprenent')).toBeVisible();

  const final = page.getByRole('dialog', { name: 'Trencaclosques resolt' });
  for (let i = 0; i < 30 && !(await final.isVisible()); i++) {
    await page.getByRole('button', { name: 'Pista' }).click();
    await page.getByRole('button', { name: 'Per què?' }).click();
    await page.getByRole('button', { name: /Fes-ho|D’acord/ }).click();
  }
  await expect(final).toBeVisible();
  await expect(page.locator('.rd-missatge')).toContainText('Resolt!');
  await final.getByRole('button', { name: 'Modalitats' }).click();
  await expect(page.locator('.rd-mode-aventura')).toContainText('Nivell 2');
});

test('una fitxa va del faristol al tauler i torna, i la partida es reprèn', async ({ page }) => {
  await obreRemidoku(page);
  await page.getByRole('radio', { name: 'Fàcil' }).click();
  await page.getByRole('button', { name: 'Juga: Relax' }).click();
  const faristol = page.getByRole('listbox', { name: 'Faristol' });
  await expect(faristol).toBeVisible();

  const fitxes = faristol.getByRole('option');
  const abans = await fitxes.count();
  const fitxa = fitxes.first();
  const nom = (await fitxa.getAttribute('aria-label'))!;
  await fitxa.click();
  await expect(fitxa).toHaveAttribute('aria-selected', 'true');

  const buida = page.locator('.rd-casella[aria-label$=": buida"]').first();
  const cela = (await buida.getAttribute('data-cela'))!;
  await buida.click();
  const posada = page.locator(`[data-cela="${cela}"]`);
  await expect(posada).toHaveAttribute('aria-label', new RegExp(`: ${nom}$`));
  await expect(fitxes).toHaveCount(abans - 1);

  // Es reprèn tal com s'ha deixat.
  await page.waitForTimeout(600);
  await obreRemidoku(page);
  await page.getByRole('button', { name: 'Continua: Relax' }).click();
  await expect(page.locator(`[data-cela="${cela}"]`)).toHaveAttribute('aria-label', new RegExp(`: ${nom}$`));

  // Tria la fitxa del tauler i torna-la al faristol.
  await page.locator(`[data-cela="${cela}"]`).click();
  await page.getByRole('button', { name: 'Al faristol' }).click();
  await expect(page.locator(`[data-cela="${cela}"]`)).toHaveAttribute('aria-label', /: buida$/);
  await expect(page.getByRole('listbox', { name: 'Faristol' }).getByRole('option')).toHaveCount(abans);

  // I desfer ho torna a posar.
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(page.locator(`[data-cela="${cela}"]`)).toHaveAttribute('aria-label', new RegExp(`: ${nom}$`));
});

test('entrada directa, notes sense intercanvis i tria de casella abans de la fitxa', async ({ page }) => {
  await page.goto('./remidoku/');
  await page.getByRole('radio', { name: 'Fàcil' }).click();
  await page.getByRole('button', { name: 'Juga: Relax' }).click();
  const rack = page.getByRole('option');
  await expect(rack.first()).toBeVisible();
  const first = await rack.first().getAttribute('aria-label');
  const mobile = page.locator('.rd-casella.mobil').first();
  const initial = await mobile.getAttribute('aria-label');
  const empty = page.locator('.rd-casella[aria-label$=": buida"]').first();
  const id = await empty.getAttribute('data-cela');
  const cell = page.locator(`[data-cela="${id}"]`);
  const notes = page.getByRole('button', { name: 'Notes', exact: true });
  await notes.click();
  await rack.first().click();
  await mobile.click();
  await expect(mobile).toHaveAttribute('aria-label', initial!);
  await cell.click();
  await expect(cell.locator('.rd-nota')).toHaveCount(1);
  await notes.click();
  await cell.click();
  await expect(cell).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.rd-casella.tira').first()).toBeVisible();
  await rack.first().click();
  await expect(cell).toHaveAttribute('aria-label', new RegExp(`: ${first}$`));
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(cell.locator('.rd-nota')).toHaveCount(1);
});

test('un tauler gran es pot reprendre i el nivell de Relax es pot canviar', async ({ page }) => {
  await page.goto('./remidoku/');
  await page.getByRole('radio', { name: 'Expert' }).click();
  await page.getByRole('button', { name: 'Juga: Relax' }).click();
  await expect(page.getByText('Relax · Expert')).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: /Modalitats/ }).click();
  await expect(page.getByRole('button', { name: 'Continua: Relax' })).toBeVisible();
  await page.getByRole('button', { name: 'Canvia de nivell' }).click();
  await page.getByRole('radio', { name: 'Aprenent' }).click();
  await page.getByRole('button', { name: 'Juga: Relax' }).click();
  await expect(page.getByText('Relax · Aprenent')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
