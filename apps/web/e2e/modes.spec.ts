import { expect, test, type Page } from '@playwright/test';
import { PROFILE_KEY, avanca, comencaDeZero, entraAlJocLliure, obreMenu } from './ajudants';

/**
 * Les tres maneres de jugar de la pantalla d'inici: el joc lliure (que
 * recorda els rivals triats), el repte (unes quantes partides i se sumen els
 * punts) i la lliga (del poble al món, amb els noms de les lligues d'escacs).
 */

const inici = (page: Page) => page.getByRole('button', { name: 'Inici', exact: true });

/** Roba fins que s'acaba la partida i surt el resum del mode. */
async function acabaLaPartida(page: Page, resum: string): Promise<void> {
  for (let i = 0; i < 500; i++) {
    if (await page.locator(resum).isVisible().catch(() => false)) return;
    await avanca(page)
      .click({ timeout: 3000 })
      .catch(() => {});
  }
  await expect(page.locator(resum)).toBeVisible();
}

async function obreNet(page: Page, extra: Record<string, string> = {}): Promise<void> {
  await page.addInitScript((dades) => {
    if (localStorage.getItem('e2e:net')) return;
    for (const key of Object.keys(localStorage)) if (!key.startsWith('remigi:instruccions:')) localStorage.removeItem(key);
    localStorage.setItem('e2e:net', '1');
    localStorage.setItem('remigi:temps-torn', 'cap');
    for (const [clau, valor] of Object.entries(dades)) localStorage.setItem(clau, valor);
  }, extra);
  await page.goto('./');
}

test('en obrir l’app surten les tres maneres de jugar: lliure, repte i lliga', async ({ page }) => {
  await obreNet(page);
  const lliure = page.getByRole('button', { name: 'Joc lliure', exact: true });
  const repte = page.getByRole('button', { name: 'Repte', exact: true });
  const lliga = page.getByRole('button', { name: 'Lliga', exact: true });
  await expect(lliure).toBeVisible();
  const [a, b, c] = await Promise.all([lliure.boundingBox(), repte.boundingBox(), lliga.boundingBox()]);
  const lastMini = (await page.locator('.home-pair').last().boundingBox())!;
  expect(c!.y).toBeGreaterThanOrEqual(lastMini.y + lastMini.height - 1);
  expect(c!.y + c!.height).toBeLessThan(a!.y);
  expect(c!.width).toBeGreaterThan(a!.width + b!.width - 1);
  expect(a!.x).toBeLessThan(b!.x);
  expect(Math.abs(a!.y - b!.y)).toBeLessThan(4);
  const amplada = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(amplada).toBeLessThanOrEqual(0);
});

