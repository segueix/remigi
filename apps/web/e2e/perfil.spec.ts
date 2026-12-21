import { dailyId, puzzle, solutions } from '../src/remiquatre/game';
import { expect, test } from '@playwright/test';
import {
  avanca,
  comencaDeZero,
  entraAlJocLliure,
  jugaContra,
  obreMenu,
  PROFILE_KEY,
  robaFinsAlFinal,
  tancaMenu,
} from './ajudants';

const habilitat = (page: import('@playwright/test').Page) =>
  page.evaluate((clau) => JSON.parse(localStorage.getItem(clau) ?? 'null')?.rating, PROFILE_KEY);

test('el perfil es conserva en tancar i reobrir', async ({ page }) => {
  await comencaDeZero(page, 'Anna');
  await expect(page.locator('.player .player-nom').first()).toHaveText('Anna');
  expect(await habilitat(page)).toBe(1100);

  await page.reload();
  await entraAlJocLliure(page);
  await expect(page.locator('.player .player-nom').first()).toHaveText('Anna');
});

test('els oponents proposats pugen amb l’habilitat', async ({ page }) => {
  await comencaDeZero(page);
  await obreMenu(page);
  await expect(page.locator('.suggestion')).toContainText('Novell, Novell');
  await tancaMenu(page);

  await page.evaluate((clau) => {
    const perfil = JSON.parse(localStorage.getItem(clau)!);
    // Simula un perfil antic, que encara no tenia el mig graó adaptatiu:
    // en aquest cas el nivell s'ha de reconstruir a partir de l'Elo.
    delete perfil.adaptiveStep;
    delete perfil.adaptiveCalibrating;
    localStorage.setItem(clau, JSON.stringify({ ...perfil, rating: 1600 }));
  }, PROFILE_KEY);
  await page.reload();
  await entraAlJocLliure(page);
  await obreMenu(page);
  await expect(page.locator('.suggestion')).toContainText('1600 (Expert)');
});

test('el nivell es pot canviar manualment des del menú', async ({ page }) => {
  await comencaDeZero(page);
  await page.evaluate((clau) => {
    const perfil = JSON.parse(localStorage.getItem(clau)!);
    localStorage.setItem(
      clau,
      JSON.stringify({ ...perfil, adaptiveStep: 4, adaptiveCalibrating: false, rating: 1200 }),
    );
  }, PROFILE_KEY);
  await page.reload();
  await entraAlJocLliure(page);
  await obreMenu(page);

  await page.getByRole('button', { name: 'Canvia manualment' }).click();
  await page.getByLabel('Habilitat').fill('1375');
  await page.getByLabel('Partides jugades').fill('22');
  await page.getByLabel('Victòries').fill('12');
  await page.getByRole('button', { name: 'Desa nivell' }).click();

  await expect(page.locator('.menu-habilitat')).toContainText('1375');
  await expect
    .poll(async () =>
      page.evaluate((clau) => JSON.parse(localStorage.getItem(clau) ?? 'null'), PROFILE_KEY),
    )
    .toMatchObject({ rating: 1375, gamesPlayed: 22, wins: 12 });
});

test('un enllaç de eltauler.cat permet importar el nivell amb un toc', async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
  await page.goto('./?nivell=1460&partides=31&victories=18');

  await expect(page.getByRole('dialog', { name: 'Importa aquest nivell de Remigi?' })).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText('1460');
  await page.getByRole('button', { name: 'Importa nivell' }).click();

  await expect(page.getByRole('dialog', { name: 'Importa aquest nivell de Remigi?' })).toHaveCount(0);
  await expect
    .poll(async () =>
      page.evaluate((clau) => JSON.parse(localStorage.getItem(clau) ?? 'null'), PROFILE_KEY),
    )
    .toMatchObject({ rating: 1460, gamesPlayed: 31, wins: 18 });
  expect(page.url()).not.toContain('nivell=');
  expect(page.url()).not.toContain('partides=');
});

