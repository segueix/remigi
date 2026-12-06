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

test('el bàner del Tretigis mostra el rècord i porta a la seva classificació', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('remigi:tretigis:record', '1240'));
  await page.goto('./');
  const banner = page.locator('.tretigis-banner');
  await expect(banner).toContainText('El teu rècord: 1.240 punts');
  await expect(banner.getByRole('button', { name: 'Tretigis', exact: true })).toContainText('Supera’l');
  await banner.getByRole('button', { name: 'Classificació del Tretigis' }).click();
  await expect(page.getByRole('tab', { name: 'Tretigis' })).toHaveAttribute('aria-selected', 'true');
  // Des de la partida del dia, en canvi, s'obre la pestanya d'avui.
  await page.getByRole('button', { name: '← Inici' }).click();
  await page.getByRole('button', { name: 'Classificació', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Avui' })).toHaveAttribute('aria-selected', 'true');
});

test('un clic deixa anar només la fitxa que cau; dos o tres clics seguits, les següents', async ({ page, isMobile }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Tretigis', exact: true }).click();
  await page.getByRole('button', { name: 'Comença' }).click();
  const graella = page.locator('.tretigis-tauler');
  const deixaAnar = page.getByRole('button', { name: 'Deixa anar la fitxa' });
  const clic = async () => {
    if (isMobile) await deixaAnar.click({ delay: 0 });
    else await page.keyboard.press('Space');
  };

  // Un clic: una sola fitxa, i la següent continua caient poc a poc.
  await clic();
  await page.waitForTimeout(900);
  await expect(graella).toHaveAttribute('data-colocades', '1');

  // Doble clic: dues fitxes més, una rere l'altra.
  await clic();
  await clic();
  await expect(graella).toHaveAttribute('data-colocades', '3', { timeout: 3000 });
  await page.waitForTimeout(900);
  await expect(graella).toHaveAttribute('data-colocades', '3');

  // Triple clic: tres més.
  await clic();
  await clic();
  await clic();
  await expect(graella).toHaveAttribute('data-colocades', '6', { timeout: 4000 });
  await page.waitForTimeout(900);
  await expect(graella).toHaveAttribute('data-colocades', '6');
});
