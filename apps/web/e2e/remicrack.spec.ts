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
  // Amb les cadenes, una sola jugada pot arribar a l'objectiu: surt l'avís i es continua jugant.
  const superat = page.getByRole('dialog', { name: 'Objectiu aconseguit' });
  await expect(page.getByRole('button', { name: /^Pista \(en queden 2\)/ }).or(superat)).toBeVisible({ timeout: 30000 });
  await expect(async () => {
    if (await superat.isVisible()) return;
    await expect(page.getByRole('button', { name: /^Pista \(en queden 2\)/ })).toBeEnabled();
  }).toPass({ timeout: 60000 });
  if (await superat.isVisible()) await superat.getByRole('button', { name: 'Continua jugant' }).click();
  const nivellSuperat = false;
  const abans = Number(await page.locator('[data-moviments]').getAttribute('data-moviments'));

  const dau = page.locator('.remicrack-cel[aria-label^="Dau"]').first();
  await expect(dau).toBeVisible();
  const row = Number(await dau.getAttribute('data-fila'));
  const col = Number(await dau.getAttribute('data-col'));
  const vei = page.locator(`.remicrack-cel[data-fila="${row}"][data-col="${col < 8 ? col + 1 : col - 1}"]`);
  // Es vigila si en algun moment apareix el cub (amb «reduir el moviment» dura molt poc).
  await page.evaluate(() => {
    const w = window as unknown as { rodat?: boolean };
    w.rodat = false;
    new MutationObserver(() => {
      if (document.querySelector('.rc-cub, .remicrack-cel.xoca')) w.rodat = true;
    }).observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  await dau.click();
  await vei.click();
  // El dau roda (un cub en 3D) fins a la casella veïna (o, si la veïna també és un dau, xoquen).
  await expect.poll(() => page.evaluate(() => (window as unknown as { rodat?: boolean }).rodat)).toBe(true);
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

test('en arribar a l’objectiu, el nivell no s’acaba sol: es pot acabar ara o continuar', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await page.getByRole('button', { name: 'Comença' }).click();
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', '20');
  // Una partida desada a 100 punts de l'objectiu.
  await page.goto('./');
  await page.evaluate(() => {
    const g = JSON.parse(localStorage.getItem('remigi:remicrack:partida')!);
    g.score = g.target - 100;
    localStorage.setItem('remigi:remicrack:partida', JSON.stringify(g));
  });
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(page.locator('.rc-regla')).toContainText('El nivell s’acaba quan gastes els 20 moviments');
  await page.getByRole('button', { name: /^Pista \(/ }).click();
  const pista = page.locator('.remicrack-cel.pista');
  await pista.nth(0).click();
  await pista.nth(1).click();
  const avis = page.getByRole('dialog', { name: 'Objectiu aconseguit' });
  await expect(avis).toBeVisible({ timeout: 60000 });
  await expect(avis).toContainText('et queden 19 moviments');
  // Continuar: es torna a jugar, amb el botó per acabar quan es vulgui.
  await avis.getByRole('button', { name: 'Continua jugant' }).click();
  await expect(avis).toBeHidden();
  const acaba = page.getByRole('button', { name: /^Acaba el nivell \(\+1\.900\)/ });
  await expect(acaba).toBeEnabled();
  await acaba.click();
  const final = page.getByRole('dialog', { name: 'Nivell superat' });
  await expect(final).toContainText('19 moviments de sobres');
  await expect(final).toContainText('19 moviments sobrants × 100');
});
