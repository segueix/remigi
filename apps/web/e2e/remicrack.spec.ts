import { expect, test } from '@playwright/test';

// Amb «reduir el moviment», les animacions (i les cadenes llargues) van més de pressa.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

/**
 * RemiCrack: s'obre des de l'enllaç petit de l'inici, té una graella de 9×9
 * amb daus, moure un dau gasta un moviment i, si l'app es tanca, la partida
 * es reprèn on era.
 */
test('RemiCrack: graella 9×9 amb daus, jugar una pista, el dau roda i la partida es reprèn', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Nivell 1' })).toBeVisible();
  await page.getByRole('button', { name: 'Comença' }).click();

  const cells = page.locator('.remicrack-cel');
  await expect(cells).toHaveCount(81);
  // Les fitxes porten el símbol del color a la cantonada.
  await expect(page.locator('.rc-fitxa .tile-forma').first()).toBeVisible();

  // No hi ha pistes automàtiques: només si es demanen, i n'hi ha un nombre limitat.
  await page.waitForTimeout(5500);
  await expect(page.locator('.remicrack-cel.pista')).toHaveCount(0);
  await page.getByRole('button', { name: /^Pista \(en queden 3\)/ }).click();
  await expect(page.locator('.remicrack-cel.pista')).toHaveCount(2);
  await expect(page.getByRole('button', { name: /^Pista \(en queden 2\)/ })).toBeDisabled();
  // Els llindars de les estrelles són a la vista: objectiu, 1,5 vegades i el doble.
  await expect(page.locator('.rc-llindars')).toContainText('★★★ 12.000');
  await expect(page.getByRole('button', { name: 'Efectes sonors' })).toHaveAttribute('aria-pressed', 'true');

  // Es juga la pista: abans d'esclatar, les peces del motiu parpellegen.
  const pista = page.locator('.remicrack-cel.pista');
  await pista.nth(0).click();
  await pista.nth(1).click();
  await expect(page.locator('.remicrack-cel.motiu').first()).toBeVisible();
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', '19');
  // Amb les cadenes, una sola jugada pot passar el primer nivell: llavors se'n comença un altre.
  const superat = page.getByRole('dialog', { name: 'Nivell superat' });
  await expect(page.getByRole('button', { name: /^Pista \(en queden 2\)/ }).or(superat)).toBeVisible({ timeout: 30000 });
  await expect(async () => {
    if (await superat.isVisible()) return;
    await expect(page.getByRole('button', { name: /^Pista \(en queden 2\)/ })).toBeEnabled();
  }).toPass({ timeout: 60000 });
  const nivellSuperat = await superat.isVisible();
  if (nivellSuperat) await superat.getByRole('button', { name: /^Nivell/ }).click();
  const abans = Number(await page.locator('[data-moviments]').getAttribute('data-moviments'));

  const dau = page.locator('.remicrack-cel[aria-label^="Dau"]').first();
  await expect(dau).toBeVisible();
  const row = Number(await dau.getAttribute('data-fila'));
  const col = Number(await dau.getAttribute('data-col'));
  const vei = page.locator(`.remicrack-cel[data-fila="${row}"][data-col="${col < 8 ? col + 1 : col - 1}"]`);
  await dau.click();
  await vei.click();
  // El dau roda (un cub en 3D) fins a la casella veïna.
  await expect(page.locator('.rc-cub')).toBeVisible();
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', String(abans - 1));
  // Les dades de la partida es van omplint al voltant del tauler.
  await expect(page.getByText('Daus esclatats')).toBeVisible();
  await expect(page.locator('[data-moviments]')).toBeVisible();

  // L'app es tanca i es torna a obrir: la partida es reprèn.
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Partida desada' })).toBeVisible();
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', String(abans - 1));
  // La pista gastada no torna (en un nivell nou, n'hi ha de noves).
  if (!nivellSuperat) await expect(page.getByRole('button', { name: /^Pista \(en queden 2\)/ })).toBeEnabled({ timeout: 15000 });
});