test('cada partida mou l’habilitat i queda a l’historial', async ({ page }) => {
  await comencaDeZero(page);
  await jugaContra(page, 2);
  expect(await robaFinsAlFinal(page)).toBe(true);

  const desprésDeJugar = await habilitat(page);
  expect(desprésDeJugar).not.toBe(1100);

  // El sistema s'adapta: el final anuncia els rivals de la partida següent.
  await expect(page.locator('.seguents-rivals')).toContainText('pròxims rivals');

  // El resum es pot tancar per inspeccionar exactament com ha quedat la partida.
  await page.getByRole('button', { name: 'Veure tauler final' }).click();
  await expect(page.locator('.board')).toBeVisible();
  await expect(page.locator('.turn-line')).toContainText('Partida acabada');
  await expect(page.getByRole('button', { name: 'Veure resultat final' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Avançar' })).toHaveCount(0);

  // I es pot tornar al resultat sense perdre l'estat final del tauler.
  await page.getByRole('button', { name: 'Veure resultat final' }).click();
  await expect(page.getByRole('button', { name: 'Una altra partida' })).toBeVisible();

  // Del final de la partida s'entra directament a l'historial.
  await page.getByRole('button', { name: 'Historial' }).click();
  const perfilFinal = await page.evaluate(
    (clau) => JSON.parse(localStorage.getItem(clau) ?? 'null'),
    PROFILE_KEY,
  );
  if (perfilFinal?.adaptiveCalibrating) {
    await expect(page.locator('.stat-habilitat')).toContainText('Calibrant');
    await expect(page.locator('.stats')).not.toContainText(String(desprésDeJugar));
  } else {
    await expect(page.locator('.stats')).toContainText(String(desprésDeJugar));
  }
  await expect(page.locator('.history li')).toHaveCount(1);

  // I d'allà es torna a la taula.
  await page.getByRole('button', { name: 'Tanca i torna a la partida' }).click();
  await expect(page.getByRole('button', { name: 'Una altra partida' })).toBeVisible();
});

test('es pot reiniciar només el nivell i tornar a la calibració de Novell', async ({ page }) => {
  await comencaDeZero(page, 'Anna');
  await page.evaluate((clau) => {
    const perfil = JSON.parse(localStorage.getItem(clau)!);
    localStorage.setItem(
      clau,
      JSON.stringify({
        ...perfil,
        rating: 1400,
        gamesPlayed: 12,
        wins: 7,
        adaptiveStep: 6,
        adaptiveCalibrating: false,
      }),
    );
  }, PROFILE_KEY);
  await page.reload();
  await entraAlJocLliure(page);

  await obreMenu(page);
  await expect(page.locator('.nivell-seccio')).toContainText('Nivell i rivals');
  await page.getByRole('button', { name: 'Reinicia nivell i torna a calibrar' }).click();
  await expect(page.getByText('Vols tornar a començar la calibració des de Novell?')).toBeVisible();
  await page.getByRole('button', { name: 'Sí, reinicia el nivell' }).click();

  await expect(page.locator('.menu-habilitat')).toContainText('Calibrant el teu nivell');
  await expect(page.locator('.menu-habilitat')).not.toContainText('1100');
  await expect(page.locator('.suggestion')).toContainText('Novell, Novell');
  await expect
    .poll(async () =>
      page.evaluate((clau) => JSON.parse(localStorage.getItem(clau) ?? 'null'), PROFILE_KEY),
    )
    .toMatchObject({
      name: 'Anna',
      rating: 1100,
      gamesPlayed: 12,
      wins: 7,
      adaptiveStep: 0,
      adaptiveCalibrating: true,
    });
});

test('una partida a mitges es continua sola en tornar a obrir', async ({ page }) => {
  await comencaDeZero(page);
  await jugaContra(page, 1);

  for (let i = 0; i < 4; i++) {
    await avanca(page).click();
    await page.waitForTimeout(60);
  }
  const torn = await page.locator('.turn-line').textContent();
  const fitxes = await page.locator('.rack .tile').count();

  // Es tanca la pestanya i es torna a obrir: la partida és exactament on era.
  await page.reload();
  await entraAlJocLliure(page);
  await expect(page.locator('.turn-line')).toHaveText(torn!);
  await expect(page.locator('.rack .tile')).toHaveCount(fitxes);
});

test('reiniciar el perfil demana confirmació i torna a començar de zero', async ({ page }) => {
  await comencaDeZero(page, 'Anna');
  await page.evaluate((clau) => {
    const perfil = JSON.parse(localStorage.getItem(clau)!);
    localStorage.setItem(clau, JSON.stringify({ ...perfil, rating: 1600 }));
  }, PROFILE_KEY);
  await page.reload();
  await entraAlJocLliure(page);

  // El reinici viu a la configuració (la roda de l'historial hi porta).
  await obreMenu(page);
  await page.getByRole('button', { name: 'Historial' }).click();
  await page.getByRole('button', { name: 'Configuració', exact: true }).click();
  await page.getByRole('button', { name: 'Reinicia el perfil' }).click();
  await expect(page.getByText(/Segur que vols esborrar/)).toBeVisible();
  await page.getByRole('button', { name: 'Sí, esborra’l' }).click();

  // El perfil es torna a crear de zero, amb el nom de casa i l'habilitat inicial.
  await expect
    .poll(async () =>
      page.evaluate((clau) => JSON.parse(localStorage.getItem(clau) ?? 'null'), PROFILE_KEY),
    )
    .toMatchObject({ name: 'Jugador', rating: 1100, gamesPlayed: 0 });
});

test('la força exacta segueix el número i queda congelada en reprendre', async ({ page }) => {
  await comencaDeZero(page, 'Anna');
  await page.evaluate((key) => {
    const profile = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...profile, rating: 1130, adaptiveStep: 8, adaptiveCalibrating: false, ratedGames: 3 }));
    localStorage.removeItem('remigi:game');
  }, PROFILE_KEY);
  await page.reload();
  await entraAlJocLliure(page);
  await expect(page.locator('.player .tag').filter({ hasText: 'Fàcil–Mitjà' })).toHaveCount(2);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('remigi:game') ?? 'null')?.setup.opponentRatings)).toEqual([1130, 1130]);
  await page.evaluate((key) => {
    const profile = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...profile, rating: 1500 }));
  }, PROFILE_KEY);
  await page.reload();
  await entraAlJocLliure(page);
  await expect(page.locator('.player .tag').filter({ hasText: 'Fàcil–Mitjà' })).toHaveCount(2);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('remigi:game') ?? 'null')?.setup.opponentRatings)).toEqual([1130, 1130]);
});

