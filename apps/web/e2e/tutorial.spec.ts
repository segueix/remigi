import { expect, test, type Page } from '@playwright/test';

async function obreNet(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if (localStorage.getItem('e2e:net')) return;
    for (const key of Object.keys(localStorage)) if (!key.startsWith('remigi:instruccions:')) localStorage.removeItem(key);
    localStorage.setItem('e2e:net', '1');
    localStorage.setItem('remigi:temps-torn', 'cap');
  });
  await page.goto('./');
}

test('la capçalera de l’inici: el jugador obre l’historial, la roda la configuració i no hi ha botons repetits', async ({ page }) => {
  await obreNet(page);
  const dock = page.locator('.inici-faristol');
  // Un sol botó per a l'historial (la píndola del jugador) i un per a la configuració.
  await expect(dock.getByRole('button', { name: 'Historial', exact: true })).toHaveCount(1);
  await expect(dock.getByRole('button', { name: 'Configuració', exact: true })).toHaveCount(1);
  await expect(dock.locator('.player-color.amb-config')).toHaveCount(0);
  // Cap botó del dock no surt del faristol ni se superposa al nom del joc.
  const faristol = (await dock.boundingBox())!;
  const nom = (await dock.locator('.inici-nom h1').boundingBox())!;
  for (const boto of await dock.locator('.inici-compte button, .inici-dreta button, .inici-dreta a').all()) {
    const caixa = (await boto.boundingBox())!;
    expect(caixa.x).toBeGreaterThanOrEqual(faristol.x);
    expect(caixa.x + caixa.width).toBeLessThanOrEqual(faristol.x + faristol.width + 0.5);
    const solapa = caixa.x < nom.x + nom.width && caixa.x + caixa.width > nom.x && caixa.y < nom.y + nom.height && caixa.y + caixa.height > nom.y;
    expect(solapa).toBe(false);
  }

  await dock.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^Perfil de / })).toBeVisible();
  await page.getByText('Edita el perfil', { exact: true }).click();
  await page.getByLabel('El teu nom').fill('Can Nyero');
  await page.getByRole('button', { name: 'Desa', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Perfil de Can Nyero' })).toBeVisible();
  // De l'historial a la configuració, amb la mateixa roda.
  await page.getByRole('button', { name: 'Configuració', exact: true }).click();
  const config = page.locator('.configuracio-pantalla');
  await expect(config.getByRole('heading', { name: 'Configuració' })).toBeVisible();
  for (const grup of ['Aspecte', 'Partida', 'Música i aparença', 'Dades']) {
    await expect(config.getByRole('heading', { name: grup, exact: true })).toBeVisible();
  }
  await expect(config.getByText(/^(Compte|Ajuda|Mà guia)$/)).toHaveCount(0);
  await expect(config.locator('#cfg-partida').getByRole('switch', { name: 'Indicacions' })).toBeVisible();
  // Els tres retrats conserven les franges i indiquen quin perfil de música i colors està actiu.
  const edats = config.getByRole('radiogroup', { name: 'Música i aparença' });
  await expect(edats.getByRole('radio')).toHaveCount(3);
  await expect(edats.locator('.cfg-edat svg.avatar-edat')).toHaveCount(3);
  await expect(edats.getByRole('radio')).toHaveText(['Joves', 'Adults', 'Grans']);
  await expect(edats.locator('.cfg-triat')).toHaveCount(1);
  await expect(edats.getByRole('radio', { name: '41–60 anys' })).toHaveAttribute('aria-checked', 'true');
  await edats.getByRole('radio', { name: '61 anys o més' }).click();
  await expect(edats.getByRole('radio', { name: '61 anys o més' })).toHaveAttribute('aria-checked', 'true');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:musica') ?? '{}').edat)).toBe('gran');
  const musica = config.getByRole('switch', { name: 'Música' });
  await expect(musica).toHaveAttribute('aria-checked', 'true');
  // No hi ha accés a les peces compostes: no es desen.
  await expect(config.getByText('Música infinita')).toHaveCount(0);
  await musica.click();
  await expect(musica).toHaveAttribute('aria-checked', 'false');
  await page.keyboard.press('Escape');
  await expect(config).toHaveCount(0);
  await expect(page.locator('.inici-jugador strong')).toHaveText('Can Nyero');
});

