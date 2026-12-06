import { expect, test } from '@playwright/test';

const modes = [
  { path: 'partida-del-dia', title: 'Partida del dia', description: 'mateixes fitxes' },
  { path: 'tretigis', title: 'Tretigis', description: 'trios i escales' },
];

for (const mode of modes) {
  test(`l’enllaç de ${mode.title} té una targeta pròpia i obre la modalitat`, async ({ page, request }) => {
    const path = `./${mode.path}/`;
    const response = await request.get(path);
    expect(response.ok()).toBe(true);
    const html = await response.text();
    const publicUrl = `https://eltauler.cat/remigi/${mode.path}/`;
    const imagePath = `compartir/${mode.path}-v1.jpg`;
    expect(html).toContain(`property="og:title" content="${mode.title} · Remigi"`);
    expect(html).toMatch(new RegExp(`property="og:description" content="[^"]*${mode.description}`));
    expect(html).toContain(`property="og:url" content="${publicUrl}"`);
    expect(html).toContain(`property="og:image" content="https://eltauler.cat/remigi/${imagePath}"`);
    const image = await request.get(`./${imagePath}`);
    expect(image.ok()).toBe(true);
    expect(image.headers()['content-type']).toContain('image/jpeg');
    expect((await image.body()).subarray(0, 3).toString('hex')).toBe('ffd8ff');

    await page.goto(path);
    if (mode.path === 'tretigis') {
      await expect(page.getByRole('button', { name: 'Comença', exact: true })).toBeVisible();
    } else {
      await expect(page.locator('.nivell-mode')).toContainText('Partida del dia #');
    }
    await expect(page).toHaveTitle(`${mode.title} · Remigi`);
  });
}

test('les adreces compartides també obren el joc sense connexió', async ({ context, page }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.locator('.mode-card').first()).toBeVisible();

  // La Partida del dia queda desada amb el seu HTML. Tretigis, encara no
  // visitat, reutilitza l'app desada sense canviar l'adreça del mode.
  await page.goto('./partida-del-dia/');
  await expect(page.locator('.nivell-mode')).toContainText('Partida del dia #');
  await context.setOffline(true);
  await page.reload();
  await expect(page).toHaveTitle('Partida del dia · Remigi');
  await expect(page.locator('.nivell-mode')).toContainText('Partida del dia #');
  await page.goto('./tretigis/');
  await expect(page.getByRole('button', { name: 'Comença', exact: true })).toBeVisible();
  await page.goto('./');
  await expect(page.locator('.mode-card').first()).toBeVisible();
});
