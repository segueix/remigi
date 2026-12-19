import { expect, test, type Browser, type Page } from '@playwright/test';
import { avanca } from './ajudants';

/**
 * La partida del dia: la mateixa per a tothom (mateixa mà, mateix sac i
 * mateixos rivals), es juga un sol cop al dia i compta per jugades si guanyes
 * o pels punts que et queden a la mà si no.
 */

async function obreNet(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if (localStorage.getItem('e2e:net')) return;
    for (const key of Object.keys(localStorage)) if (!key.startsWith('remigi:instruccions:')) localStorage.removeItem(key);
    localStorage.setItem('e2e:net', '1');
    localStorage.setItem('remigi:temps-torn', 'cap');
  });
  await page.goto('./');
}

/** Obre la partida del dia en un navegador net i torna el faristol inicial. */
async function faristolDelDia(browser: Browser): Promise<{ rack: string; rivals: string[] }> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await obreNet(page);
  // El bàner porta directament a la partida.
  await page.getByRole('button', { name: 'Partida del dia', exact: true }).click();
  await expect(page.locator('.rack .tile').first()).toBeVisible();
  const rack = (await page.locator('.rack .tile').allTextContents()).sort().join(',');
  const rivals = (await page.locator('.player .player-nom').allTextContents()).slice(1).map((n) => n.trim());
  await context.close();
  return { rack, rivals };
}

test('la partida del dia té les mateixes fitxes i els mateixos rivals a tots els aparells', async ({ browser }) => {
  const a = await faristolDelDia(browser);
  const b = await faristolDelDia(browser);
  expect(a.rack.split(',')).toHaveLength(14);
  expect(b.rack).toBe(a.rack);
  expect(b.rivals).toEqual(a.rivals);
  // 2 rivals entre setmana; 3 el diumenge (taula de quatre).
  expect([2, 3]).toContain(a.rivals.length);
});

test('la partida del dia es juga un cop: resultat per jugades o punts, i es pot compartir', async ({ page }) => {
  await obreNet(page);
  const banner = page.locator('.dia-boto');
  const juga = page.getByRole('button', { name: 'Partida del dia', exact: true });
  await expect(banner).toContainText('Partida del dia #');
  await expect(juga).toHaveText('Juga');
  await juga.click();

  // Directament a la partida, sense cap pantalla entremig.
  await expect(page.locator('.nivell-mode')).toContainText('Partida del dia #');
  // 2 rivals entre setmana, 3 el diumenge.
  expect([3, 4]).toContain(await page.locator('.player').count());

  // Roba fins que s'acaba la partida.
  for (let i = 0; i < 500; i++) {
    if (await page.locator('.final-dia').isVisible().catch(() => false)) break;
    await avanca(page)
      .click({ timeout: 3000 })
      .catch(() => {});
  }
  const final = page.locator('.final-dia');
  await expect(final).toBeVisible();
  // La finestra de resultats comuna: la xifra i el titular de la partida del dia.
  const finestra = page.locator('.game-over.fr-dia');
  await expect(finestra.locator('.fr-text')).toHaveText(/(Has guanyat!en \d+ jugad(a|es)|No ha pogut ser\d+ punts? a la mà)/);
  await expect(finestra.getByRole('button', { name: 'Comparteix · Em superes?' })).toBeVisible();
  await expect(finestra.getByRole('button', { name: 'Següent repte RemiDoku' })).toBeVisible();
  // Sense compte, on s'entra per sortir al rànquing.
  await expect(final.locator('.dia-posicio')).toContainText('Entra amb Google a dalt de l’inici');

  // Ja està feta: el rànquing ensenya el resultat i no deixa tornar-hi.
  await page.getByRole('button', { name: 'Veure el rànquing' }).click();
  await expect(page.locator('.dia .dia-targeta')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Juga la partida del dia' })).toHaveCount(0);
  // Aquí, només les de la partida del dia; les dels altres jocs, a un clic.
  await expect(page.getByRole('tablist', { name: 'Joc' })).toHaveCount(0);
  await expect(page.getByRole('tablist', { name: 'Període' }).getByRole('tab', { name: 'Avui' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Totes les classificacions' }).click();
  await expect(page.getByRole('heading', { name: 'Classificacions', level: 2 })).toBeVisible();
  await page.getByRole('button', { name: '← Inici' }).click();

  // I en tornar a obrir l'app, el bàner porta al resultat, no a una altra partida.
  await page.reload();
  await expect(juga).toHaveText('Resultat');
  await juga.click();
  await expect(page.locator('.dia .dia-targeta')).toBeVisible();
  await page.getByRole('button', { name: 'Següent repte RemiDoku' }).click();
  await expect(page.locator('.rd')).toBeVisible();
});

test('l’enllaç compartit obre directament la partida del dia; a dalt de l’inici, entrar amb Google', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('e2e:net')) return;
    for (const key of Object.keys(localStorage)) if (!key.startsWith('remigi:instruccions:')) localStorage.removeItem(key);
    localStorage.setItem('e2e:net', '1');
  });
  await page.goto('./?partida=dia');
  await expect(page.locator('.nivell-mode')).toContainText('Partida del dia #');
  // L'adreça queda neta: recarregar no hi torna.
  expect(page.url()).not.toContain('partida=dia');
  await page.goto('./');
  await expect(page.locator('.inici-faristol .inici-google')).toHaveText('Entra amb Google');
});