test('els gràfics del RemiCrack es poden ajustar des de la configuració general i es conserven', async ({ page }) => {
  const key = 'remigi:remicrack:rendiment';
  await obreNet(page, { [key]: 'complet' });
  const settings = page.getByRole('button', { name: 'Configuració', exact: true });
  const graphics = page.getByRole('combobox', { name: 'Gràfics del RemiCrack' });
  await settings.click();
  await expect(graphics).toHaveValue('complet');
  if (page.viewportSize()!.width < 600) {
    await page.setViewportSize({ width: 320, height: 568 });
    const panel = page.locator('.configuracio-pantalla');
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await graphics.selectOption('lleuger');
  await expect(page.locator('html')).toHaveAttribute('data-rc-lleuger', '');
  await page.getByRole('button', { name: 'Tanca la configuració' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-rc-lleuger', '');
  await settings.click();
  await expect(graphics).toHaveValue('lleuger');
  await graphics.selectOption('auto');
  await expect(graphics).toHaveValue('auto');
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBeNull();
});

test('la «i» de la lliga explica com es compten els punts, sense obrir la lliga', async ({ page }) => {
  await obreNet(page);
  const info = page.getByRole('button', { name: 'Com es compten els punts de la lliga' });
  await expect(info).toHaveAttribute('aria-expanded', 'false');
  await info.click();
  const panell = page.locator('#lliga-info');
  await expect(panell).toContainText('suma els punts que els altres tenen a la mà');
  await expect(panell).toContainText('1 punt per cada jugador que acaba per sota teu');
  await expect(panell).toContainText('½ si empateu');
  // Continua a l'inici: la «i» no entra a la lliga.
  await expect(page.getByRole('button', { name: 'Lliga', exact: true })).toBeVisible();
  await info.click();
  await expect(panell).toHaveCount(0);
});

test('el joc lliure recorda els rivals i el nivell triats encara que s’acabi la partida', async ({ page }) => {
  await comencaDeZero(page);
  await obreMenu(page);
  await page.getByRole('button', { name: '3', exact: true }).click();
  await page.locator('.menu-nivell select').selectOption('expert');
  await page.getByRole('button', { name: 'Partida nova' }).click();
  await expect(page.locator('.player')).toHaveCount(4);

  // Sense partida a mitges (com quan se n'acaba una) i tornant a obrir l'app.
  // Primer a l'inici: amb la partida tancada, els bots ja no la tornen a desar.
  await obreMenu(page);
  await inici(page).click();
  await page.evaluate(() => localStorage.removeItem('remigi:game'));
  await page.reload();
  await expect(page.locator('.mode-lliure .mode-estat')).toHaveText('3 rivals · Expert (fixat)');
  await entraAlJocLliure(page);
  await expect(page.locator('.player')).toHaveCount(4);
  await expect(page.locator('.player .tag').filter({ hasText: 'Expert' })).toHaveCount(3);
});

test('des de la partida es torna a l’inici, i la partida es reprèn on era', async ({ page }) => {
  await comencaDeZero(page);
  await avanca(page).click();
  await expect(avanca(page)).toBeEnabled();
  const torn = await page.locator('.turn-line').textContent();
  await obreMenu(page);
  await inici(page).click();
  await expect(page.locator('.mode-lliure .mode-cta')).toHaveText('Continua');
  await entraAlJocLliure(page);
  await expect(page.locator('.turn-line')).toHaveText(torn!);
});

test('el repte suma els punts de totes les partides i no mou el nivell del joc lliure', async ({ page }) => {
  // Tres partides senceres amb fitxes a l'atzar: segons com surten, a la CI
  // passen dels 30 s per defecte. El triple de temps (no se salta res).
  test.slow();
  await obreNet(page);
  await page.getByRole('button', { name: 'Repte', exact: true }).click();
  await page.getByRole('button', { name: '3', exact: true }).first().click();
  await page.getByRole('button', { name: 'Novell', exact: true }).click();
  await page.locator('.tria').filter({ hasText: 'Rivals per partida' }).getByRole('button', { name: '1', exact: true }).click();
  await page.getByRole('button', { name: 'Comença el repte' }).click();

  const num = (text: string | null) => Number(text!.replace('−', '-').replace('+', '').split(' ').pop());
  const signat = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
  const punts: number[] = [];
  let rival = '';
  for (let partida = 1; partida <= 3; partida++) {
    await expect(page.locator('.nivell-mode')).toContainText(`partida ${partida} de 3`);
    await expect(page.locator('.player')).toHaveCount(2);
    await expect(page.locator('.player .tag').filter({ hasText: 'Novell' })).toHaveCount(1);
    // El rival del repte és el mateix a totes les partides.
    const nom = (await page.locator('.player .player-nom').nth(1).textContent())!.trim();
    if (partida === 1) rival = nom;
    else expect(nom).toBe(rival);
    if (partida < 3) {
      // Entre partides, com a la lliga: el resultat en curt, la partida que
      // toca i el compte enrere, amb el total del repte fins ara.
      await acabaLaPartida(page, '.interludi');
      await expect(page.locator('.interludi-jornada')).toContainText(`Partida${partida + 1}/3`);
      await expect(page.locator('.interludi-compte strong')).toHaveText(/^(30|29|28|27)$/);
      // El resultat, simple i visual, en tres pàgines amb tres punts a sota.
      const carrusel = page.locator('.interludi .carrusel');
      await expect(carrusel.locator('.carrusel-punt')).toHaveCount(3);
      expect(await carrusel.evaluate((el) => el.getBoundingClientRect().width)).toBeLessThanOrEqual(
        await page.locator('.interludi').evaluate((el) => el.getBoundingClientRect().width),
      );
      await expect(carrusel.locator('.carrusel-punt').first()).toHaveAttribute('aria-selected', 'true');
      // 1. La partida: qui ha guanyat i una barra per jugador.
      await expect(carrusel.locator('.carrusel-guanyador')).toBeVisible();
      await expect(carrusel.locator('.carrusel-barres li')).toHaveCount(2);
      await expect(carrusel.locator('.carrusel-barres')).toContainText(rival);
      punts.push(num(await carrusel.locator('.carrusel-barres li.jo .carrusel-punts').textContent()));
      const fins = punts.reduce((a, b) => a + b, 0);
      // 2. El repte: el podi amb el total acumulat.
      await carrusel.getByRole('tab', { name: /^Pàgina 2/ }).click();
      await expect(carrusel.locator('.carrusel-punt').nth(1)).toHaveAttribute('aria-selected', 'true');
      await expect(carrusel.locator('.carrusel-podi li.jo .podi-total')).toHaveText(signat(fins));
      await expect(carrusel.locator('.carrusel-diapo').nth(1).locator('.carrusel-titol')).toHaveText(
        partida === 1 ? 'El repte, després d’1 partida' : 'El repte, després de 2 partides',
      );
      // 3. Tàctica.
      await carrusel.getByRole('tab', { name: /^Pàgina 3/ }).click();
      await expect(carrusel.locator('.carrusel-info li').first()).toBeVisible();
      // La primera, sense esperar; la segona, aturant el compte per anar al repte.
      if (partida === 1) await page.getByRole('button', { name: 'Juga ara' }).click();
      else {
        await page.locator('.interludi').getByRole('button', { name: 'Repte', exact: true }).click();
        await page.getByRole('button', { name: 'Juga la partida 3' }).click();
      }
    } else {
      // L'última acaba amb el resum de sempre.
      await acabaLaPartida(page, '.final-repte');
      await expect(page.locator('.final-repte')).toContainText('partida 3 de 3');
      const final = page.locator('.final-repte .carrusel');
      punts.push(num(await final.locator('.carrusel-barres li.jo .carrusel-punts').textContent()));
      // El carrusel cap a la finestra (no l'eixampla).
      const ample = await final.evaluate((el) => el.getBoundingClientRect().width);
      expect(ample).toBeLessThanOrEqual(await page.locator('.game-over').evaluate((el) => el.getBoundingClientRect().width));
      await expect(final.locator('.carrusel-diapo').nth(1).locator('.carrusel-titol')).toHaveText('Resultat del repte');
      await page.getByRole('button', { name: 'Resultat del repte' }).click();
    }
  }

  const total = punts.reduce((a, b) => a + b, 0);
  const signe = total > 0 ? `+${total}` : total < 0 ? `−${Math.abs(total)}` : '0';
  await expect(page.locator('.repte-total')).toContainText(signe);
  await expect(page.locator('.repte-partides li')).toHaveCount(3);
  await expect(page.getByText('Reptes acabats (1)')).toBeVisible();

  // El repte té el seu marcador: l'habilitat del joc lliure no s'ha mogut.
  const perfil = await page.evaluate((clau) => JSON.parse(localStorage.getItem(clau) ?? 'null'), PROFILE_KEY);
  expect(perfil).toMatchObject({ rating: 1100, gamesPlayed: 0 });
});

test('la lliga fa servir la localitat d’El Tauler i els noms de les lligues d’escacs', async ({ page }) => {
  await obreNet(page, {
    chess_leagueCareer: JSON.stringify({ home: { territory: 'cat', municipi: 'Vic' } }),
  });
  await page.getByRole('button', { name: 'Lliga', exact: true }).click();
  const dialeg = page.getByRole('dialog', { name: 'On jugues?' });
  await expect(dialeg).toContainText('El Tauler');
  await expect(dialeg.getByLabel('Municipi')).toHaveValue('Vic');
  await expect(dialeg).toContainText("Lliga Comarcal d'Osona");
  await expect(dialeg).toContainText('Lliga Mundial');
  await dialeg.getByRole('button', { name: 'Desa' }).click();
  await expect(page.locator('.lliga-colocacio')).toContainText('una lliga per sota');
  await page.getByRole('button', { name: 'Comença des de zero' }).click();
  await expect(page.locator('.lliga h2')).toHaveText('Lliga de Vic · Divisió C');
  await expect(page.locator('.lliga-nivell-rivals')).toContainText('Novell · 800');

  // L'escalada és una llista vertical, com una escala: la mundial a dalt i la
  // local a baix, cadascuna amb els grups C, B i A en aquest ordre.
  const nivells = page.locator('.escala-nivell');
  await expect(nivells).toHaveCount(7);
  await expect(nivells.first().locator('.escala-nom')).toHaveText('Lliga Mundial');
  await expect(nivells.nth(5).locator('.escala-nom')).toHaveText("Lliga Comarcal d'Osona");
  await expect(nivells.last().locator('.escala-nom')).toHaveText('Lliga de Vic');
  await expect(nivells.last().locator('.escala-grao strong')).toHaveText(['C', 'B', 'A']);
  await expect(nivells.nth(3).locator('.escala-nom')).toHaveText('Lliga Catalana');
  await expect(nivells.last().locator('.escala-grao[aria-current="step"]')).toHaveText('C800');
  const ys = await nivells.evaluateAll((files) => files.map((f) => f.getBoundingClientRect().top));
  for (let i = 1; i < ys.length; i++) expect(ys[i]).toBeGreaterThan(ys[i - 1]);
  const xs = await nivells.evaluateAll((files) => files.map((f) => Math.round(f.getBoundingClientRect().left)));
  expect(new Set(xs).size).toBe(1);
});

test('una temporada sencera de lliga: jornades, classificació i temporada següent', async ({ page }) => {
  // Moltes jornades seguides: el triple de temps, com el repte.
  test.slow();
  await obreNet(page);
  await page.getByRole('button', { name: 'Lliga', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ara no' }).click();
  await page.getByRole('button', { name: 'Comença des de zero' }).click();
  await expect(page.locator('.lliga h2')).toHaveText('Lliga Local · Divisió C');

  // Partides de tres (dos rivals) i sis jugadors: les jornades no es trien, en surten.
  const tria = (llegenda: string) => page.locator('.tria').filter({ hasText: llegenda });
  await tria('Rivals per partida').getByRole('button', { name: '2', exact: true }).click();
  await tria('Jugadors a la lliga').getByRole('button', { name: '6', exact: true }).click();
  await expect(page.getByRole('button', { name: /jornada (menys|més)/ })).toHaveCount(0);
  await tria('Voltes').getByRole('button', { name: 'Anada i tornada' }).click();
  await expect(page.locator('.lliga-jornades')).toContainText('Seran 6 jornades');
  await tria('Voltes').getByRole('button', { name: 'Una volta' }).click();
  await expect(page.locator('.lliga-jornades')).toContainText('Seran 3 jornades');
  await page.getByRole('button', { name: 'Comença la temporada' }).click();
  await expect(page.locator('.lliga-taula tbody tr')).toHaveCount(6);

  // Jornada 1: en acabar, un minut de relax; «Classificació» atura el compte.
  let rivals = await page.locator('.lliga-rivals strong').allTextContents();
  expect(rivals).toHaveLength(2);
  await page.getByRole('button', { name: 'Juga la jornada 1' }).click();
  // Els rivals de la partida són els del calendari, amb nom i cognom.
  await expect(page.locator('.player .player-nom')).toHaveText(['Jugador', ...rivals]);
  await expect(page.locator('.nivell-mode')).toContainText('jornada 1/3');
  await obreMenu(page);
  await expect(page.locator('.nivell-seccio')).toHaveCount(0);
  await page.locator('.menu-fons').click({ position: { x: 5, y: 5 } });
  await acabaLaPartida(page, '.interludi');
  await expect(page.locator('.interludi-jornada')).toContainText('Jornada2/3');
  await expect(page.locator('.interludi-compte strong')).toHaveText(/^(60|59|58|57)$/);
  rivals = await page.locator('.interludi-rival-text strong').allTextContents();
  expect(rivals).toHaveLength(2);
  // A la vista, sense lliscar: qui ha guanyat i els punts de cadascú a la
  // teva taula (a la primera jornada, encara sense acumulat).
  const marcador = page.locator('.interludi .lliga-marcador');
  await expect(marcador.locator('caption')).toHaveText('Jornada 1: la teva partida');
  await expect(marcador.locator('tbody tr')).toHaveCount(3);
  await expect(marcador.locator('tbody tr.jo')).toContainText('Tu');
  await expect(marcador.locator('.repte-corona')).toHaveCount(1);
  await expect(marcador.locator('thead')).not.toContainText('Total');
  // La part principal és la de sempre; fent lliscar, la classificació.
  const carrusel = page.locator('.interludi .carrusel');
  await expect(carrusel.locator('.carrusel-punt')).toHaveCount(2);
  await expect(carrusel.locator('.carrusel-punt').first()).toHaveAttribute('aria-selected', 'true');
  await expect(carrusel.locator('.carrusel-diapo').first().locator('.interludi-cares')).toBeVisible();
  await carrusel.locator('.carrusel-pista').evaluate((el) => el.scrollTo({ left: el.clientWidth }));
  await expect(carrusel.locator('.carrusel-punt').nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(carrusel.locator('.carrusel-classificacio li.jo')).toContainText('Tu');
  await expect(carrusel.locator('.carrusel-info li').first()).toBeVisible();
  expect(await carrusel.evaluate((el) => el.getBoundingClientRect().width)).toBeLessThanOrEqual(
    await page.locator('.interludi').evaluate((el) => el.getBoundingClientRect().width),
  );
  await page.getByRole('button', { name: 'Classificació' }).click();
  await expect(page.locator('.lliga-rivals strong')).toHaveText(rivals);

  // Jornada 2: el marcador ja porta l'acumulat; «Juga ara» no espera.
  await page.getByRole('button', { name: 'Juga la jornada 2' }).click();
  await acabaLaPartida(page, '.interludi');
  await expect(marcador.locator('caption')).toHaveText('Jornada 2: la teva partida');
  await expect(marcador.locator('thead')).toContainText('Total');
  rivals = await page.locator('.interludi-rival-text strong').allTextContents();
  await page.getByRole('button', { name: 'Juga ara' }).click();
  await expect(page.locator('.player .player-nom')).toHaveText(['Jugador', ...rivals]);
  await expect(page.locator('.nivell-mode')).toContainText('jornada 3/3');

  // L'última jornada acaba amb el resum de sempre.
  await acabaLaPartida(page, '.final-lliga');
  await expect(page.locator('.final-lliga')).toContainText('jornada 3 de 3');
  await expect(page.locator('.final-lliga .lliga-marcador thead')).toContainText('Total');
  await page.getByRole('button', { name: 'Veure el final de la temporada' }).click();

  // Final de temporada: cadascú ha jugat les tres jornades.
  await expect(page.locator('.lliga-final')).toBeVisible();
  await expect(page.locator('.lliga-final-moviment')).toContainText(
    /Continues a la Divisió C de la Lliga Local|Puges a la Divisió B de la Lliga Local/,
  );
  const jugades = await page.locator('.lliga-final .lliga-taula tbody tr td.col-pj').allTextContents();
  if (jugades.length > 0) expect(new Set(jugades)).toEqual(new Set(['3']));
  await expect(page.getByText(/Palmarès \(1 temporada\)/)).toBeVisible();

  await page.getByRole('button', { name: 'Comença la temporada' }).click();
  await expect(page.getByRole('button', { name: 'Juga la jornada 1' })).toBeVisible();

  // La lliga no mou el nivell del joc lliure.
  const perfil = await page.evaluate((clau) => JSON.parse(localStorage.getItem(clau) ?? 'null'), PROFILE_KEY);
  expect(perfil).toMatchObject({ rating: 1100, gamesPlayed: 0 });
});

test('entre jornades: un minut de relax amb el piano de la lliga, i la jornada següent comença sola', async ({ page }) => {
  await page.clock.install();
  await obreNet(page);
  await page.getByRole('button', { name: 'Lliga', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ara no' }).click();
  await page.getByRole('button', { name: 'Comença des de zero' }).click();
  await page.getByRole('button', { name: 'Comença la temporada' }).click();
  await page.getByRole('button', { name: 'Juga la jornada 1' }).click();
  await acabaLaPartida(page, '.interludi');

  // El piano de cua de la lliga (compost en aquell moment) continua durant la pausa.
  await expect(page.locator('.interludi-musica')).toContainText('Sona: piano · Èpic-New Age', { timeout: 15_000 });
  // Les peces no es desen: cap clau de música a part de les preferències.
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k !== 'remigi:musica' && (k.includes('musica') || k.includes('piano'))))).toEqual([]);

  // Amb l'app amagada, el compte enrere no corre.
  const rivals = await page.locator('.interludi-rival-text strong').allTextContents();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(70_000);
  await expect(page.locator('.interludi')).toBeVisible();
  const quiet = Number(await page.locator('.interludi-compte strong').textContent());
  expect(quiet).toBeGreaterThan(50);

  // Si el navegador ha suspès els temporitzadors, en tornar no es descompta
  // l'estona amagada: un salt de temps sense tocs no fa començar la jornada.
  await page.clock.fastForward(60_000);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(1000);
  await expect(page.locator('.interludi')).toBeVisible();
  expect(Number(await page.locator('.interludi-compte strong').textContent())).toBeGreaterThan(quiet - 3);

  // A la vista, a zero comença sola la jornada 2 amb els rivals anunciats.
  await page.clock.runFor(61_000);
  await expect(page.locator('.player .player-nom')).toHaveText(['Jugador', ...rivals]);
  await expect(page.locator('.nivell-mode')).toContainText('jornada 2/3');
});

test('la música entre jornades es pot silenciar i ho recorda', async ({ page }) => {
  await obreNet(page);
  await page.getByRole('button', { name: 'Lliga', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ara no' }).click();
  await page.getByRole('button', { name: 'Comença des de zero' }).click();
  await page.getByRole('button', { name: 'Comença la temporada' }).click();
  await page.getByRole('button', { name: 'Juga la jornada 1' }).click();
  await acabaLaPartida(page, '.interludi');
  await page.locator('.interludi-musica').getByRole('button', { name: 'Silencia' }).click();
  await expect(page.locator('.interludi-musica')).toContainText('Sense música');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:musica') ?? '{}').on)).toBe(false);
});

test('entre partides del repte, 30 segons de relax i la següent comença sola', async ({ page }) => {
  await page.clock.install();
  await obreNet(page);
  await page.getByRole('button', { name: 'Repte', exact: true }).click();
  await page.getByRole('button', { name: '3', exact: true }).first().click();
  await page.getByRole('button', { name: 'Comença el repte' }).click();
  await acabaLaPartida(page, '.interludi');
  await expect(page.locator('.interludi-seguent')).toContainText(/contra .+ i .+, nivell Mitjà/);
  await expect(page.locator('.interludi .carrusel-barres li')).toHaveCount(3);
  // Es passa de pàgina fent lliscar el carrusel.
  const pista = page.locator('.interludi .carrusel-pista');
  await pista.evaluate((el) => el.scrollTo({ left: el.clientWidth * 2 }));
  await expect(page.locator('.interludi .carrusel-punt').nth(2)).toHaveAttribute('aria-selected', 'true');
  await page.clock.runFor(31_000);
  await expect(page.locator('.nivell-mode')).toContainText('partida 2 de 3');
  await expect(page.locator('.rack .tile').first()).toBeVisible();
});

test('en tornar a una partida deixada a mitges, és exactament com era', async ({ page }) => {
  await obreNet(page, { 'remigi:temps-torn': '120' });
  await entraAlJocLliure(page);
  // Roba una fitxa (queda marcada), espera el torn i en deixa una a mig col·locar.
  await avanca(page).click();
  await expect(avanca(page)).toBeEnabled();
  await expect(page.locator('.rack .tile.drawn')).toHaveCount(1);
  const robada = await page.locator('.rack .tile.drawn').getAttribute('aria-label');
  const fitxesTaula = await page.locator('.board .meld .tile').count();
  await page.locator('.rack .tile:not(.drawn)').first().click();
  await page.getByRole('button', { name: '+ Jugada nova' }).click();
  await expect(page.locator('.board .meld .tile')).toHaveCount(fitxesTaula + 1);
  const faristol = await page.locator('.rack .tile').count();

  // El rellotge no torna a començar en obrir i tancar el menú.
  await page.waitForTimeout(2200);
  const abansMenu = Number(await page.locator('.rellotge-segons').textContent());
  expect(abansMenu).toBeLessThan(120);
  await obreMenu(page);
  await page.locator('.menu-fons').click({ position: { x: 5, y: 5 } });
  expect(Number(await page.locator('.rellotge-segons').textContent())).toBeLessThanOrEqual(abansMenu);

  // Surt a l'inici, tanca i torna a obrir l'app, i torna al joc lliure.
  await obreMenu(page);
  await page.getByRole('button', { name: 'Inici', exact: true }).click();
  await page.reload();
  await entraAlJocLliure(page);
  await expect(page.locator('.board .meld .tile')).toHaveCount(fitxesTaula + 1);
  await expect(page.locator('.rack .tile')).toHaveCount(faristol);
  await expect(page.locator('.rack .tile.drawn')).toHaveAttribute('aria-label', robada!);
  expect(Number(await page.locator('.rellotge-segons').textContent())).toBeLessThanOrEqual(abansMenu);
  // I la jugada a mig fer es pot desfer com abans.
  await page.getByRole('button', { name: 'Desfer canvis' }).click();
  await expect(page.locator('.board .meld .tile')).toHaveCount(fitxesTaula);
});

test('a totes les modalitats el perfil té la configuració, amb el mode clar o fosc (per defecte, fosc)', async ({ page }) => {
  await obreNet(page);
  const html = page.locator('html');
  // Sense cap tria, fosc (encara que el sistema sigui clar).
  await expect(html).toHaveAttribute('data-theme', 'dark');
  const fons = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const fosc = await fons();

  // Des de l'inici: la roda de dalt a la dreta obre la configuració general.
  await page.locator('.inici-faristol').getByRole('button', { name: 'Configuració', exact: true }).click();
  const config = page.getByRole('region', { name: 'Configuració' });
  await expect(config.getByRole('group', { name: 'Temps per torn' })).toBeVisible();
  await expect(config.getByRole('group', { name: 'Aspecte de les fitxes' })).toBeVisible();
  await expect(config.getByRole('button', { name: 'Fosc' })).toHaveAttribute('aria-pressed', 'true');
  await config.getByRole('button', { name: 'Clar' }).click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  expect(await fons()).not.toBe(fosc);
  // Es recorda en tornar a obrir l'app.
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'light');

  // El repte i la lliga hi porten amb la mateixa roda, al costat de «Perfil».
  await page.getByRole('button', { name: 'Repte', exact: true }).click();
  await page.getByRole('button', { name: 'Configuració', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Configuració' })).toBeVisible();
  await page.getByRole('button', { name: 'Tanca la configuració' }).click();
  await page.getByRole('button', { name: '← Inici' }).click();
  await page.getByRole('button', { name: 'Lliga', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ara no' }).click();
  await page.getByRole('button', { name: 'Configuració', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Configuració' })).toBeVisible();
  await page.getByRole('button', { name: 'Tanca la configuració' }).click();
  await page.getByRole('button', { name: '← Inici' }).click();

  // I a la partida, al menú del jugador (aquí, el joc lliure).
  await entraAlJocLliure(page);
  await obreMenu(page);
  const menu = page.locator('.menu-usuari').getByRole('region', { name: 'Configuració' });
  await expect(menu.getByRole('button', { name: 'Clar' })).toHaveAttribute('aria-pressed', 'true');
  await menu.getByRole('button', { name: 'Fosc' }).click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await menu.getByRole('button', { name: 'Automàtic' }).click();
  // En automàtic segueix el sistema (el navegador de la prova és clar), i es recorda.
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'light');
});

test('amb la lliga començada, l’inici en diu el nom i la divisió', async ({ page }) => {
  await obreNet(page, { chess_leagueCareer: JSON.stringify({ home: { territory: 'cat', municipi: 'Vic' } }) });
  const targeta = page.getByRole('button', { name: 'Lliga', exact: true });
  await expect(targeta.locator('.mode-lliga-nom')).toHaveCount(0);
  await targeta.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Desa' }).click();
  await page.getByRole('button', { name: 'Comença des de zero' }).click();
  await page.getByRole('button', { name: 'Comença la temporada' }).click();
  await page.getByRole('button', { name: '← Inici' }).click();
  await expect(targeta.locator('.mode-lliga-nom')).toHaveText('Lliga de Vic · Divisió C');
  await expect(targeta.locator('.mode-estat')).toHaveText('Jornada 1/3');
});

test('la configuració es tanca a la vista (Tanca, Esc) sense oferir altres modes', async ({ page }) => {
  await obreNet(page);
  // A l'inici, la roda és un botó propi (a dalt a la dreta) i l'avatar va net; a la partida, l'avatar la porta.
  await expect(page.locator('.inici-jugador .player-color.amb-config')).toHaveCount(0);
  await expect(page.locator('.inici-faristol').getByRole('button', { name: 'Configuració', exact: true })).toBeVisible();

  // Al joc lliure, el menú del jugador: «Tanca» a dalt, i Esc també el tanca.
  await entraAlJocLliure(page);
  await expect(page.locator('.player-obre .player-color.amb-config')).toHaveCount(1);
  await obreMenu(page);
  const menu = page.locator('.menu-usuari');
  await expect(menu.getByRole('button', { name: 'Tanca el menú' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await obreMenu(page);
  await menu.getByRole('button', { name: 'Tanca el menú' }).click();
  await expect(menu).toHaveCount(0);

  await obreMenu(page);
  await expect(menu.getByRole('region', { name: 'Canvia de mode' })).toHaveCount(0);
  await menu.getByRole('button', { name: 'Historial' }).click();
  await expect(page.getByRole('heading', { name: /^Perfil de / })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Canvia de mode' })).toHaveCount(0);
});

test('la configuració recorda el volum, els efectes i les indicacions sense esborrar la partida', async ({ page }) => {
  const key = 'remigi:remicrack-dia:v1';
  const game = { sound: true, training: { played: 5, best: 1200 }, log: [] };
  await obreNet(page, { [key]: JSON.stringify(game), 'remigi:remidoku:gest:v1': '2' });
  const settings = page.getByRole('button', { name: 'Configuració', exact: true });
  await settings.click();
  const volume = page.getByRole('slider', { name: 'Volum de la música' });
  await volume.press('Home');
  await expect(page.getByRole('switch', { name: 'Música' })).not.toBeChecked();
  await volume.press('End');
  await expect(page.getByRole('switch', { name: 'Música' })).toBeChecked();
  await page.getByText('So de cada joc').click();
  await page.getByRole('switch', { name: 'Efectes del RemiCrack del dia' }).click();
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)!), key)).toEqual({ ...game, sound: false });
  await page.getByRole('switch', { name: 'Efectes del RemiDoku' }).click();
  await page.getByRole('button', { name: 'Repeteix', exact: true }).click();
  expect(await page.evaluate(() => localStorage.getItem('remigi:remidoku:gest:v1'))).toBeNull();
  const hand = page.getByRole('switch', { name: 'Indicacions' });
  await hand.click();
  await page.reload();
  await settings.click();
  await expect(hand).not.toBeChecked();
  await expect(volume).toHaveValue('100');
  await page.goto('./remidoku/');
  await expect(page.getByRole('button', { name: 'So', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.rd-tauler')).toBeVisible();
  await page.waitForTimeout(600);
  await expect(page.locator('[data-gest]')).toHaveCount(0);
});

test('tres partides de calibratge, jornada des del perfil i reinici local confirmat', async ({ page }) => {
  test.slow();
  await obreNet(page);
  const open = page.getByRole('button', { name: 'Lliga', exact: true });
  await open.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ara no' }).click();
  await page.getByRole('button', { name: 'Juga el calibratge 1/3' }).click();
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('remigi:lliga')!));
  for (let n = 1; n <= 3; n++) {
    await expect(page.locator('.nivell-mode')).toContainText('partida ' + n + '/3');
    await acabaLaPartida(page, '.final-calibratge');
    await expect.poll(async () => (await read()).career.placement.results.length).toBe(n);
    expect((await read()).season).toBeNull();
    if (n === 1) {
      await page.reload();
      await open.click();
      await page.getByRole('button', { name: 'Juga el calibratge 2/3' }).click();
    } else if (n === 2) await page.getByRole('button', { name: 'Següent partida de calibratge' }).click();
  }
  await page.getByRole('button', { name: 'Veure la lliga inicial' }).click();
  await expect(page.locator('.league-entry')).toContainText('Nivell estimat');
  const tier = (await read()).career.tier;
  await page.getByRole('button', { name: 'Comença la temporada' }).click();
  const { season } = await read();
  expect(season.tier).toBe(tier);
  await page.getByRole('button', { name: 'Torna a començar a la lliga local' }).click();
  await page.getByRole('button', { name: 'Cancel·la' }).click();
  expect((await read()).season.seed).toBe(season.seed);
  await page.getByRole('button', { name: 'Torna a començar a la lliga local' }).click();
  await page.getByRole('button', { name: 'Confirma l’inici' }).click();
  await expect.poll(async () => (await read()).season.seed).not.toBe(season.seed);
  expect((await read()).season.tier).toBe(0);
  await page.locator('.mode-perfil').click();
  await expect(page.locator('.league-opponents')).toContainText('Rivals');
  await page.getByRole('button', { name: 'Juga la jornada 1' }).click();
  await expect(page.locator('.nivell-mode')).toContainText('jornada 1/3');
});
