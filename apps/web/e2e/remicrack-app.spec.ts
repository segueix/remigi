import { expect, test } from '@playwright/test';

/*
 * RemiCrack com a app a banda: el bàner de l'inici (damunt del Tretigis) i
 * l'entrada `remicrack/`, amb el manifest propi, que obre directament el camí
 * dels nivells i ofereix instal·lar-lo.
 */

test('inici: el bàner del RemiCrack és damunt del Tretigis i porta al joc', async ({ page }) => {
  await page.goto('./');
  const banner = page.locator('.rc-banner');
  await expect(banner).toBeVisible();
  const remicrack = await banner.boundingBox();
  const tretigis = await page.locator('.tretigis-banner').boundingBox();
  expect(remicrack!.y + remicrack!.height).toBeLessThanOrEqual(tretigis!.y);
  // L'enllaç per tenir-lo com a app porta a l'entrada pròpia.
  await expect(banner.getByRole('link', { name: 'Tingues-lo com a app' })).toHaveAttribute('href', '/remigi/remicrack/');
  await banner.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'RemiCrack' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Juga el nivell \d+$/ })).toBeVisible();
});

test('entrada remicrack/: manifest propi, obre el camí i ofereix instal·lar-lo', async ({ page }) => {
  await page.goto('./remicrack/');
  await expect(page.getByRole('heading', { name: 'RemiCrack' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Juga el nivell \d+$/ })).toBeVisible();

  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await page.request.get(new URL(href!, page.url()).toString())).json();
  expect(manifest.name).toBe('RemiCrack');
  expect(manifest.display).toBe('standalone');
  for (const icon of manifest.icons as { src: string }[]) {
    const response = await page.request.get(new URL(icon.src, new URL(href!, page.url())).toString());
    expect(response.ok(), icon.src).toBe(true);
  }

  // Sense l'avís del navegador no hi ha botó; quan arriba, sí.
  const instal = page.getByRole('button', { name: 'Instal·la l’app' });
  await expect(instal).toHaveCount(0);
  await page.evaluate(() => {
    const event = Object.assign(new Event('beforeinstallprompt'), {
      prompt: async () => {},
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    window.dispatchEvent(event);
  });
  await expect(instal).toBeVisible();
  await instal.click();
  await expect(instal).toHaveCount(0);
});

test('app RemiCrack instal·lada: sense «Inici» del Remigi', async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = (query: string) =>
      query.includes('display-mode: standalone')
        ? ({ matches: true, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } as unknown as MediaQueryList)
        : original(query);
  });
  await page.goto('./remicrack/');
  await expect(page.getByRole('button', { name: /^Juga el nivell \d+$/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Inici' })).toHaveCount(0);
});

test.describe('iPhone', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  });

  test('a l’iPhone, «Instal·la l’app» explica com fer-ho i la finestra es tanca amb un toc', async ({ page }) => {
    await page.goto('./remicrack/');
    await page.getByRole('button', { name: 'Instal·la l’app' }).click();
    const finestra = page.getByRole('dialog', { name: 'RemiCrack a la pantalla d’inici' });
    await expect(finestra).toBeVisible();
    await finestra.getByRole('button', { name: 'Entesos' }).click();
    await expect(finestra).toHaveCount(0);
  });
});
