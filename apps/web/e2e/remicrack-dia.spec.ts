import { expect, test, type Page } from '@playwright/test';
import { dailyGame } from '../src/remicrackdia/diari';
import { applyAction, boardMoves, rackDrops, shapeMask, type Action, type Game } from '../src/remicrackdia/motor';
import { pieceName } from '../src/remicrackdia/noms';
import { openLevel as levelGame, goalOf } from '../src/remicrackdia/series';
import { openLevel, openToday, playNext } from './nivells';

/** El repte del dia s’obre des del mapa. */
async function openDaily(page: Page) {
  await page.goto('./remicrack-del-dia/');
  await openToday(page);
}

/*
 * El RemiCrack del dia. El tauler del dia surt del motor (el mateix codi que
 * fa servir el joc): la prova sap quines jugades valen i quants punts fan, i
 * comprova que la pantalla diu el mateix.
 */
const TODAY = '2026-12-16';

const cell = (page: Page, r: number, c: number) => page.locator(`.rcd-casella[data-fila="${r}"][data-col="${c}"]`);
const rackTile = (page: Page, slot: number) => page.locator('.rc-faristol-fitxa').nth(slot);
const score = (page: Page) => page.locator('.rcd-marcador .rcd-xifra strong').first();
const movesLeft = (page: Page) => page.locator('.rcd-jugades strong');
const rackNames = (page: Page) => page.locator('.rc-faristol-fitxa').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));

/** Espera que acabi l'animació de la jugada (el tauler deixa d'estar ocupat). */
async function settle(page: Page) {
  await page.waitForTimeout(80);
  await expect(page.locator('.rcd-tauler:not([aria-busy])')).toBeVisible({ timeout: 30_000 });
}

/** Fa una acció a la pàgina (tocant) i al motor. */
async function play(page: Page, game: Game, action: Action): Promise<Game> {
  if (action.t === 'rack') {
    await rackTile(page, action.slot).click();
    await cell(page, action.at.row, action.at.col).click();
  } else if (action.t === 'swap') {
    await cell(page, action.a.row, action.a.col).click();
    await cell(page, action.b.row, action.b.col).click();
  }
  await settle(page);
  const out = applyAction(game, action);
  if (!out.ok) throw new Error(out.why);
  return out.result.game;
}

