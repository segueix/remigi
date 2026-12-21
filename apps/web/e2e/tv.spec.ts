import type { GameState, NumberTile } from '@remigi/core';
import { expect, test, type Page } from '@playwright/test';
import { archiveEntry, TV_ARCHIVE_KEY } from '../src/tv/archive';
import { STARS_KEY } from '../src/tv/stars';
import { comencaDeZero, robaFinsAlFinal } from './ajudants';

/**
 * La Remigi TV: les proves van sense veu ni música (cap crida a Matxa ni so),
 * perquè el que es comprova és la retransmissió: la partida, els faristols
 * de tothom i els comentaris.
 */
async function senseSo(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('remigi:tv-veu', 'cap');
    localStorage.setItem('remigi:musica', JSON.stringify({ on: false, volume: 60 }));
  });
}

async function comprovaOrdenacioFaristol(page: Page, compacta = false): Promise<void> {
  const fitxes = page.locator('.quiz .rack [data-tile]');
  const ids = () => fitxes.evaluateAll((elements) => elements.map((fitxa) => fitxa.getAttribute('data-tile')!));
  const inicials = await ids();
  const colors = ['red', 'blue', 'black', 'orange'];
  const claus = (id: string) => {
    const [color, numero] = id.split('-');
    return color === 'joker' ? [99, 99] : [Number(numero), colors.indexOf(color)];
  };
  await page.getByRole('button', { name: compacta ? 'números' : 'per número', exact: true }).click();
  expect(await ids()).toEqual([...inicials].sort((a, b) => claus(a)[0] - claus(b)[0] || claus(a)[1] - claus(b)[1]));
  await page.getByRole('button', { name: compacta ? 'colors' : 'per color', exact: true }).click();
  expect(await ids()).toEqual([...inicials].sort((a, b) => claus(a)[1] - claus(b)[1] || claus(a)[0] - claus(b)[0]));
  await expect(page.getByRole('button', { name: 'Comprova la jugada' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Desfés' })).toBeDisabled();
}

test('sense cap partida jugada, la Remigi TV no s’activa (ni hi ha partides de bots en directe)', async ({ page }) => {
  await senseSo(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Obre la Remigi TV' }).click();
  await expect(page.locator('.tv-buida')).toContainText('no s’ha activat');
  await expect(page.locator('.tv-buida')).toContainText(/lliga.*partida del dia.*repte.*lliure/);
  await expect(page.getByRole('button', { name: /en directe/ })).toHaveCount(0);
  // L'indicador d'estrelles explica d'on surten.
  await expect(page.locator('.tv-estrelles')).toContainText('0 estrelles');
  await expect(page.locator('.tv-estrelles')).toContainText('jeroglífics');
});

async function preparaRepte(page: Page, nombreFitxes: number): Promise<NumberTile[]> {
  const fitxa = (color: NumberTile['color'], value: number, copia = 'a'): NumberTile => ({
    id: `${color}-${value}-${copia}`, kind: 'number', color, value,
  });
  const escala = [7, 8, 9].map((value) => fitxa('red', value));
  const taula = [
    escala,
    ...(['blue', 'orange'] as const).flatMap((color) =>
      ['a', 'b'].flatMap((copia) => [3, 6].map((inici) =>
        [inici, inici + 1, inici + 2].map((value) => fitxa(color, value, copia)),
      )),
    ),
    [9, 10, 11].map((value) => fitxa('orange', value)),
  ];
  const solucio = [10, 11, 12].slice(0, nombreFitxes).map((value) => fitxa('red', value));
  const rival = [10, 11, 12].map((value) => fitxa('blue', value));
  const start: GameState = {
    seed: 1,
    bag: [fitxa('black', 2)],
    board: taula,
    players: [
      { id: 'p1', name: 'Jugador', kind: 'human', rack: [...solucio, fitxa('black', 1)], hasOpened: true },
      { id: 'p2', name: 'Rival', kind: 'ai', aiLevel: 'easy', rack: rival, hasOpened: true },
    ],
    currentPlayer: 0,
    turn: 1,
    consecutivePasses: 0,
    status: 'playing',
  };
  const partida = {
    ...archiveEntry({ start, moves: [{ type: 'draw' }, { type: 'play', board: [...taula, rival] }] }, 'lliure'),
    accuracy: 0,
    decisions: 1,
    errors: 1,
    moments: [{ i: 0, k: 'o', n: nombreFitxes }],
  };
  await page.addInitScript(({ clau, partida }) => {
    localStorage.setItem(clau, JSON.stringify([partida]));
  }, { clau: TV_ARCHIVE_KEY, partida });

  return solucio;
}

for (const [repte, nombreFitxes] of [['Ho veus?', 2], ['Jeroglífic', 3]] as const) {
  test(`el «${repte}» ajusta la taula al mòbil i la TV continua sola després de les estrelles`, async ({ page, isMobile }) => {
    test.setTimeout(75_000);
    await senseSo(page);
    const solucio = await preparaRepte(page, nombreFitxes);

    await page.goto('./');
    await page.getByRole('button', { name: 'Obre la Remigi TV' }).click();
    await page.getByRole('button', { name: 'Resum', exact: true }).click();
    await page.getByRole('button', { name: 'Comença', exact: true }).click();
    if (repte === 'Jeroglífic') await page.getByRole('button', { name: 'Sí, el vull fer' }).click({ timeout: 25_000 });
    await expect(page.locator('.quiz-titol')).toHaveText(repte, { timeout: 25_000 });
    await page.getByRole('button', { name: 'Pista: on van les fitxes (una estrella menys)' }).click();
    if (isMobile) {
      const encaix = () => page.locator('.quiz .board').evaluate((board) => {
        const { top, bottom } = board.getBoundingClientRect();
        return {
          fitxesReduides: Number(board.style.getPropertyValue('--densitat')) < 1,
          taulaSencera: board.scrollHeight <= board.clientHeight + 1 && board.scrollWidth <= board.clientWidth + 1,
          dinsPantalla: top >= 0 && bottom <= window.innerHeight,
        };
      });
      await page.setViewportSize({ width: 360, height: 720 });
      await expect.poll(encaix).toEqual({ fitxesReduides: true, taulaSencera: true, dinsPantalla: true });
      await page.setViewportSize({ width: 800, height: 420 });
      await expect.poll(encaix).toMatchObject({ taulaSencera: true, dinsPantalla: true });
    }
    for (const { id } of solucio) {
      await page.locator(`.quiz .rack [data-tile="${id}"]`).press('Enter');
      await page.locator('.quiz .board [data-tile="red-9-a"]').press('Enter');
    }
    await page.getByRole('button', { name: 'Comprova la jugada' }).click();
    const estrelles = nombreFitxes - 1;
    await expect(page.locator('.quiz-encert')).toContainText(`+${estrelles}`);
    await expect(page.locator('.quiz')).toHaveCount(0, { timeout: 8000 });
    await expect(page.getByRole('button', { name: 'Pausa' })).toBeVisible();
    await expect(page.locator('.tv-dades')).toContainText('Moment 1', { timeout: 28_000 });
    const resultat = await page.evaluate((clau) => JSON.parse(localStorage.getItem(clau) ?? '{}'), STARS_KEY);
    expect(resultat).toMatchObject({ stars: estrelles, puzzles: 1 });
  });
}

test('les partides acabades es graven i es poden tornar a veure', async ({ page }) => {
  test.setTimeout(240_000);
  await senseSo(page);
  await comencaDeZero(page, 'Jugador');
  expect(await robaFinsAlFinal(page)).toBe(true);
  await page.goto('./');
  await page.getByRole('button', { name: 'Obre la Remigi TV' }).click();
  await expect(page.locator('.tv-arxiu-partida')).toHaveCount(1);
  await expect(page.locator('.tv-arxiu-partida')).toContainText('Jugador');
  // La TV només ofereix els moments clau.
  await expect(page.getByRole('button', { name: 'Sencera', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Resum', exact: true }).click();
  await expect(page.getByText('RESUM', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Comença', exact: true }).click();
  await page.getByRole('button', { name: 'Pausa' }).click();
  const viewport = page.viewportSize();
  if (viewport && viewport.width <= 560) {
    await page.setViewportSize({ width: 320, height: viewport.height });
    const controls = await page.locator('.tv-controls > button').evaluateAll((buttons) =>
      buttons.map((button) => {
        const { top, bottom, left, right } = button.getBoundingClientRect();
        return { top, bottom, left, right };
      }),
    );
    expect(new Set(controls.map(({ top }) => top)).size).toBe(1);
    expect(controls[0].left).toBeGreaterThanOrEqual(0);
    expect(controls.at(-1)!.right).toBeLessThanOrEqual(320);
    expect(controls.at(-1)!.bottom - controls.at(-1)!.top).toBeGreaterThanOrEqual(44);
    await expect(page.locator('.tv-controls button[aria-label="Música"] + button[aria-label="Text de les veus"]')).toBeVisible();
  }
  await page.getByRole('button', { name: 'Moment següent' }).click();
  await page.getByRole('button', { name: 'Text de les veus' }).click();
  await expect(page.locator('.tv-frase').first()).not.toBeEmpty();
});

test('a la repetició, la TV s’atura als jeroglífics: si es fa, en Grau diu com ha anat; si no, segueix', async ({ page }) => {
  test.setTimeout(300_000);
  await senseSo(page);
  // Una partida amb un jeroglífic conegut al primer moment.
  await preparaRepte(page, 3);
  await page.goto('./');
  await page.getByRole('button', { name: 'Obre la Remigi TV' }).click();
  await page.getByRole('button', { name: 'Resum', exact: true }).click();
  await expect(page.getByText('RESUM', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Comença', exact: true }).click();
  await page.getByRole('button', { name: 'Text de les veus' }).click();

  // La TV s'atura i pregunta, al mig de la pantalla, si el vols fer.
  const pregunta = page.locator('.tv-jeroglific');
  await expect(pregunta).toBeVisible({ timeout: 150_000 });
  await expect(pregunta).toContainText('Jeroglífic!');
  await expect(page.locator('.tv-frase').first()).toContainText(/jeroglífic/i);

  // Si dius que no, la partida segueix.
  await page.getByRole('button', { name: 'No, segueix' }).click();
  await expect(pregunta).toHaveCount(0);
  await expect(page.locator('.tv-frase').first()).toContainText(/seguim|continuem/i);

  // Tornant a començar, el mateix jeroglífic es torna a oferir: ara sí.
  await page.getByRole('button', { name: 'Al començament' }).click();
  await page.getByRole('button', { name: 'Reprodueix' }).click();
  await expect(pregunta).toBeVisible({ timeout: 150_000 });
  await page.getByRole('button', { name: 'Sí, el vull fer' }).click();

  // El fas sobre la taula i el faristol d'aquell moment, sense cap fitxa marcada:
  // només es diu quantes fitxes del faristol es poden col·locar.
  await expect(page.locator('.quiz-cap')).toContainText('Jeroglífic');
  await expect(page.locator('.quiz-cap')).toContainText(/robar/);
  await expect(page.locator('.quiz-cap')).toContainText(/fitxes per col·locar/);
  await expect(page.locator('.quiz-cap')).toContainText('★★★');
  await expect(page.locator('.quiz .tile.played, .quiz .tile.moved')).toHaveCount(0);
  await comprovaOrdenacioFaristol(page);
  const viewport = page.viewportSize()!;
  if (viewport.width < viewport.height) {
    await page.setViewportSize({ width: viewport.height, height: viewport.width });
    await comprovaOrdenacioFaristol(page, true);
    await page.setViewportSize(viewport);
  }

  // Primera pista: requadres buits on van les fitxes. Segona: què cal moure de la taula.
  await page.getByRole('button', { name: /Pista: on van les fitxes/ }).click();
  await expect(page.locator('.quiz-silueta .quiz-buit').first()).toBeVisible();
  await expect(page.locator('.quiz-cap')).toContainText('★★☆');
  await page.getByRole('button', { name: /Pista: quines fitxes de la taula/ }).click();
  await expect(page.locator('.quiz-cap')).toContainText('★☆☆');
  await expect(page.getByRole('button', { name: /Pista:/ })).toHaveCount(0);

  await page.getByRole('button', { name: 'Mostra la solució' }).click();
  await page.getByRole('button', { name: 'Torna a la Remigi TV' }).last().click();

  // De tornada a la TV, en Grau diu que no l'ha resolt (cap estrella) i la retransmissió continua.
  await expect(page.getByText('RESUM', { exact: true })).toBeVisible();
  await expect(page.locator('.tv-frase').first()).toContainText(/no l’has/i);
  await expect(page.locator('.tv-comentaris')).toContainText(/cap estrella|no hi ha estrelles/i);
  await expect(page.getByRole('button', { name: 'Pausa' })).toBeVisible();

  // A la Remigi TV queda apuntat: un jeroglífic fet, cap estrella.
  await page.getByRole('button', { name: 'Surt' }).click();
  await expect(page.locator('.tv-estrelles')).toContainText('0 perfectes de 1');
});

test('en acabar, la precisió; a l’historial, el tipus de partida i la porta a la Remigi TV', async ({ page }) => {
  test.setTimeout(240_000);
  await senseSo(page);
  await comencaDeZero(page, 'Jugador');
  expect(await robaFinsAlFinal(page)).toBe(true);
  // Robant sempre, se li escapen jugades: el final en diu la precisió.
  const precisio = page.locator('.game-over .precisio');
  await expect(precisio).toContainText(/Precisió: \d+%/, { timeout: 60_000 });
  const accuracy = Number((await precisio.innerText()).match(/Precisió: (\d+)%/)![1]);
  if (accuracy <= 90) await expect(page.locator('.game-over .tv-revisio svg.icona')).toBeVisible();
  // L'historial té totes les partides, amb el tipus i la precisió.
  await page.goto('./');
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  const fila = page.locator('.history li').first();
  await expect(fila).toContainText('Joc lliure');
  await expect(fila).toContainText(`🎯 ${accuracy}%`);
  if (accuracy <= 90) {
    // Amb prou errades, es pot mirar comentada: la retransmissió és la del jugador.
    // S'obre el resum: la presentació és la de la partida del jugador.
    const review = fila.getByRole('button', { name: /Remigi TV/ });
    await expect(review.locator('svg.icona[aria-hidden="true"]')).toBeVisible();
    await review.click();
    await expect(page.getByText('RESUM', { exact: true })).toBeVisible();
    // Les veus es preparen d'entrada; el resum comença quan es prem «Comença».
    await expect(page.locator('.tv-preparant')).toBeVisible();
    await page.getByRole('button', { name: 'Comença', exact: true }).click();
    await expect(page.locator('.tv-preparant')).toHaveCount(0);
    await page.getByRole('button', { name: 'Text de les veus' }).click();
    await expect(page.locator('.tv-frase').first()).toContainText('la partida lliure de Jugador');
    // Abans d'una jugada que se li ha escapat, la TV s'atura: un jeroglífic (si
    // la jugada en fa) o el «Ho veus?» perquè la busqui.
    const repte = page.locator('.quiz-cap', { hasText: 'Ho veus' });
    const jeroglific = page.locator('.tv-jeroglific');
    await expect(repte.or(jeroglific)).toBeVisible({ timeout: 90_000 });
    if (await jeroglific.isVisible()) {
      await page.getByRole('button', { name: 'No, segueix' }).click();
      await expect(jeroglific).toHaveCount(0);
    } else {
      // Es busca movent les fitxes, amb 30 segons i cap fitxa marcada.
      await expect(page.getByRole('timer')).toContainText(/(2\d|30) s/);
      await expect(page.locator('.quiz .tile.played, .quiz .tile.moved')).toHaveCount(0);
      await comprovaOrdenacioFaristol(page);
      // Una sola pista: requadres buits on van les fitxes del faristol.
      await page.getByRole('button', { name: 'Pista: on van les fitxes' }).click();
      await expect(page.locator('.quiz-silueta .quiz-buit').first()).toBeVisible();
      await expect(page.getByRole('button', { name: /Pista/ })).toHaveCount(0);
      // Sense resoldre-ho, la TV fa la solució, ben visible, abans de seguir.
      await page.getByRole('button', { name: 'Mostra la solució' }).click();
      await expect(repte).toHaveCount(0);
      await expect(page.locator('.tv-estat')).toContainText('La solució', { timeout: 15_000 });
    }
    // D'un moment al següent fins al final, amb la precisió.
    await page.getByRole('button', { name: 'Pausa' }).click();
    for (let i = 0; i < 40 && !(await page.locator('.tv-final-resum').isVisible()); i++) {
      await page.getByRole('button', { name: 'Moment següent' }).click();
    }
    await expect(page.locator('.tv-final-resum')).toContainText(`Precisió de Jugador: ${accuracy}%`);
    // Al mig de la taula, les estrelles guanyades en aquesta revisió (aquí, cap: no s'ha resolt res).
    await expect(page.locator('.tv-estrelles-final')).toContainText('0★');
    await expect(page.locator('.tv-estrelles-final')).toContainText('estrelles en aquesta revisió');
    const jeroglifics = page.getByRole('button', { name: 'Fes els jeroglífics d’aquesta partida' });
    if (await jeroglifics.isVisible()) {
      await jeroglifics.click();
      const surt = page.getByRole('button', { name: 'Surt dels jeroglífics' });
      // O bé s'obren els jeroglífics de la partida (i se'n torna a la TV), o bé s'explica per què no n'hi ha.
      await expect(surt.or(page.locator('.tv-final-resum').getByText(/jeroglífic/))).toBeVisible();
      if (await surt.isVisible()) {
        await expect(page.locator('.tile-board, .board').first()).toBeVisible();
        await surt.click();
        await expect(page.locator('.tv-final-resum')).toBeVisible();
      }
    }
    // La TV és de moments clau: ja no hi ha botó per mirar la partida sencera.
    await expect(page.getByRole('button', { name: 'Mira la partida sencera' })).toHaveCount(0);
  }
});

test('a l’inici, la partida del dia precedeix el RemiDoku; la TV apagada, a baix de tot', async ({ page }) => {
  await senseSo(page);
  await page.goto('./');
  const banner = page.locator('.tv-banner');
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('S’activarà quan acabis una partida');
  await expect(banner).toContainText('0 estrelles');
  // Al televisor, la carta d'ajust: encara no hi ha cap repetició.
  await expect(banner.locator('.tv-tele-carta')).toBeVisible();
  await expect(banner.locator('.tv-tele-noves')).toHaveCount(0);
  const dia = (await page.locator('.dia-boto').boundingBox())!;
  const remidoku = (await page.locator('.rd-banner').boundingBox())!;
  const lloc = (await banner.boundingBox())!;
  const modes = (await page.locator('.inici-modes').boundingBox())!;
  const tretigis = (await page.locator('.tretigis-banner').boundingBox())!;
  expect(remidoku.y).toBeGreaterThan(dia.y + dia.height - 1);
  expect(Math.abs(remidoku.x - dia.x)).toBeLessThan(2);
  expect(remidoku.width).toBeLessThan(dia.width / 2);
  expect(dia.y + dia.height).toBeLessThan(modes.y + 1);
  expect(remidoku.y + remidoku.height).toBeLessThan(modes.y + 1);
  // Mentre no hi ha res per veure, la TV va després dels jocs, a tota l'amplada.
  expect(lloc.y).toBeGreaterThan(tretigis.y + tretigis.height - 1);
  expect(Math.abs(lloc.width - modes.width)).toBeLessThan(2);
  // Ja no hi ha els botons de sota (TV i música); l'historial és al faristol de dalt, amb el jugador.
  await expect(page.getByRole('button', { name: 'Remigi TV', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '🎵 Música infinita' })).toHaveCount(0);
  await expect(page.locator('.inici-faristol').getByRole('button', { name: 'Historial', exact: true })).toBeVisible();
  await banner.click();
  await expect(page.locator('.tv-lobby')).toBeVisible();
  await expect(page.locator('.tv-buida')).toBeVisible();
});

test('amb partides per revisar, la TV puja just sota els modes i diu com va anar la darrera', async ({ page }) => {
  await senseSo(page);
  await preparaRepte(page, 3);
  await page.goto('./');
  const banner = page.getByRole('button', { name: 'Obre la Remigi TV' });
  await expect(banner).toHaveAccessibleDescription(/Tens 1 partida per revisar/);
  await expect(banner).toContainText('Darrera partida');
  await expect(banner).toContainText('Joc lliure · precisió 0 %');
  await expect(banner).toContainText('1 revisió');
  await expect(banner.locator('.tv-banner-cta')).toContainText('Mira-la');
  // Al televisor, la repetició i quantes en queden per mirar.
  await expect(banner.locator('.tv-tele-rec')).toContainText('Repetició');
  await expect(banner.locator('.tv-tele-noves')).toHaveText('1');
  const lloc = (await banner.boundingBox())!;
  const modes = (await page.locator('.inici-modes').boundingBox())!;
  const remicrack = (await page.locator('.rc-banner').boundingBox())!;
  expect(lloc.y).toBeGreaterThan(modes.y + modes.height - 1);
  expect(lloc.y + lloc.height).toBeLessThan(remicrack.y + 1);
  expect(Math.abs(lloc.width - modes.width)).toBeLessThan(2);
  await banner.click();
  await expect(page.locator('.tv-arxiu-partida')).toHaveCount(1);
});

test('en Toti avisa abans de baixar el model si no hi ha WebGPU', async ({ page }) => {
  await senseSo(page);
  await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
  const files: string[] = [];
  page.on('request', request => {
    if (/\.bin$|\.wasm$|toti\.worker/.test(request.url())) files.push(request.url());
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Obre la Remigi TV' }).click();
  const panel = page.locator('.tv-toti');
  await panel.locator('summary').click();
  await expect(panel.locator('audio')).toHaveAttribute('preload', 'none');
  await panel.getByRole('button', { name: 'Activa en Toti' }).click();
  await expect(page.locator('.tv-voice-notice')).toContainText('Continua en Grau de Matxa');
  await expect(panel.locator('summary')).toContainText('Èlia i Grau');
  expect(files).toEqual([]);
});

test('una tria desada d’en Toti torna a en Grau si es perd WebGPU', async ({ page }) => {
  await senseSo(page);
  await page.addInitScript(() => {
    localStorage.setItem('remigi.tv.toti.v1', 'si');
    Object.defineProperty(navigator, 'gpu', { value: { requestAdapter: async () => null } });
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Obre la Remigi TV' }).click();
  await expect(page.locator('.tv-voice-notice')).toContainText('Continua en Grau de Matxa');
  await expect(page.locator('.tv-toti summary')).toContainText('Èlia i Grau');
  expect(await page.evaluate(() => localStorage.getItem('remigi.tv.toti.v1'))).toBe('no');
});

test.describe('Veus amb el motor simulat', () => {
  test.use({ serviceWorkers: 'block' });

  test('la primera resposta d’en Toti sona mentre es prepara el segon fragment', async ({ page }) => {
    await preparaRepte(page, 2);
    await page.addInitScript(() => {
      localStorage.setItem('remigi.tv.toti.v1', 'si');
      localStorage.setItem('remigi:tv-veu', 'matxa');
      localStorage.setItem('remigi:musica', JSON.stringify({ on: false, volume: 60 }));
      Object.defineProperty(navigator, 'gpu', { value: { requestAdapter: async () => ({}) } });
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (this.src.startsWith('blob:')) {
          this.addEventListener('playing', () => {
            document.body.dataset.voices = (document.body.dataset.voices ?? '') +
              (this.duration < 0.4 ? 'E' : 'T');
          }, { once: true });
        }
        return play.call(this);
      };
    });

    // Dues durades de WAV diferents per comprovar l'ordre amb el reproductor real.
    const { wav } = await import('../src/tv/totiAudio');
    const elia = Buffer.from(await wav([new Float32Array(2400)]).arrayBuffer());
    const toti = Buffer.from(await wav([new Float32Array(7200)]).arrayBuffer());
    await page.route('**/gradio_api/queue/join', route => route.fulfill({ json: { event_id: 'tv' } }));
    await page.route('**/gradio_api/queue/data?*', route => route.fulfill({
      contentType: 'text/event-stream',
      body: 'data: ' + JSON.stringify({
        msg: 'process_completed', event_id: 'tv', success: true,
        output: { data: [{ url: new URL('elia-test.wav', page.url()).href }] },
      }) + '\n\n',
    }));
    await page.route('**/elia-test.wav', route => route.fulfill({ contentType: 'audio/wav', body: elia }));
    await page.route('**/toti.worker-*.js', route => route.fulfill({
      contentType: 'text/javascript',
      body: `
        let count = 0;
        self.onmessage = () => {
          if (++count === 1) {
            postMessage({type:'step',step:10});
            const bytes = Uint8Array.from(atob('${toti.toString('base64')}'), ch => ch.charCodeAt(0));
            postMessage({type:'done',blob:new Blob([bytes], {type:'audio/wav'})});
          } else {
            postMessage({type:'step',step:7});
          }
        };
      `,
    }));

    await page.goto('./');
    await page.getByRole('button', { name: 'Obre la Remigi TV' }).click();
    await page.getByRole('button', { name: 'Resum', exact: true }).click();
    await expect(page.locator('.tv-toti-status')).toContainText(/comentari 1 · fragment 2\/\d+ · pas 7\/10/);
    await page.getByRole('button', { name: 'Comença', exact: true }).click();
    await expect(page.locator('body')).toHaveAttribute('data-voices', 'ET');
  });
});
