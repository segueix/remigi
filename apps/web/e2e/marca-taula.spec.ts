import { expect, test } from '@playwright/test';
import { comencaDeZero } from './ajudants';

test('la marca del feltre és daurada en tema clar i fosc', async ({ page }) => {
  await comencaDeZero(page, 'Jugador');
  const marca = page.locator('.marca-zona .marca-taula');
  await expect(marca).toBeVisible();
  await expect(marca).toHaveText('Remigi');

  for (const tema of ['light', 'dark']) {
    await page.locator('html').evaluate((arrel, valor) => {
      arrel.dataset.theme = valor;
    }, tema);
    await expect(marca).toHaveCSS('color', 'rgb(255, 209, 102)');
    await expect(marca).toHaveCSS('opacity', '1');
  }
});