test('el perfil global combina els desats, separa els entrenaments i conserva el nivell de joc', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-18T12:00:00Z'));
  await page.addInitScript(board => {
    const daily = Object.fromEntries(Array.from({ length: 10 }, (_, i) =>
      ['2026-12-' + String(18 - i).padStart(2, '0'), { hints: 0, moves: 30, minimum: 25, seconds: 100 + i }]));
    localStorage.setItem('remigi:remidoku:diari:v4', JSON.stringify({ daily, archive: { '2026-12-07': { hints: 0, moves: 25 } } }));
    localStorage.setItem('remigi:remiquatre:v1', JSON.stringify({ daily: { '2026-12-17': { board, moves: 15, seconds: 73 } } }));
    localStorage.setItem('remigi:remicrack-dia:v1', JSON.stringify({ training: { played: 5, best: 700 } }));
    localStorage.setItem('remigi:remicrack', JSON.stringify({ level: 2, best: 1220 }));
    localStorage.setItem('remigi:tretigis:record', '750');
    localStorage.setItem('remigi:partides', JSON.stringify(['dia', 'lliga'].map((mode, i) =>
      ({ mode, id: mode, at: Date.now() - i * 60000, won: true, rivals: ['Rival'], accuracy: 85 }))));
  }, solutions(puzzle(dailyId('2026-12-17')))[0]);
  await page.goto('./');
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.locator('.journey-level')).toContainText('Nivell global 2');
  await expect(page.locator('.journey-level')).toContainText('5 de 45 medalles');
  await expect(page.locator('.journey-figures b')).toHaveText(['11', '10', '10', '0']);
  await page.getByRole('button', { name: '28 dies' }).click();
  await expect(page.locator('.journey-days button')).toHaveCount(28);
  await page.locator('.journey-days button').nth(26).click();
  await expect(page.locator('.journey-day')).toContainText('RemiQuatre · 15 moviments');
  await page.locator('.journey-medals summary').click();
  await expect(page.locator('.journey-pins')).toContainText('Hivern 2026–2027');
  await page.locator('.journey-games summary').filter({ hasText: 'RemiDoku' }).click();
  await expect(page.locator('.journey-games .journey-comparison')).toContainText('5 anteriors');
  await page.getByLabel('Filtra les partides').selectOption('lliga');
  await expect(page.locator('.history li')).toHaveCount(1);
  await expect(page.locator('.history li')).toContainText('Lliga');
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(await habilitat(page)).toBe(1100);
});

