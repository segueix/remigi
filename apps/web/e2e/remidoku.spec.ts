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