test('el bàner explica com funciona i porta a les classificacions de tots els jocs', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('e2e:net')) return;
    for (const key of Object.keys(localStorage)) if (!key.startsWith('remigi:instruccions:')) localStorage.removeItem(key);
    localStorage.setItem('e2e:net', '1');
  });
  await page.goto('./');
  const info = page.getByRole('button', { name: 'Com funciona' });
  await info.click();
  await expect(page.locator('#dia-info')).toContainText('mateixes fitxes inicials');
  await expect(page.locator('#dia-info')).toContainText('sense rellotge');
  await info.click();
  await expect(page.locator('#dia-info')).toHaveCount(0);
  await page.getByRole('button', { name: 'Classificació', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Classificacions', level: 2 })).toBeVisible();
  // A dalt, el joc; a sota, el període (només quan n'hi ha més d'un).
  const jocs = page.getByRole('tablist', { name: 'Joc' });
  const periodes = page.getByRole('tablist', { name: 'Període' });
  await expect(jocs.getByRole('tab')).toHaveText(['Partida del dia', 'RemiDoku', 'RemiQuatre', 'RemiGlífic', 'RemiPonts', 'RemiCrack del dia', 'Tretigis', 'RemiCrack', 'Remigi TV']);
  await expect(jocs.getByRole('tab', { name: 'Partida del dia' })).toHaveAttribute('aria-selected', 'true');
  await expect(periodes.getByRole('tab')).toHaveText(['Avui', 'Ahir', 'Setmana', 'Mes', 'Ratxes']);
  await expect(periodes.getByRole('tab', { name: 'Avui' })).toHaveAttribute('aria-selected', 'true');
  // L'explicació, plegada a «Com es compta».
  await page.getByText('Com es compta').click();
  await expect(page.locator('.dia-ranking-nota')).toContainText('menys jugades');
  // El RemiDoku, just després de la partida del dia: avui i ahir.
  await jocs.getByRole('tab', { name: 'RemiDoku' }).click();
  await expect(periodes.getByRole('tab')).toHaveText(['Avui', 'Ahir']);
  await expect(page.locator('.dia-ranking-nota')).toContainText('RemiDoku d’avui');
  await periodes.getByRole('tab', { name: 'Ahir' }).click();
  await expect(page.locator('.dia-ranking-nota')).toContainText('RemiDoku d’aquell dia');
  // El RemiCrack del dia: avui, ahir i la setmana.
  await jocs.getByRole('tab', { name: 'RemiCrack del dia' }).click();
  await expect(periodes.getByRole('tab')).toHaveText(['Avui', 'Ahir', 'Setmana']);
  // La del RemiCrack diu a quin nivell és cadascú (un sol període: sense selector).
  await jocs.getByRole('tab', { name: 'RemiCrack', exact: true }).click();
  await expect(periodes).toHaveCount(0);
  await expect(page.locator('.dia-ranking-nota')).toContainText('nivell on és cada jugador');
  // La classificació d'estrelles explica que es guanyen amb els jeroglífics de la TV.
  await jocs.getByRole('tab', { name: 'Remigi TV' }).click();
  await expect(page.locator('.dia-ranking-nota')).toContainText('jeroglífics');
  await expect(page.locator('.dia-ranking-nota')).toContainText('Remigi TV');
});

test('la partida del dia no té rellotge encara que el joc lliure en tingui', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('e2e:net')) return;
    for (const key of Object.keys(localStorage)) if (!key.startsWith('remigi:instruccions:')) localStorage.removeItem(key);
    localStorage.setItem('e2e:net', '1');
    localStorage.setItem('remigi:temps-torn', '60');
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Partida del dia', exact: true }).click();
  await expect(page.locator('.rack .tile').first()).toBeVisible();
  await expect(page.locator('.rellotge-torn')).toHaveCount(0);
});
