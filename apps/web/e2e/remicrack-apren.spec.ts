import { test, expect } from '@playwright/test';

test.use({ contextOptions: { reducedMotion: 'reduce' } });
test('vídeo a demanda, capítols, benvinguda i guia opcional', async ({ page }) => {
  test.setTimeout(90000);
  const requests: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('apren-v4.mp4')) requests.push(req.url());
  });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
  await page.goto('./remicrack/');
  await expect(button('Com es juga?')).toBeVisible();
  await button('Juga el nivell 1').click();
  const link = button('Aprèn a jugar en 1 minut');
  await expect(link).toBeVisible();
  expect(requests).toHaveLength(0);
  // Si el Chromium no descodifica H.264, l’avís d’error substitueix els
  // capítols tan aviat com arriben els bytes. Comprovem primer el menú
  // mentre s’espera el vídeo i deixem passar la resposta real tot seguit.
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/apren-v4.mp4', async (route) => {
    await gate;
    await route.continue();
  }, { times: 1 });
  const video = page.locator('.rc-apren video');
  try {
    await link.click();
    await expect(button('0:00 Presentació')).toBeVisible();
    await expect(button('0:05 El trio')).toBeVisible();
    await expect.poll(() => requests.length).toBeGreaterThan(0);
  } finally {
    release();
  }
  if (await page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'))) {
    await expect.poll(() => video.evaluate((v) => (v as HTMLVideoElement).readyState)).toBeGreaterThan(0);
    await expect.poll(() => video.evaluate((v) => (v as HTMLVideoElement).duration)).toBeGreaterThan(54.3);
    expect(await video.evaluate((v) => (v as HTMLVideoElement).duration)).toBeLessThan(55.5);
    await button('0:18 El faristol').click();
    await expect.poll(() => video.evaluate((v) => (v as HTMLVideoElement).currentTime)).toBeGreaterThanOrEqual(18);
  }
  await button('Tanca ×').click();
  await button('Juga amb guia · 3 jugades').click();
  const hand = page.locator('.rc-guia-dit');
  await expect(hand).toBeVisible();
  for (let i = 0; i < 2; i++) {
    const pos = await hand.evaluate((el) => [parseFloat(el.style.left), parseFloat(el.style.top)]);
    await page.mouse.click(pos[0]!, pos[1]!);
    if (!i) await expect(page.locator('.remicrack-cel[aria-selected=true]')).toHaveCount(1);
  }
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', '19');
  // Una cadena excepcional ja pot haver acabat el nivell.
  const next = page.locator('.rc-guia, .rc-capa-final');
  await expect(next.first()).toBeVisible({ timeout: 45000 });
  if (!(await hand.count())) return;
  await expect(page.locator('.rc-guia')).toContainText('2/3');
  await button('Salta').click();
  await expect(hand).toHaveCount(0);
  await button('Com es juga').click();
  await link.click();
  await button('Tanca ×').click();
  await button('Entesos').click();
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', '19');
  await button('Camí').click();
  await button('Com es juga?').click();
  await button('Tanca ×').click();
  await button('Juga el nivell 1').click();
  await expect(button('Continua')).toBeVisible();
  await expect(link).toHaveCount(0);
});

test('els tocs no seleccionen el text ni desplacen els botons del RemiCrack', async ({ page }) => {
  await page.goto('./remicrack/');
  const play = page.getByRole('button', { name: 'Juga el nivell 1', exact: true });
  await expect(play).toBeVisible();
  await expect(play).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)');
  await expect(page.locator('.rc-mapa-on')).toHaveCSS('user-select', 'none');
  await play.click();
  const link = page.getByRole('button', { name: 'Aprèn a jugar en 1 minut' });
  await expect(link.locator('span').first()).toHaveCSS('user-select', 'none');
  await expect(link).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)');
  await link.hover();
  const before = await link.boundingBox();
  await page.mouse.down();
  expect(await link.boundingBox()).toEqual(before);
  await page.mouse.up();
  const close = page.getByRole('button', { name: 'Tanca ×' });
  await expect(close).toBeVisible();
  await expect(close).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)');
  await page.keyboard.press('Escape');
  await expect(close).toHaveCount(0);
  await link.focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('.rcn-dialog button:focus-visible')).toHaveCSS('outline-style', 'solid');
});
