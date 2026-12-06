import { expect, test } from '@playwright/test';

/**
 * Tretigis: s'obre des de l'inici, la fitxa que cau es mou (fletxes o botons
 * de sota) i les fitxes posades s'intercanvien amb la del costat.
 */
test('el Tretigis s’obre des de l’inici i s’hi pot moure una fitxa posada', async ({ page, isMobile }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Tretigis', exact: true }).click();
  await page.getByRole('button', { name: 'Comença' }).click();

  // La graella acaba a la sisena columna: cap espai buit que sembli una columna més.
  const tauler = (await page.locator('.tretigis-tauler').boundingBox())!;
  const ultima = (await page.locator('[data-fila="9"][data-col="5"]').boundingBox())!;
  expect(tauler.x + tauler.width - (ultima.x + ultima.width)).toBeLessThan(12);

  // Dues fitxes a les columnes de l'esquerra.
  for (let i = 0; i < 2; i++) {
    for (let k = 0; k < 2 - i; k++) {
      if (isMobile) await page.getByRole('button', { name: 'Mou la fitxa a l’esquerra' }).click();
      else await page.keyboard.press('ArrowLeft');
    }
    if (isMobile) await page.getByRole('button', { name: 'Deixa anar la fitxa' }).click();
    else await page.keyboard.press('Space');
    await page.waitForTimeout(400);
  }

  const a = page.locator('[data-fila="9"][data-col="0"]');
  const b = page.locator('[data-fila="9"][data-col="1"]');
  const [labelA, labelB] = [await a.getAttribute('aria-label'), await b.getAttribute('aria-label')];
  expect(labelA).not.toBe('Buida');
  expect(labelB).not.toBe('Buida');

  await a.click();
  await expect(a).toHaveAttribute('aria-selected', 'true');
  await b.click();
  await expect(a).toHaveAttribute('aria-label', labelB!);
  await expect(b).toHaveAttribute('aria-label', labelA!);
  // La fitxa moguda continua triada per seguir-la movent.
  await expect(b).toHaveAttribute('aria-selected', 'true');
});
