import { expect, test } from '@playwright/test';

/**
 * RemiCrack: s'obre des de l'enllaç petit de l'inici, té una graella de 9×9
 * amb daus, moure un dau gasta un moviment i, si l'app es tanca, la partida
 * es reprèn on era.
 */
test('RemiCrack: graella 9×9 amb daus, moure un dau gasta un moviment i la partida es reprèn', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Nivell 1' })).toBeVisible();
  await page.getByRole('button', { name: 'Comença' }).click();

  const cells = page.locator('.remicrack-cel');
  await expect(cells).toHaveCount(81);
  // Les fitxes porten el símbol del color a la cantonada.
  await expect(page.locator('.rc-fitxa .tile-forma').first()).toBeVisible();

  const dau = page.locator('.remicrack-cel[aria-label^="Dau"]').first();
  await expect(dau).toBeVisible();
  const row = Number(await dau.getAttribute('data-fila'));
  const col = Number(await dau.getAttribute('data-col'));
  const vei = page.locator(`.remicrack-cel[data-fila="${row}"][data-col="${col < 8 ? col + 1 : col - 1}"]`);
  await dau.click();
  await vei.click();
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', '19');

  // L'app es tanca i es torna a obrir: la partida es reprèn.
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Partida desada' })).toBeVisible();
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', '19');
});
