import { expect, test } from '@playwright/test';

/*
 * Remigi TV sense veus ni música: la prova no ha de sortir a la xarxa (Matxa
 * és un servei en línia). Els comentaris es llegeixen igual al rètol.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'remigi:tv:preferencies',
      JSON.stringify({ voices: false, music: false, accent: 'central', speed: 2 }),
    );
  });
});

test('Remigi TV retransmet una partida en directe amb comentaris', async ({ page }) => {
  const matxa: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('matxa')) matxa.push(request.url());
  });
  await page.goto('./');
  await page.getByRole('button', { name: /Remigi TV/ }).click();
  await expect(page.getByText('Encara no n’hi ha cap')).toBeVisible();
  await page.getByRole('button', { name: /Partida en directe/ }).click();
  // Presentació de les dues veus i, de seguida, la primera jugada al rètol.
  await expect(page.locator('.tv-comentari.tv-ella').first()).toContainText('Remigi TV');
  await expect(page.locator('.tv-comentari.tv-ell').first()).toContainText('Comença');
  await expect(page.locator('.tv-retol')).toContainText('Torn', { timeout: 20_000 });
  await expect(page.locator('.tv-jugador')).toHaveCount(4);
  // Es pot aturar i continuar.
  await page.getByRole('button', { name: '⏸ Pausa' }).click();
  await expect(page.getByRole('button', { name: '▶ Continua' })).toBeVisible();
  await page.getByRole('button', { name: 'Torna a la graella' }).click();
  await expect(page.getByRole('button', { name: /Partida en directe/ })).toBeVisible();
  expect(matxa).toEqual([]);
});

test('la partida que es juga s’enregistra per a Remigi TV', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Joc lliure', exact: true }).click();
  await expect(page.locator('.rack .tile').first()).toBeVisible();
  // Uns quants torns: la gravació a mitges ja hi és.
  const avanca = page.getByRole('button', { name: /^(Avançar|Acabar jugada)$/ });
  for (let i = 0; i < 2; i++) {
    await avanca.click();
    await expect(avanca).toBeEnabled();
  }
  const moves = await page.evaluate(
    () => (JSON.parse(localStorage.getItem('remigi:tv:enregistrant:lliure') ?? 'null') as { moves: string[] } | null)?.moves.length ?? 0,
  );
  expect(moves).toBeGreaterThan(0);
});