test('Togans té una corba i una ratxa pròpies sense alterar el RemiGraons ni els reptes diaris', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-20T12:00:00Z'));
  await page.addInitScript(() => {
    const first = { day: '2026-12-19', level: 0, seconds: 90, hints: 1, tiles: 30 };
    const expert = { ...first, level: 18, day: '2026-12-20', seconds: 60, hints: 0 };
    const last = { ...expert, level: 175, seconds: 120 };
    localStorage.setItem('remigi:togans:progres:v2', JSON.stringify({
      best: { 0: first }, recent: [first], days: [first.day],
    }));
    localStorage.setItem('remigi:togans:progres:v3', JSON.stringify({
      best: { 18: expert, 175: last }, recent: [last, expert], days: [expert.day],
    }));
  });
  await page.goto('./');
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.locator('.journey-level')).toContainText('1 de 45 medalles');
  await expect(page.locator('.journey-figures b')).toHaveText(['0', '0', '0', '0']);
  const games = page.locator('.journey-games details');
  await expect(games.filter({ hasText: 'RemiGraons' }).locator('summary')).toContainText('0 de 60');
  const game = games.filter({ hasText: 'Togans' });
  await expect(game.locator('summary')).toContainText('2 de 176');
  await game.locator('summary').click();
  await expect(game.locator('dd')).toHaveText(['2', '2', '2', '1']);
  await expect(game).toContainText('Repte 216');
  await game.getByRole('slider').press('ArrowLeft');
  await expect(game).toContainText('Repte 59');
  await game.getByRole('slider').press('ArrowLeft');
  await expect(game).toContainText('Avançat · Repte 1');
  await expect(game.getByRole('img', { name: 'Segons per fitxa · 3 → 2 → 4' })).toBeVisible();
});

test('el primer repte expert ignora la partida avançada i en respecta el so', async ({ page }) => {
  await page.addInitScript(() => {
    const win = { day: '2026-12-19', level: 18, seconds: 80, hints: 0, tiles: 30 };
    localStorage.setItem('remigi:togans:progres:v2', JSON.stringify({
      best: { 18: win }, recent: [win], days: [win.day], current: 20, started: true,
    }));
    localStorage.setItem('remigi:togans:v2', JSON.stringify({ sound: false, plays: { 20: { steps: 4 } } }));
  });
  await page.goto('./togans/');
  await expect(page.locator('.togans #level')).toContainText('Repte 59');
  await expect(page.locator('.togans #sound')).toHaveAttribute('aria-label', 'Activa el so');
  await page.locator('.togans #choose').click();
  await expect(page.locator('.togans .eyebrow')).toHaveText('0 de 176 resolts');
  await expect(page.locator('.togans .pick i')).toHaveCount(0);
  await page.locator('.togans [data-act="go-0"]').click();
  await page.reload();
  await expect(page.locator('.togans #level')).toHaveText('Repte 41');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:togans:v2')!).plays[20].steps)).toBe(4);
});