test('el tutorial: bàner sota els reptes per a qui no ha jugat, exercicis amb fitxes i les maneres de jugar', async ({ page }) => {
  await obreNet(page);
  const baner = page.getByRole('button', { name: /^Com es juga: / });
  const [b, reptes] = await Promise.all([baner.boundingBox(), page.locator('.reptes-dia').boundingBox()]);
  expect(b!.y).toBeGreaterThanOrEqual(reptes!.y + reptes!.height - 1);
  await expect(baner).toContainText('Aprèn a jugar en 1 minut');
  await baner.click();

  const tuto = page.getByRole('dialog', { name: 'Benvingut al Remigi' });
  await expect(tuto).toBeVisible();
  await tuto.getByRole('button', { name: 'Comença' }).click();

  // El grup: una tria dolenta tremola i torna; la bona, «Grup!».
  const grup = page.getByRole('dialog', { name: 'El grup' });
  await expect(grup.getByRole('button', { name: 'Salta' })).toBeVisible();
  for (const name of ['7 vermell', '5 blau', '7 negre']) await grup.getByRole('button', { name }).click();
  await expect(grup.getByRole('status')).toHaveText('Han de ser el mateix número.');
  await expect(grup.locator('.tuto-faristol .tile')).toHaveCount(5);
  for (const name of ['7 vermell', '7 blau', '7 negre']) await grup.getByRole('button', { name }).click();
  await expect(grup.getByRole('status')).toContainText('Grup!');
  await grup.getByRole('button', { name: 'Següent' }).click();

  // Es pot tancar a mitges i el bàner diu on t'has quedat.
  await page.getByRole('button', { name: 'Tanca el tutorial' }).click();
  await expect(baner).toContainText('Continua el tutorial');
  await expect(baner).toContainText('Pas 3 de 7');
  await baner.click();
  await expect(page.getByRole('dialog', { name: 'L’escala' })).toBeVisible();

  // Els punts de dalt porten a qualsevol pas: l'últim, les maneres de jugar.
  await page.getByRole('button', { name: 'Pas 7: Maneres de jugar' }).click();
  const modes = page.getByRole('dialog', { name: 'Maneres de jugar' });
  await expect(modes.locator('.tuto-mode')).toHaveCount(8);
  await modes.getByRole('button', { name: /^RemiDoku/ }).click();
  await expect(modes).toHaveCount(0);
  await expect(page.locator('.rd-cap')).toBeVisible();
});

test('la música i el so tenen el mateix botó a totes les seccions', async ({ page }) => {
  await obreNet(page);
  await page.getByRole('button', { name: 'Tretigis', exact: true }).click();
  const tretigis = page.locator('.tretigis-cap');
  await expect(tretigis.getByRole('button', { name: 'Música', exact: true }).locator('svg.icona')).toBeVisible();
  await expect(tretigis.getByRole('button', { name: 'Efectes de so', exact: true }).locator('svg.icona')).toBeVisible();
  await expect(tretigis.locator('.boto-so')).toHaveCount(2);
  await page.getByRole('button', { name: '← Inici' }).click();

  await page.getByRole('button', { name: 'RemiDoku del dia' }).first().click();
  const remidoku = page.locator('.rd-cap');
  const so = remidoku.getByRole('button', { name: 'So', exact: true });
  await expect(so).toHaveClass(/boto-so/);
  await expect(so.locator('svg.icona')).toBeVisible();
  await so.click();
  await expect(so).toHaveAttribute('aria-pressed', 'false');
  // Cap emoji de so a les capçaleres.
  await expect(remidoku).not.toContainText('🔊');
});