async function drag(page: Page, from: import('@playwright/test').Locator, to: import('@playwright/test').Locator) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 8, a.y + a.height / 2 - 14, { steps: 3 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00Z`));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('e2e:net')) {
      for (const key of Object.keys(localStorage)) if (!key.startsWith('remigi:instruccions:')) localStorage.removeItem(key);
      sessionStorage.setItem('e2e:net', '1');
    }
    (window as unknown as { shared: unknown }).shared = null;
    navigator.share = async (data) => {
      (window as unknown as { shared: unknown }).shared = data;
    };
  });
});

test('els bàners segueixen la seqüència diària i obren el tauler del dia', async ({ page }) => {
  await page.goto('./');
  const nav = page.getByRole('navigation', { name: 'Reptes del dia' });
  const codi = nav.getByRole('button', { name: 'RemiQuatre', exact: true });
  const dia = page.getByRole('button', { name: 'RemiCrack del dia', exact: true });
  await expect(dia).toBeHidden();
  await page.locator('.home-more summary').click();
  await expect(dia).toBeVisible();
  const cards = nav.locator('.repte-card');
  await expect(cards.locator('strong')).toHaveText(['RemiDoku', 'RemiQuatre', 'RemiGlífic', 'RemiColles']);
  const trio = page.locator('.repte-crack [data-trio]');
  await expect(trio).toHaveText(['3', '3', '3']);
  const colors = await trio.evaluateAll(els => els.map(el => getComputedStyle(el).backgroundColor));
  expect(new Set(colors).size).toBe(3);
  for (const tile of await trio.all()) await expect(tile).toHaveCSS('color', 'rgb(255, 255, 255)');
  const boxes = await cards.evaluateAll((els) => els.map(el => el.getBoundingClientRect().toJSON()));
  for (const box of boxes) expect(Math.abs(box.width - box.height)).toBeLessThan(2);
  expect(boxes[0].y).toBe(boxes[1].y);
  expect(boxes[2].y).toBe(boxes[3].y);
  if (page.viewportSize()!.width >= 700) {
    expect(boxes[2].y).toBe(boxes[0].y);
    expect(boxes[2].x).toBeGreaterThan(boxes[1].x);
  } else {
    expect(boxes[2].y).toBeGreaterThan(boxes[0].y);
    expect(boxes[2].x).toBe(boxes[0].x);
  }
  expect(boxes[3].x).toBeGreaterThan(boxes[2].x);
  await expect(codi).toBeVisible();
  await expect(page.locator('.home-more')).toHaveCount(1);
  await dia.click();
  await openToday(page);
  await expect(page.locator('.mj-level')).toContainText('Avui · ');
  await expect(page.getByRole('heading', { name: 'RemiCrack del dia' })).toBeVisible();
  await expect(page.getByRole('grid', { name: /Tauler/ })).toBeVisible();
});

test('la ruta pròpia obre el mapa i no s’indexa', async ({ page, request }) => {
  await page.goto('./remicrack-del-dia/');
  await expect(page.getByRole('dialog', { name: 'RemiCrack del dia' })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  const sitemap = await (await request.get('./sitemap.xml')).text();
  expect(sitemap).not.toContain('remicrack-del-dia');
});

test('descompta de seguida i mostra la combinació abans de sumar i escombrar', async ({ page }) => {
  await openDaily(page);
  const game = dailyGame(TODAY);
  const drop = rackDrops(game.grid, shapeMask(game.shape), game.rack)[0]!;
  const out = applyAction(game, { t: 'rack', slot: drop.slot, at: drop.at });
  if (!out.ok) throw new Error(out.why);
  const step = out.result.steps[0]!;
  await rackTile(page, drop.slot).click();
  await cell(page, drop.at.row, drop.at.col).click();
  await expect(movesLeft(page)).toHaveText('14');
  await expect(page.locator('.rcd-casella.combo')).toHaveCount(step.combo.length);
  await expect(page.locator('.rcd-estat')).toHaveText(/Trio|Escala|Quartet/);
  await expect(score(page)).toHaveText('0');
  await expect(page.locator('.rcd-casella.barre, .rcd-punts')).toHaveCount(0);
  // Llegir les dues dades al mateix fotograma de l’escombrada.
  await page.waitForFunction(({ points, swept }) =>
    document.querySelector('.rcd-marcador .rcd-xifra strong')?.textContent === String(points) &&
    document.querySelectorAll('.rcd-casella.barre').length === swept,
    { points: step.points, swept: step.cleared.length - step.combo.length });

  await settle(page);
  await expect(score(page)).toHaveText(String(out.result.game.score));
});

test('perfil nou: el faristol compacte i actiu, sense instruccions, i la primera jugada pot ser una baixada', async ({ page }) => {
  await openDaily(page);
  let game = dailyGame(TODAY);
  const mask = shapeMask(game.shape);
  // Només la fusta i les tres fitxes: cap capçalera, cadenat ni text.
  const rack = page.getByRole('group', { name: 'Faristol (obert)' });
  await expect(rack).toBeVisible();
  await expect(rack.locator('.rc-faristol-cap')).toHaveCount(0);
  await expect(page.locator('.rcd-joc').getByText(/surt amb|Faristol$/)).toHaveCount(0);
  expect(await rackNames(page)).toEqual(game.rack.tiles.map((t) => `Fitxa del faristol: ${pieceName(t)}`));
  await expect(movesLeft(page)).toHaveText('15');

  // Una baixada que no combina: no canvia res.
  const bad = game.rack.tiles.flatMap((_, slot) =>
    [0, 1, 2, 3, 4, 5, 6, 7].flatMap((row) => [0, 1, 2, 3, 4, 5, 6, 7].map((col) => ({ slot, at: { row, col } }))),
  ).find(({ slot, at }) => mask[at.row]![at.col] && !rackDrops(game.grid, mask, game.rack).some((d) => d.slot === slot && d.at.row === at.row && d.at.col === at.col))!;
  const before = await rackNames(page);
  await rackTile(page, bad.slot).click();
  await expect(rackTile(page, bad.slot)).toHaveAttribute('aria-pressed', 'true');
  await cell(page, bad.at.row, bad.at.col).click();
  await page.waitForTimeout(450);
  await expect(movesLeft(page)).toHaveText('15');
  await expect(score(page)).toHaveText('0');
  expect(await rackNames(page)).toEqual(before);
  // Tornar a tocar la fitxa triada la deixa anar.
  await rackTile(page, bad.slot).click();
  await expect(rackTile(page, bad.slot)).toHaveAttribute('aria-pressed', 'false');

  // La primera jugada, des del faristol, amb la bonificació de línia.
  const drop = rackDrops(game.grid, mask, game.rack)[0]!;
  const replaced = game.grid[drop.at.row]![drop.at.col]!;
  const next = await play(page, game, { t: 'rack', slot: drop.slot, at: drop.at });
  expect(next.score).toBeGreaterThan(40);
  await expect(score(page)).toHaveText(String(next.score));
  await expect(movesLeft(page)).toHaveText('14');
  // La fitxa del tauler ocupa el mateix lloc del faristol (i no ha puntuat).
  const names = await rackNames(page);
  expect(names[drop.slot]).toBe(`Fitxa del faristol: ${pieceName(replaced as never)}`);
  expect(names).toEqual(next.rack.tiles.map((t) => `Fitxa del faristol: ${pieceName(t)}`));
  game = next;

  // Una altra baixada seguida, ara arrossegant.
  const d2 = rackDrops(game.grid, mask, game.rack)[0]!;
  await drag(page, rackTile(page, d2.slot), cell(page, d2.at.row, d2.at.col));
  await settle(page);
  const out = applyAction(game, { t: 'rack', slot: d2.slot, at: d2.at });
  if (!out.ok) throw new Error(out.why);
  await expect(score(page)).toHaveText(String(out.result.game.score));
  await expect(movesLeft(page)).toHaveText('13');
});

test('intercanvi lliscant, intercanvi que no combina i represa exacta', async ({ page }) => {
  await openDaily(page);
  let game = dailyGame(TODAY);
  const mask = shapeMask(game.shape);
  // Dues veïnes que no combinen: tornen al lloc i no gasten cap jugada.
  const moves = boardMoves(game.grid, mask);
  const pairs = [0, 1, 2, 3, 4, 5, 6].flatMap((r) => [0, 1, 2, 3, 4, 5, 6].map((c) => ({ a: { row: r, col: c }, b: { row: r, col: c + 1 } })));
  const dud = pairs.find(({ a, b }) => mask[a.row]![a.col] && mask[b.row]![b.col] && !moves.some((m) => m.a.row === a.row && m.a.col === a.col && m.b.row === b.row && m.b.col === b.col))!;
  await cell(page, dud.a.row, dud.a.col).click();
  await cell(page, dud.b.row, dud.b.col).click();
  await settle(page);
  await expect(movesLeft(page)).toHaveText('15');

  // Lliscar el dit d'una fitxa a la veïna.
  const m = moves[0]!;
  const a = (await cell(page, m.a.row, m.a.col).boundingBox())!;
  const b = (await cell(page, m.b.row, m.b.col).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
  await settle(page);
  const out = applyAction(game, { t: 'swap', a: m.a, b: m.b });
  if (!out.ok) throw new Error(out.why);
  game = out.result.game;
  await expect(score(page)).toHaveText(String(game.score));
  await expect(movesLeft(page)).toHaveText('14');

  // Recarregar: la mateixa partida, el mateix tauler i el mateix faristol.
  const board = await page.locator('.rcd-casella').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  const rack = await rackNames(page);
  await page.reload();
  await openToday(page);
  await expect(movesLeft(page)).toHaveText('14');
  await expect(score(page)).toHaveText(String(game.score));
  expect(await page.locator('.rcd-casella').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))).toEqual(board);
  expect(await rackNames(page)).toEqual(rack);
});

test('la pista marca el destí, es desa i no gasta jugades', async ({ page }) => {
  await openDaily(page);
  test.setTimeout(45_000);
  const hint = page.getByRole('button', { name: /^Pista \(/ });
  await expect(hint).toHaveAccessibleName('Pista (en queda 1 de 1)');
  await hint.click();
  await expect(page.locator('.rcd-casella.pista-desti')).toHaveCount(1);
  await expect(movesLeft(page)).toHaveText('15');
  await expect(hint).toBeDisabled();
  await page.locator('.rcd-casella.pista-desti').click();
  await settle(page);
  await page.reload();
  await openToday(page);
  await expect(hint).toHaveAccessibleName('Pista (en queden 0 de 1)');
  await expect(hint).toBeDisabled();
  await expect(movesLeft(page)).toHaveText('14');
});

test('ajudes: «Intercanvi lliure» no gasta jugades, «Canvia-les totes» no toca el faristol', async ({ page }) => {
  await openDaily(page);
  const game = dailyGame(TODAY);
  const mask = shapeMask(game.shape);
  const lliure = page.getByRole('button', { name: /^Intercanvi lliure/ });
  await expect(lliure).toHaveAccessibleName('Intercanvi lliure (en queden 3 de 3)');
  await lliure.click();
  await expect(lliure).toHaveAttribute('aria-pressed', 'true');
  const moves = boardMoves(game.grid, mask);
  const pairs = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((r) => [0, 1, 2, 3, 4, 5, 6].map((c) => ({ a: { row: r, col: c }, b: { row: r, col: c + 1 } })));
  const dud = pairs.find(({ a, b }) => mask[a.row]![a.col] && mask[b.row]![b.col] && !moves.some((m) => m.a.row === a.row && m.a.col === a.col && m.b.row === b.row && m.b.col === b.col))!;
  const la = await cell(page, dud.a.row, dud.a.col).getAttribute('aria-label');
  await cell(page, dud.a.row, dud.a.col).click();
  await cell(page, dud.b.row, dud.b.col).click();
  await settle(page);
  await expect(movesLeft(page)).toHaveText('15');
  await expect(lliure).toHaveAccessibleName('Intercanvi lliure (en queden 2 de 3)');
  expect((await cell(page, dud.b.row, dud.b.col).getAttribute('aria-label'))!.split(': ')[1]).toBe(la!.split(': ')[1]);

  const rack = await rackNames(page);
  await page.getByRole('button', { name: /^Canvia-les totes/ }).click();
  await expect(page.getByRole('button', { name: /^Canvia-les totes/ })).toHaveAccessibleName('Canvia-les totes (en queden 0 de 1)');
  expect(await rackNames(page)).toEqual(rack);
  await expect(movesLeft(page)).toHaveText('15');
  await expect(score(page)).toHaveText('0');
});

test('una partida sencera: un sol intent al dia, el resultat i els nivells', async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openDaily(page);
  let game = dailyGame(TODAY);
  const mask = shapeMask(game.shape);
  let i = 0;
  while (!game.finished) {
    // Una de cada tres, des del faristol (també la darrera).
    const drops = rackDrops(game.grid, mask, game.rack);
    const useRack = drops.length > 0 && (i % 3 === 0 || game.movesLeft === 1);
    const mv = boardMoves(game.grid, mask)[0];
    const action: Action = useRack || !mv ? { t: 'rack', slot: drops[0]!.slot, at: drops[0]!.at } : { t: 'swap', a: mv.a, b: mv.b };
    game = await play(page, game, action);
    if (game.movesLeft <= 3) {
      const counter = page.locator('.rcd-jugades');
      await expect(movesLeft(page)).toHaveText(String(game.movesLeft));
      expect(await counter.evaluate(el => el.classList.contains('darreres'))).toBe(game.movesLeft > 0);
      const remaining = await counter.locator('.rcd-reserva').evaluate(el =>
        el.firstElementChild!.getBoundingClientRect().width / el.getBoundingClientRect().width);
      expect(remaining).toBeCloseTo(game.movesLeft / 15, 2);
    }
    if (game.movesLeft === 3) await expect(page.getByText('Últimes 3 jugades')).toBeVisible();
    i++;
  }
  const result = page.getByRole('dialog', { name: 'Resultat del RemiCrack del dia' });
  await expect(result).toBeVisible();
  await expect(result).toContainText(`${game.score} punts en 15 jugades`);
  await expect(result.getByRole('button', { name: 'Classificació' })).toHaveCount(0);
  for (const name of ['Nivell 1', 'Mira el tauler', 'Inici', 'Comparteix']) await expect(result.getByRole('button', { name })).toBeVisible();
  await expect(result).toContainText('Millor jugada');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:remicrackdia:')))).toBe(false);
  await expect(result).toContainText('Cadena més llarga');

  // Recarregar no dona cap altre intent: torna el resultat.
  await page.reload();
  await openToday(page);
  await expect(page.getByRole('dialog', { name: 'Resultat del RemiCrack del dia' })).toContainText(`${game.score} punts`);
  await expect(movesLeft(page)).toHaveText('0');

  // A totes dues modalitats, xifra blanca i tres tons de fons per color amb reflex.
  const tileStyles = () => page.locator('.rcd .rc-fitxa[data-n]').evaluateAll(tiles =>
    tiles.map(tile => {
      const style = getComputedStyle(tile);
      return {
        value: tile.getAttribute('data-n'),
        suit: tile.className,
        face: style.backgroundImage,
        ink: getComputedStyle(tile.querySelector('.rc-num')!).color,
        border: style.borderWidth,
        radius: style.borderRadius,
        clip: style.clipPath,
      };
    }),
  );
  const dailyStyles = await tileStyles();

  // Els nivells: un altre tauler amb un objectiu. El resultat del dia es queda.
  await page.getByRole('button', { name: 'Nivell 1' }).click();
  await expect(page.locator('.mj-level')).toContainText('Nivell 1');
  await expect(movesLeft(page)).toHaveText('15');
  await expect(page.getByRole('button', { name: 'Pista', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Intercanvi lliure (en queden 3 de 3)' })).toBeEnabled();
  const trainingStyles = await tileStyles();
  const all = [...dailyStyles, ...trainingStyles];
  expect(all.every(t => t.clip === 'none' && t.radius !== '50%')).toBe(true);
  expect(all.every(t => t.face.includes('linear-gradient') && t.face.includes('radial-gradient'))).toBe(true);
  expect(all.every(t => t.ink === 'rgb(255, 255, 255)')).toBe(true);
  expect(all.every(t => (t.border === '0px') === (t.value === '3'))).toBe(true);
  for (const tile of trainingStyles) {
    const daily = dailyStyles.find(t => t.suit === tile.suit && t.value === tile.value);
    if (!daily) continue;
    if (tile.value === '3') expect(tile.face).toBe(daily.face);
    else expect(tile.face).not.toBe(daily.face);
  }
  for (const mode of [dailyStyles, trainingStyles]) {
    for (const suit of new Set(mode.map(t => t.suit))) {
      const tiles = mode.filter(t => t.suit === suit);
      expect(new Set(tiles.map(t => t.face)).size).toBe(new Set(tiles.map(t => t.value)).size);
    }
  }

  await page.setViewportSize({ width: 1024, height: 768 });
  await checkCounter(page);
  await expect(page.locator('.rcd-peu .mj-tools')).toBeInViewport({ ratio: 1 });
  await openToday(page);
  await expect(movesLeft(page)).toHaveText('0');
  expect(await tileStyles()).toEqual(dailyStyles);
  await expect(score(page)).toHaveText(String(game.score));
});

async function checkCounter(page: Page) {
  const size = await movesLeft(page).evaluate(el => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThanOrEqual(32);
  const counter = await page.locator('.rcd-jugades').boundingBox();
  const next = await page.locator('.rcd-previsions').boundingBox();
  expect(counter!.y + counter!.height).toBeLessThanOrEqual(next!.y);
}

test('el tauler, el faristol i les ajudes caben sense desplaçar la pàgina', async ({ page }) => {
  for (const size of [
    { width: 360, height: 640 },
    { width: 390, height: 844 },
    { width: 820, height: 1180 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(size);
    await openDaily(page);
    await expect(page.locator('.rcd-tauler')).toBeVisible();
    await checkCounter(page);
    const box = await page.locator('.rcd-ajudes').boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(size.height);
    const board = await page.locator('.rcd-tauler').boundingBox();
    expect(board!.x).toBeGreaterThanOrEqual(0);
    expect(board!.x + board!.width).toBeLessThanOrEqual(size.width);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);
  }
});

test('un nivell es desfà, es reprèn i es guanya en arribar als punts', async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./remicrack-del-dia/');
  await playNext(page);
  await expect(page.locator('.mj-level')).toHaveText('Nivell 1');
  let game = levelGame(0).game;
  const first = boardMoves(game.grid, shapeMask(game.shape))[0]!;
  await play(page, game, { t: 'swap', a: first.a, b: first.b });
  await expect(movesLeft(page)).toHaveText('14');
  await page.reload();
  await openLevel(page, 1);
  await expect(movesLeft(page)).toHaveText('14');
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(movesLeft(page)).toHaveText('15');
  await expect(score(page)).toHaveText('0');
  // La pista marca la jugada i el segon toc la fa.
  const win = page.locator('.mj-win');
  while (!await win.isVisible() && Number(await movesLeft(page).textContent()) > 0) {
    await page.getByRole('button', { name: 'Pista', exact: true }).click();
    await page.getByRole('button', { name: 'Fes-la' }).click();
    await settle(page);
    if (Number(await score(page).textContent()) >= goalOf(0)) break;
  }
  await expect(win.getByRole('img', { name: '1 estrella de 3' })).toBeVisible();
  await win.getByRole('button', { name: 'Juga el 2' }).click();
  await expect(page.locator('.mj-level')).toHaveText('Nivell 2');
  await openToday(page);
  await expect(movesLeft(page)).toHaveText('15');
});
