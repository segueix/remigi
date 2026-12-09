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
    await expect(page).toHaveTitle(new RegExp(`^${mode.title} · `));
  });
}

for (const game of [
  { path: 'remicrack', name: 'RemiCrack' },
  { path: 'tretigis', name: 'Tretigis' },
]) {
  test(`${game.name} té la seva icona i es pot indexar (dades del joc i mapa del lloc)`, async ({ request }) => {
    const html = await (await request.get(`./${game.path}/`)).text();
    const url = `https://eltauler.cat/remigi/${game.path}/`;
    expect(html).toContain(`<link rel="canonical" href="${url}" />`);
    expect(html).toContain('name="robots" content="index, follow');
    expect(html).toMatch(new RegExp(`<title>${game.name} · [^<]+</title>`));
    // La icona pròpia: a la pestanya, a l'iPhone i com a imatge del joc per als cercadors.
    expect(html).toContain('<link rel="icon" href="./icona.svg" type="image/svg+xml" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="./apple-touch-icon.png" />');
    for (const file of ['icona.svg', 'icona-192.png', 'icona-512.png', 'apple-touch-icon.png']) {
      expect((await request.get(`./${game.path}/${file}`)).ok(), file).toBe(true);
    }
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]!);
    expect(ld).toMatchObject({ name: game.name, url, inLanguage: 'ca', isAccessibleForFree: true });
    expect(ld.image[0]).toBe(`${url}icona-512.png`);
    const sitemap = await (await request.get('./sitemap.xml')).text();
    expect(sitemap).toContain(`<loc>${url}</loc>`);
    expect(sitemap).toContain(`<image:loc>${url}icona-512.png</image:loc>`);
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
