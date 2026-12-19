import { expect, test } from '@playwright/test';
import { entraAlJocLliure, obreMenu } from './ajudants';

/**
 * Tretigis: s'obre des de l'inici, la fitxa que cau es mou (fletxes o botons
 * de sota) i les fitxes posades s'intercanvien amb la del costat.
 */
test('el Tretigis s’obre des de l’inici i s’hi pot moure una fitxa posada', async ({ page, isMobile }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Tretigis', exact: true }).click();
  await page.getByRole('button', { name: 'Comença' }).click();
  await expect(page.locator('.tretigis-fitxa.cau')).toBeVisible({ timeout: 6000 });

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
  // Des de la partida del dia, en canvi, s'obre la d'avui de la partida del dia.
  await page.getByRole('button', { name: '← Inici' }).click();
  await page.getByRole('button', { name: 'Classificació', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Partida del dia' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Avui' })).toHaveAttribute('aria-selected', 'true');
});

test('un clic deixa anar només la fitxa que cau; dos o tres clics seguits, les següents', async ({ page, isMobile }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Tretigis', exact: true }).click();
  await page.getByRole('button', { name: 'Comença' }).click();
  await expect(page.locator('.tretigis-fitxa.cau')).toBeVisible({ timeout: 6000 });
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

test('el Tretigis té música i efectes que es poden apagar, i es pot compartir', async ({ page }) => {
  await page.goto('./?partida=tretigis');
  // L'enllaç compartit obre directament el Tretigis (i es treu de l'adreça).
  await expect(page.getByRole('button', { name: 'Comença' })).toBeVisible();
  await expect(page).not.toHaveURL(/partida=tretigis/);

  const musica = page.getByRole('button', { name: 'Música', exact: true });
  await expect(musica).toHaveAttribute('aria-pressed', 'true');
  await musica.click();
  await expect(musica).toHaveAttribute('aria-pressed', 'false');
  const efectes = page.getByRole('button', { name: 'Efectes de so', exact: true });
  await efectes.click();
  await expect(efectes).toHaveAttribute('aria-pressed', 'false');
  // Es recorda en tornar a obrir-lo.
  await page.reload();
  await page.getByRole('button', { name: 'Tretigis', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Música', exact: true })).toHaveAttribute('aria-pressed', 'false');

  // Compartir: el menú del mòbil (aquí, simulat) amb l'enllaç que obre el Tretigis.
  await page.evaluate(() => {
    (window as unknown as { shared: unknown }).shared = null;
    navigator.share = async (data) => {
      (window as unknown as { shared: unknown }).shared = data;
    };
  });
  await page.locator('.tretigis-cap').getByRole('button', { name: /Comparteix/ }).click();
  const shared = (await page.evaluate(() => (window as unknown as { shared: { text: string } }).shared)) as { text: string };
  expect(shared.text).toContain('Tretigis');
  expect(shared.text).toContain('https://eltauler.cat/remigi/tretigis/');
});

test('el Tretigis és a l’inici i, a la dreta dels jugadors, tornar a l’inici', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('e2e:net')) return;
    for (const key of Object.keys(localStorage)) if (!key.startsWith('remigi:instruccions:')) localStorage.removeItem(key);
    localStorage.setItem('e2e:net', '1');
    localStorage.setItem('remigi:temps-torn', 'cap');
  });
  await page.goto('./');
  await entraAlJocLliure(page);

  // El botó d'inici és a la mateixa franja que els jugadors, a la dreta.
  const torna = page.getByRole('button', { name: /Torna a l’inici/ });
  await expect(torna).toBeVisible();
  const jugadors = (await page.locator('ul.players').boundingBox())!;
  const boto = (await torna.boundingBox())!;
  expect(boto.x).toBeGreaterThanOrEqual(jugadors.x + jugadors.width - 1);

  await obreMenu(page);
  await expect(page.locator('.menu-usuari').getByRole('button', { name: 'Tretigis' })).toHaveCount(0);
  // Totes les icones de les opcions són rodones.
  for (const icona of await page.locator('.menu-seccio-icona').all()) {
    const radius = await icona.evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
    const width = await icona.evaluate((el) => el.getBoundingClientRect().width);
    expect(parseFloat(radius)).toBeGreaterThanOrEqual(width / 2 - 1);
  }
  await page.getByRole('button', { name: 'Inici', exact: true }).click();
  await page.getByRole('button', { name: 'Tretigis', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Comença' })).toBeVisible();

  // Torna a la partida, i des de la capçalera, a l'inici.
  await page.getByRole('button', { name: '← Inici' }).click();
  await entraAlJocLliure(page);
  await page.getByRole('button', { name: /Torna a l’inici/ }).click();
  await expect(page.locator('.tretigis-banner')).toBeVisible();
});

test('si l’app es tanca a mitja partida, es reprèn on era i el rècord no es perd', async ({ page, isMobile }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Tretigis', exact: true }).click();
  await page.getByRole('button', { name: 'Comença' }).click();
  await expect(page.locator('.tretigis-fitxa.cau')).toBeVisible({ timeout: 6000 });
  for (let i = 0; i < 3; i++) {
    if (isMobile) await page.getByRole('button', { name: 'Deixa anar la fitxa' }).click();
    else await page.keyboard.press('Space');
    await page.waitForTimeout(450);
  }
  const tauler = page.locator('.tretigis-tauler');
  await expect(tauler).toHaveAttribute('data-colocades', '3');
  const punts = Number(await page.locator('.tretigis-dada').first().locator('strong').textContent());
  expect(punts).toBeGreaterThan(0);
  // El rècord ja és a l'aparell, encara que la partida no s'hagi acabat.
  expect(Number(await page.evaluate(() => localStorage.getItem('remigi:tretigis:record')))).toBeGreaterThanOrEqual(punts);

  // L'app es tanca i es torna a obrir.
  await page.reload();
  await page.getByRole('button', { name: 'Tretigis', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Partida desada' })).toBeVisible();
  await expect(tauler).toHaveAttribute('data-colocades', '3');
  await page.locator('.tretigis-capa').getByRole('button', { name: 'Continua' }).click();
  await expect(page.locator('.tretigis-cel.cau, .tretigis-fitxa.cau').first()).toBeVisible();
});

test('en acabar, el resultat surt gran al centre amb «Torna a jugar» i «Inici», sense tornar sol a l’inici', async ({ page, isMobile }) => {
  test.setTimeout(120_000);
  await page.goto('./');
  await page.getByRole('button', { name: 'Tretigis', exact: true }).click();
  await page.getByRole('button', { name: 'Comença' }).click();
  await expect(page.locator('.tretigis-fitxa.cau')).toBeVisible({ timeout: 6000 });
  const final = page.getByRole('dialog', { name: 'Fi de la partida' });
  for (let i = 0; i < 300 && !(await final.isVisible()); i++) {
    if (isMobile) await page.getByRole('button', { name: 'Deixa anar la fitxa' }).click({ timeout: 2000 }).catch(() => undefined);
    else await page.keyboard.press('Space');
    await page.waitForTimeout(120);
  }
  await expect(final).toBeVisible();
  const resultat = final.locator('.tretigis-resultat');
  await expect(resultat).toBeVisible();
  // El número és al centre de la pantalla.
  const box = (await resultat.boundingBox())!;
  const view = page.viewportSize()!;
  expect(Math.abs(box.x + box.width / 2 - view.width / 2)).toBeLessThan(view.width * 0.1);
  await expect(final.getByRole('button', { name: '← Inici' })).toBeVisible();
  // No es tanca sol: al cap d'una estona continua a la vista.
  await page.waitForTimeout(1500);
  await expect(final).toBeVisible();
  await final.getByRole('button', { name: '↻ Torna a jugar' }).click();
  await expect(final).toBeHidden();
  await expect(page.locator('.tretigis-tauler')).toBeVisible();
});


test('el gest d’intercanvi apareix tres cops abans de la primera fitxa i no torna a sortir', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install();
  await page.goto('./?partida=tretigis');
  const tutorial = page.getByTestId('tretigis-gest');
  const falling = page.locator('.tretigis-fitxa.cau');
  const grid = page.getByRole('grid', { name: 'Graella del Tretigis' });
  for (let i = 1; i <= 4; i++) {
    await page.getByRole('button', { name: 'Comença' }).click();
    if (i <= 3) {
      await expect(tutorial).toBeVisible();
      await expect(tutorial).toHaveCSS('animation-duration', '3.6s');
      await expect(tutorial.locator('svg text')).toHaveText(['5', '3', '2']);
      await expect(falling).toHaveCount(0);
      await page.keyboard.press('Space');
      await page.clock.runFor(2000);
      await expect(tutorial).toBeVisible();
      await expect(falling).toHaveCount(0);
      await expect(grid).toHaveAttribute('data-colocades', '0');
      await page.clock.runFor(1800);
      await expect(tutorial).toHaveCount(0);
    } else {
      await expect(tutorial).toHaveCount(0);
    }
    await expect(falling).toBeVisible();
    await expect(grid).toHaveAttribute('data-colocades', '0');
    expect(await page.evaluate(() => localStorage.getItem('remigi:tretigis:gest-v1'))).toBe(String(Math.min(i, 3)));
    // Simula començar una partida nova en una visita posterior (no reprendre la desada).
    if (i < 4) {
      await page.locator('.tretigis-cap').getByRole('button', { name: '← Inici' }).click();
      await page.evaluate(() => localStorage.removeItem('remigi:tretigis:partida'));
      await page.reload();
      await page.getByRole('button', { name: 'Tretigis', exact: true }).click();
    }
  }
});

test.describe('a la tauleta', () => {
  test.use({ viewport: { width: 810, height: 1080 }, hasTouch: true, isMobile: true });

  test('els botons queden just a sota del tauler, centrats, i el bloc al mig de la pantalla', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: 'Tretigis', exact: true }).click();
    const tauler = (await page.locator('.tretigis-tauler').boundingBox())!;
    const botons = (await page.locator('.tretigis-controls').boundingBox())!;
    // Just a sota del tauler (no al peu de la pantalla) i centrats amb ell.
    expect(botons.y - (tauler.y + tauler.height)).toBeGreaterThanOrEqual(0);
    expect(botons.y - (tauler.y + tauler.height)).toBeLessThan(40);
    expect(Math.abs(botons.x + botons.width / 2 - (tauler.x + tauler.width / 2))).toBeLessThan(2);
    // Sense una franja buida gran a sota dels botons.
    expect(1080 - (botons.y + botons.height)).toBeLessThan(120);
  });
});

test('el Nadal del Tretigis respecta els controls, el moviment reduït i el canvi de mes', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-24T12:00:00Z'));
  await page.goto('./tretigis/');
  const snow = page.locator('.tretigis-tauler > .tretigis-neu');
  await expect(snow).toHaveCSS('pointer-events', 'none');
  const title = page.locator('.tretigis-cap h2');
  await expect(title).toBeVisible();
  expect(await title.evaluate(el => getComputedStyle(el, '::before').backgroundImage)).not.toBe('none');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => snow.evaluate(el => getComputedStyle(el, '::before').animationName)).toBe('none');
  await page.clock.setFixedTime(new Date('2027-01-02T12:00:00Z'));
  await page.reload();
  await expect(title).toBeVisible();
  await expect(page.locator('.tretigis-neu')).toHaveCount(0);
});
