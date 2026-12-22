import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { leaveBoards, rollDice, rolledBoard } from './nivells';
import { parseCatalog, reconstruct, type CatalogFile } from '../src/remiglific/cataleg';
import { levelId } from '../src/remiglific/series';
import { STORE_KEY, emptyStore, withPlay } from '../src/remiglific/desat';
import { ALL_TILES, codeOfTile, indexOfCode } from '../src/remiglific/fitxes';
import { applyMove, confirm, draftOf, newPlay, robotStep, type Play } from '../src/remiglific/partida';

/*
 * El RemiGlífic al navegador. El 16 de desembre de 2026 és el dia 1 del
 * calendari: el repte és el registre 1 del catàleg, i les proves en coneixen
 * la solució de referència (la mateixa que fan servir les proves unitàries).
 *
 *   Taula: V8B8G8N8 G1G2G3G4 V5V6V7 N3N4N5 B6G6N6 V1V2V3
 *   Faristol: B1 N1 B2 B3 B5 G7
 *   Jugada 1: G1 surt de l'escala groga i fa grup amb B1 i N1.
 *   Jugada 2: B2 i B3 fan escala amb el B1; G1 i N1 tornen a les escales.
 *   Jugada 3: B5 i G7 (B4B5B6, G1…G7 i N1…N6).
 */
const TODAY = '2026-12-16';
const CATALOG = JSON.parse(readFileSync(new URL('../src/remiglific/cataleg/RemiGlific-365.json', import.meta.url), 'utf8')) as CatalogFile;
const GAME1 = reconstruct(CATALOG.games[0]);
const SINGLES = parseCatalog(JSON.parse(readFileSync(new URL('../src/remiglific/cataleg/RemiGlific-dau.json', import.meta.url), 'utf8')));
const LEVEL1 = SINGLES.games.find(g => g.id === levelId(0))!;

const idOf = (code: string) => ALL_TILES[indexOfCode(code)].id;
type Step = [string, 'new' | 'rack' | string];
const TURN1: Step[] = [['G1', 'new'], ['B1', 'G1'], ['N1', 'G1']];
const TURN2: Step[] = [['G1', 'G2'], ['N1', 'N2'], ['B2', 'B1'], ['B3', 'B1']];
const TURN3: Step[] = [['B4', 'new'], ['B5', 'B4'], ['B6', 'B4'], ['G6', 'G5'], ['G7', 'G5'], ['N6', 'N5']];

/** La fitxa a la taula o al faristol (no la del panell de la pista). */
const tile = (page: Page, code: string) => page.locator(`.rg :is(.board, .rack) [data-tile="${idOf(code)}"]`).first();
const button = (page: Page, name: string) => page.locator('.rg-botons').getByRole('button', { name, exact: true });
const turnLabel = (page: Page) => page.locator('.rg .mj-detail');
/** El repte del dia o el número del nivell. */
const today = (page: Page) => page.getByRole('button', { name: 'Torna al repte del dia' }).click();
const notice = (page: Page) => page.locator('.rg-avis');
const rackTiles = (page: Page) => page.locator('.rg .rack .tile');

/** La taula tal com es veu, en codis del catàleg i ordenada (cada jugada i entre elles). */
async function boardCodes(page: Page): Promise<string> {
  const melds = await page.locator('.rg .board .meld').evaluateAll((els) =>
    els.map((el) => [...el.querySelectorAll('[data-tile]')].map((t) => t.getAttribute('data-tile')!)),
  );
  const code = (id: string) => codeOfTile(ALL_TILES.find((t) => t.id === id)!);
  return melds.map((m) => m.map(code).sort().join('')).sort().join(' ');
}

/** Toca la fitxa i després el destí: una jugada nova, el faristol o la jugada on hi ha una altra fitxa. */
async function move(page: Page, [from, to]: Step, how: 'click' | 'tap' = 'click') {
  const press = (l: Locator) => (how === 'tap' ? l.tap() : l.click());
  await press(tile(page, from));
  if (to === 'new') await press(page.locator('.rg .new-meld'));
  else if (to === 'rack') await press(page.locator('.rg .return-tile'));
  else await press(page.locator(`.rg .board [data-tile="${idOf(to)}"]`).first());
}

async function moves(page: Page, list: Step[], how: 'click' | 'tap' = 'click') {
  for (const step of list) await move(page, step, how);
}

/** La mateixa icona que «Desfés», tant al faristol general com als quatre llocs del repte. */
async function expectUndoIcon(page: Page, target: Locator) {
  const icon = target.locator('svg.icona');
  await expect(icon).toBeVisible();
  expect(await icon.innerHTML()).toBe(await button(page, 'Desfés').locator('svg.icona').innerHTML());
}

/** Arrossega amb el ratolí, com al RemiQuatre. */
async function drag(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2 + 10, { steps: 3 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
}

/** Espera que els dos robots hagin jugat i torni a ser el teu torn. */
async function waitTurn(page: Page, n: number) {
  await expect(turnLabel(page)).toHaveText(`Jugada ${n} de 3`, { timeout: 15_000 });
  await expect(page.locator('.rg-estat')).toHaveText('Et toca: posa dues fitxes.', { timeout: 15_000 });
}

async function open(page: Page) {
  await page.goto('./remiglific/');
  await expect(page.getByRole('region', { name: 'RemiGlífic' })).toBeVisible();
  await expect(rackTiles(page)).toHaveCount(6);
}

async function solve(page: Page, how: 'click' | 'tap' = 'click') {
  await moves(page, TURN1, how);
  await button(page, 'Confirma').click();
  await waitTurn(page, 2);
  await moves(page, TURN2, how);
  await button(page, 'Confirma').click();
  await waitTurn(page, 3);
  await moves(page, TURN3, how);
  await button(page, 'Acaba').click();
}

const result = (page: Page) => page.getByRole('dialog', { name: 'Resultat del RemiGlífic' });

function cleanStart(page: Page, iso = `${TODAY}T12:00:00Z`) {
  return Promise.all([
    page.clock.setFixedTime(new Date(iso)),
    page.addInitScript(() => {
      if (!sessionStorage.getItem('e2e:net')) {
        for (const key of Object.keys(localStorage)) if (!key.startsWith('remigi:instruccions:')) localStorage.removeItem(key);
        sessionStorage.setItem('e2e:net', '1');
      }
      (window as unknown as { shared: unknown }).shared = null;
      navigator.share = async (data) => {
        (window as unknown as { shared: unknown }).shared = data;
      };
    }),
  ]);
}

test.beforeEach(async ({ page }) => {
  await cleanStart(page);
});

test('el bàner de l’inici obre directament el repte, sense ajuda automàtica', async ({ page }) => {
  await page.goto('./');
  const link = page.getByRole('navigation', { name: 'Reptes del dia' }).getByRole('button', { name: 'RemiGlífic', exact: true });
  await expect(link).toBeVisible();
  await expect(page.locator('.reptes-dia .repte-card')).toHaveCount(4);
  const codi = page.getByRole('button', { name: 'RemiQuatre', exact: true });
  const [a, b] = [(await link.boundingBox())!, (await codi.boundingBox())!];
  expect(Math.abs(a.height - b.height)).toBeLessThan(2);
  if (page.viewportSize()!.width >= 700) {
    expect(a.y).toBe(b.y);
    expect(a.x).toBeGreaterThan(b.x);
  } else {
    expect(a.y).toBeGreaterThan(b.y);
    expect(a.x).toBeLessThan(b.x);
  }
  // La Partida del dia continua sent a l'inici.
  await expect(page.getByRole('button', { name: /Partida del dia/ }).first()).toBeVisible();

  await link.click();
  await expect(page.getByRole('region', { name: 'RemiGlífic' })).toBeVisible();
  await expect(turnLabel(page)).toHaveText('Jugada 1 de 3');
  await expect(page.getByRole('dialog', { name: 'Com es juga' })).toHaveCount(0);
  await expect(page.locator('.rg-parella')).toHaveText('0 de 2');
  await expect(await boardCodes(page)).toBe('B6G6N6 B8G8N8V8 G1G2G3G4 N3N4N5 V1V2V3 V5V6V7');
  // Els rivals, amb tres fitxes tapades cadascun.
  await expect(page.locator('.rg-rival')).toHaveCount(2);
  await expect(page.locator('.rg-rival').first().locator('.rg-revers')).toHaveCount(3);
  // Enrere torna a l'inici.
  await page.getByRole('button', { name: 'Torna a l’inici' }).click();
  await expect(link).toBeVisible();
});

test('la solució de referència guanya: resultat, compartir sense revelar l’enigma', async ({ page }) => {
  await open(page);
  await solve(page);
  const dialog = result(page);
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  await expect(dialog).toContainText('Has guanyat!');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:remiglific:')))).toBe(true);
  await expect(dialog).toContainText('Moviments');
  await expect(dialog.locator('.rg-final-dades')).toContainText('13');
  await expect(dialog.getByRole('button', { name: 'Classificació' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Inici' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Comparteix' }).click();
  const shared = await page.evaluate(() => (window as unknown as { shared: { text: string } }).shared);
  expect(shared.text).toContain('RemiGlífic');
  expect(shared.text).not.toMatch(/\b[VBGN][1-8]\b/);
  expect(shared.text).not.toMatch(/vermell|blau|groc|negre/);
  // Un sol resultat per dia: tornar-hi mostra el tauler resolt i el mateix resultat.
  await page.reload();
  await expect(turnLabel(page)).toHaveText('Resolt');
  const store = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), STORE_KEY);
  expect(Object.keys(store.results)).toEqual([TODAY]);
  expect(store.results[TODAY]).toMatchObject({ id: 1, hints: 0, moves: 13 });
  await page.getByRole('button', { name: 'Següent repte RemiColles' }).click();
  await expect(page.locator('.rj-colles .rj-board')).toBeVisible();
});

test('una distribució alternativa també val, i els robots tornen a la de referència', async ({ page }) => {
  await open(page);
  await moves(page, [...TURN1, ['V8', 'V5']]);
  await button(page, 'Confirma').click();
  await expect(notice(page)).toBeEmpty();
  await waitTurn(page, 2);
  // Els robots han portat la taula a l'estat de referència: el V8 torna amb els vuits.
  expect(await boardCodes(page)).toBe(
    'B1G1N1 B6G6N6 B8G8N8V8 G2G3G4G5 N2N3N4N5 V1V2V3 V5V6V7',
  );
  await expect(rackTiles(page)).toHaveCount(4);
});

test('una tercera fitxa i una fitxa antiga es rebutgen; desfer recula pas a pas', async ({ page }) => {
  await open(page);
  await moves(page, TURN1);
  await expect(page.locator('.rg-parella')).toHaveText('2 de 2');
  // Una tercera fitxa del faristol: no entra.
  await move(page, ['B2', 'V1']);
  await expect(notice(page)).toContainText('Ja tens dues fitxes a la taula');
  await expect(rackTiles(page)).toHaveCount(4);
  // Una fitxa que ja era a la taula no pot anar al faristol.
  await tile(page, 'V1').click();
  const back = page.getByRole('button', { name: 'Torna la fitxa al faristol', exact: true });
  await expectUndoIcon(page, back);
  await back.click();
  await expect(notice(page)).toContainText('només pots tornar al faristol les que acabes de baixar');
  // Les baixades aquest torn sí que hi tornen.
  await move(page, ['N1', 'rack']);
  await expect(rackTiles(page)).toHaveCount(5);
  // Desfés: el N1 torna a la taula, i després el B1 i el G1 fins a l'inici del torn.
  await button(page, 'Desfés').click();
  await expect(rackTiles(page)).toHaveCount(4);
  for (let i = 0; i < 3; i++) await button(page, 'Desfés').click();
  await expect(rackTiles(page)).toHaveCount(6);
  expect(await boardCodes(page)).toBe('B6G6N6 B8G8N8V8 G1G2G3G4 N3N4N5 V1V2V3 V5V6V7');
  await expect(button(page, 'Desfés')).toBeDisabled();
  // Confirmar sense dues fitxes no gasta el torn.
  await button(page, 'Confirma').click();
  await expect(notice(page)).toContainText('Cal baixar dues fitxes del faristol');
  await expect(turnLabel(page)).toHaveText('Jugada 1 de 3');
});

test('una combinació que no val no es pot confirmar i no revela la parella', async ({ page }) => {
  await open(page);
  await moves(page, [['B5', 'new'], ['G7', 'B5']]);
  await button(page, 'Confirma').click();
  await expect(notice(page)).toContainText('Hi ha combinacions que no valen');
  await expect(notice(page)).not.toContainText('B1');
  await expect(turnLabel(page)).toHaveText('Jugada 1 de 3');
});

test('dues pistes progressives per torn, comptades un sol cop', async ({ page }) => {
  await open(page);
  const hint = page.locator('.rg-botons .mj-tools button').nth(1);
  await hint.click();
  const panel = page.getByRole('region', { name: 'Pista' });
  await expect(panel).toBeVisible();
  // La forma amb dos buits: on aniran les dues fitxes, sense dir quines són.
  await expect(panel.locator('.quiz-buit')).toHaveCount(2);
  await expect(hint).toHaveText('Tanca');
  await panel.getByRole('button', { name: /Segona pista/ }).click();
  // Les fitxes de la taula que convé moure queden marcades (el G1).
  await expect(page.locator(`.rg .board [data-tile="${idOf('G1')}"]`)).toHaveAttribute('aria-label', /recol·locava/);
  // Tancar-la i tornar-la a obrir no torna a comptar.
  await hint.click();
  await expect(hint).toHaveText('Pista 2/2');
  await hint.click();
  await hint.click();
  await expect(hint).toHaveText('Pista 2/2');
  await solve(page);
  await expect(result(page)).toBeVisible({ timeout: 10_000 });
  const store = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), STORE_KEY);
  expect(store.results[TODAY].hints).toBe(2);
});

test('doble confirmació: només compta una jugada', async ({ page }) => {
  await open(page);
  await moves(page, TURN1);
  await button(page, 'Confirma').dblclick();
  await waitTurn(page, 2);
  await expect(rackTiles(page)).toHaveCount(4);
  await expect(notice(page)).toBeEmpty();
  const store = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), STORE_KEY);
  expect(store.plays[TODAY].step).toBe(3);
  expect(store.plays[TODAY].moves).toBe(3);
});

/** La partida desada just després que el robot A hagi jugat (pas 2), com la deixaria l'app. */
function playBetweenAandB(): Play {
  let p = newPlay(GAME1, TODAY, 1);
  for (const [from, to] of TURN1) {
    const board = draftOf(p)!.board;
    const destination =
      to === 'new' ? { kind: 'new' as const } : { kind: 'meld' as const, index: board.findIndex((m) => m.some((t) => t.id === idOf(to))) };
    p = applyMove(p, idOf(from), destination).play;
  }
  return robotStep(confirm({ ...p, started: true, elapsedMs: 20_000 }), GAME1);
}

test('represa entre A i B: B juga un sol cop i torna el teu torn', async ({ page }) => {
  const play = playBetweenAandB();
  expect(play.step).toBe(2);
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem('e2e:represa')) return;
      sessionStorage.setItem('e2e:represa', '1');
      localStorage.setItem(key, value);
    },
    [STORE_KEY, JSON.stringify(withPlay(emptyStore(), play))],
  );
  await page.goto('./remiglific/');
  await waitTurn(page, 2);
  // A no ha tornat a jugar: li queden dues fitxes; B n'ha jugat una.
  await expect(page.locator('.rg-rival').nth(0).locator('.rg-revers')).toHaveCount(2);
  await expect(page.locator('.rg-rival').nth(1).locator('.rg-revers')).toHaveCount(2);
  expect(await boardCodes(page)).toBe('B1G1N1 B6G6N6 B8G8N8V8 G2G3G4G5 N2N3N4N5 V1V2V3 V5V6V7');
  const store = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), STORE_KEY);
  expect(store.plays[TODAY].step).toBe(3);
  // I es pot acabar normalment.
  await moves(page, TURN2);
  await button(page, 'Confirma').click();
  await waitTurn(page, 3);
});

test('si passa mitjanit a mig repte, s’acaba el del dia original', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-16T22:58:00Z')); // 23:58 a Barcelona
  await open(page);
  await moves(page, TURN1);
  await button(page, 'Confirma').click();
  await waitTurn(page, 2);
  // Passa mitjanit (17 de desembre a Barcelona).
  await page.clock.setFixedTime(new Date('2026-12-16T23:02:00Z'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(turnLabel(page)).toHaveText('Jugada 2 de 3');
  await expect(page.locator('.rg-altre-dia')).toContainText('compta per a aquell dia');
  await moves(page, TURN2);
  await button(page, 'Confirma').click();
  await waitTurn(page, 3);
  await moves(page, TURN3);
  await button(page, 'Acaba').click();
  await expect(result(page)).toContainText('repte 1');
  const store = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), STORE_KEY);
  expect(Object.keys(store.results)).toEqual([TODAY]);
  // L'endemà, el repte nou (el 2) comença de zero.
  await page.reload();
  await expect(turnLabel(page)).toHaveText('Jugada 1 de 3');
  expect(await boardCodes(page)).not.toBe('B6G6N6 B8G8N8V8 G1G2G3G4 N3N4N5 V1V2V3 V5V6V7');
  await expect(page.locator('.rg-altre-dia')).toHaveCount(0);
});

test('a mig repte d’ahir, l’app el proposa acabar', async ({ page }) => {
  await open(page);
  await moves(page, TURN1);
  await button(page, 'Confirma').click();
  await waitTurn(page, 2);
  await page.clock.setFixedTime(new Date('2026-12-17T12:00:00Z'));
  await page.reload();
  // El d'ahir s'obre per acabar-lo, amb el camí cap al d'avui.
  await expect(turnLabel(page)).toHaveText('Jugada 2 de 3');
  await page.locator('.rg-altre-dia').getByRole('button', { name: 'Ves al d’avui' }).click();
  await expect(turnLabel(page)).toHaveText('Jugada 1 de 3');
  await page.locator('.rg-altre-dia').getByRole('button', { name: 'Acaba’l' }).click();
  await expect(turnLabel(page)).toHaveText('Jugada 2 de 3');
});

test('dos dispositius veuen el mateix repte i els mateixos rivals', async ({ browser }: { browser: Browser }) => {
  const look = async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(`${TODAY}T08:00:00Z`));
    await open(page);
    const seen = { board: await boardCodes(page), rivals: await page.locator('.rg-rival-nom').allTextContents(), rack: await rackTiles(page).count() };
    await context.close();
    return seen;
  };
  const [a, b] = await Promise.all([look(), look()]);
  expect(a).toEqual(b);
  expect(a.board).toBe('B6G6N6 B8G8N8V8 G1G2G3G4 N3N4N5 V1V2V3 V5V6V7');
});

test('amb el ratolí: arrossegar crea una jugada nova i hi afegeix fitxes', async ({ page, isMobile }) => {
  test.skip(isMobile, 'el ratolí només a l’escriptori');
  await open(page);
  await drag(page, tile(page, 'G1'), page.locator('.rg .new-meld'));
  await drag(page, tile(page, 'B1'), page.locator(`.rg .board [data-tile="${idOf('G1')}"]`));
  await drag(page, tile(page, 'N1'), page.locator(`.rg .board [data-tile="${idOf('G1')}"]`));
  expect(await boardCodes(page)).toContain('B1G1N1');
  await expect(page.locator('.rg-parella')).toHaveText('2 de 2');
  await button(page, 'Confirma').click();
  await waitTurn(page, 2);
});

for (const [name, viewport, touch] of [
  ['mòbil estret', { width: 320, height: 640 }, true],
  ['tauleta', { width: 820, height: 1180 }, true],
  ['escriptori', { width: 1440, height: 900 }, false],
] as const) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: touch, isMobile: touch && viewport.width < 500 });

    test(`${name}: tot hi cap i es pot jugar ${touch ? 'amb el dit' : 'amb el ratolí'}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'escriptori', 'la mida ja la fixa la prova');
      await open(page);
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width).toBeLessThanOrEqual(viewport.width);
      for (const label of ['Desfés', 'Pista', 'Confirma']) await expect(button(page, label)).toBeInViewport();
      await expect(rackTiles(page).last()).toBeInViewport();
      await expect(page.locator('.rg .board .meld')).toHaveCount(6);
      const size = (await tile(page, 'B1').boundingBox())!;
      expect(size.width).toBeGreaterThanOrEqual(22);
      await solve(page, touch ? 'tap' : 'click');
      await expect(result(page)).toBeVisible({ timeout: 10_000 });
      await expect(result(page).getByRole('button', { name: 'Comparteix' })).toBeInViewport();
    });
  });
}

async function openSingle(page: Page) {
  await page.clock.setFixedTime(new Date('2026-12-18T12:00:00Z'));
  await page.goto('./remiglific/');
  await expect(rackTiles(page)).toHaveCount(4);
  await expect(page.locator('.rg .board .meld')).toHaveCount(4);
  await expect(page.locator('.rg-rivals')).toHaveCount(0);
  await expect(page.getByText('Baixa exactament dues fitxes', { exact: true })).toBeVisible();
}

test('una jugada, set moviments i dues fitxes que es queden al faristol', async ({ page }) => {
  await openSingle(page);
  await moves(page, [['N7', 'V7'], ['B6', 'N6'], ['G6', 'N6'], ['N5', 'new'], ['G5', 'N5'], ['V5', 'N5'], ['G2', 'G3']]);
  await expect(page.locator('.rg-objectiu-breu')).toContainText('Moviments · 7');
  await button(page, 'Confirma').click();
  await expect(result(page)).toContainText('Mínim del repte · 7 moviments');
  await page.reload();
  await expect(result(page)).toBeVisible();
  await expect(rackTiles(page)).toHaveCount(2);
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), STORE_KEY);
  expect(saved.results['2026-12-18']).toMatchObject({ version: 2, id: 1, hints: 0, moves: 7, turnMoves: [7] });
  await result(page).getByRole('button', { name: 'Partida a l’atzar' }).click();
  await expect(page.locator('.mj-info')).toContainText('A l’atzar');
  await expect(rackTiles(page)).toHaveCount(4);
  await button(page, 'Pista').click();
  await today(page);
  await expect(result(page)).toContainText('Mínim del repte · 7 moviments');
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), STORE_KEY)).toEqual(saved);
});

test('les partides a l’atzar no alteren la del dia a mitges i conserven les pistes', async ({ page }) => {
  await openSingle(page);
  await move(page, ['G2', 'G3']);
  await button(page, 'Pista').click();
  const board = await boardCodes(page);
  const daily = () => page.evaluate((key) => localStorage.getItem(key), STORE_KEY);
  const id = await rollDice(page, 'remiglific');
  await expect(rackTiles(page)).toHaveCount(4);
  await expect(button(page, 'Pista')).toBeVisible();
  const saved = await daily();
  const first = await boardCodes(page);
  await button(page, 'Pista').click();
  expect(await daily()).toBe(saved);
  await today(page);
  // Els daus recuperen la partida a mitges.
  expect(await rollDice(page, 'remiglific')).toBe(id);
  await expect(button(page, 'Pista 1/2')).toBeVisible();
  expect(await boardCodes(page)).toBe(first);
  await today(page);
  await expect(page.locator('.mj-day')).toHaveText('Avui · 18/12');
  await expect(button(page, 'Pista 1/2')).toBeVisible();
  expect(await boardCodes(page)).toBe(board);
  await button(page, 'Desfés').click();
  await expect(rackTiles(page)).toHaveCount(4);
  // Un segon toc als daus porta un altre tauler.
  await rollDice(page, 'remiglific');
  await page.getByRole('button', { name: 'Una altra partida a l’atzar' }).click();
  expect(await rolledBoard(page, 'remiglific')).not.toBe(id);
  await expect.poll(() => boardCodes(page)).not.toBe(first);
});

test('una partida a l’atzar resolta amb el mínim dona tres estrelles i els daus en porten una altra', async ({ page }) => {
  await leaveBoards(page, 'remiglific', [0]);
  await openSingle(page);
  // Els passos surten de la solució de referència.
  expect(await rollDice(page, 'remiglific')).toBe(0);
  const target = LEVEL1.states[1].board.map(row => row.map(tile => tile.id));
  for (const row of target) {
    const here = () => page.locator('.rg .board .meld').evaluateAll(rows => rows.map(r => [...r.querySelectorAll('[data-tile]')].map(t => t.getAttribute('data-tile')!)));
    let base = (await here()).filter(ids => ids.every(id => row.includes(id))).sort((a, b) => b.length - a.length)[0]?.[0];
    for (const id of row) {
      if (id === base || (await here()).some(ids => ids.includes(id) && base && ids.includes(base))) continue;
      await page.locator(`.rg :is(.board, .rack) [data-tile="${id}"]`).first().click();
      if (base) await page.locator(`.rg .board [data-tile="${base}"]`).first().click();
      else { await page.locator('.rg .new-meld').click(); base = id; }
    }
  }
  await button(page, 'Confirma').click();
  const win = page.locator('.mj-win');
  await expect(win.locator('.mj-stars')).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:remiglific:')))).toBe(false);
  await win.getByRole('button', { name: 'Una altra partida a l’atzar' }).click();
  await expect(rackTiles(page)).toHaveCount(4);
  expect(await rolledBoard(page, 'remiglific')).not.toBe(0);
});

test('la segona pista mostra dos buits i reiniciar conserva les pistes', async ({ page }) => {
  await openSingle(page);
  const original = await boardCodes(page);
  await move(page, ['G2', 'G3']);
  await expect(rackTiles(page)).toHaveCount(3);
  const back = page.locator('.rg-forat');
  await expectUndoIcon(page, back);
  const sizes = await page.locator('.rg .rg-llocs > button').evaluateAll((buttons) =>
    buttons.map((b) => [b.clientWidth, b.clientHeight]),
  );
  expect(sizes).toEqual(Array(4).fill(sizes[1]));
  await back.click();
  await expect(rackTiles(page)).toHaveCount(4);
  await button(page, 'Desfés').click();
  await expect(rackTiles(page)).toHaveCount(3);
  await button(page, 'Pista').click();
  const panel = page.getByRole('region', { name: 'Pista' });
  await expect(panel).toContainText('3 grups i 2 escales');
  await expect(panel.locator('.tile')).toHaveCount(0);
  await panel.getByRole('button', { name: 'Segona pista' }).click();
  await expect(panel.locator('.quiz-buit')).toHaveCount(2);
  await expect(page.locator('.rg .board .moved')).toHaveCount(5);
  await page.getByRole('button', { name: 'Reinicia' }).click();
  await page.reload();
  await expect(rackTiles(page)).toHaveCount(4);
  expect(await boardCodes(page)).toBe(original);
  await expect(button(page, 'Pista 2/2')).toBeVisible();
});

test('el tauler compacte i les accions caben en mòbil, tauleta i escriptori', async ({ page }) => {
  await openSingle(page);
  for (const [width, height] of [[320, 568], [320, 640], [360, 640], [390, 844], [430, 932], [820, 1180], [1180, 820], [1440, 900], [740, 360], [568, 320]]) {
    await page.setViewportSize({ width, height });
    const field = page.locator('.rg .board');
    // En mòbil el quocient d’IntersectionObserver s’arrodoneix a píxels
    // físics. Comprovem les quatre vores i les retallades dels contenidors.
    for (const control of [button(page, 'Confirma'), page.locator('.rg .rack'), page.locator('.mj-info .mj-dice')]) {
      await expect(control).toBeVisible();
      await expect.poll(() => control.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        let hidden = Math.max(0, -rect.top, -rect.left, rect.right - innerWidth, rect.bottom - innerHeight);
        for (let parent = el.parentElement; parent; parent = parent.parentElement) {
          const box = parent.getBoundingClientRect();
          const style = getComputedStyle(parent);
          if (style.overflowX !== 'visible') hidden = Math.max(hidden, box.left - rect.left, rect.right - box.right);
          if (style.overflowY !== 'visible') hidden = Math.max(hidden, box.top - rect.top, rect.bottom - box.bottom);
        }
        return hidden;
      }), { message: 'Controls de ' + width + ' × ' + height }).toBeLessThan(0.5);
    }
    await expect.poll(async () => field.evaluate((el) =>
      el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1,
    ), { message: 'Tauler de ' + width + ' × ' + height }).toBe(true);
    const board = (await field.boundingBox())!;
    const rack = (await page.locator('.rg .rack').boundingBox())!;
    expect(board.width).toBeLessThanOrEqual(545);
    if (width <= 430) {
      expect(board.y).toBeLessThan(128);
      expect(board.height).toBeGreaterThan(height - 400);
      const piece = field.locator('.tile').first();
      const minWidth = width >= 390 ? 52 : height >= 640 ? 44 : 33;
      await expect.poll(() => piece.evaluate(el => el.clientWidth)).toBeGreaterThanOrEqual(minWidth);
      expect(await piece.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThan(minWidth / 2);
    }
    if (width > height) expect(rack.x).toBeGreaterThanOrEqual(board.x + board.width - 1);
    else expect(rack.y).toBeGreaterThanOrEqual(board.y + board.height - 1);
  }
});

test('al mòbil hi caben la pista i les fitxes del repte diari i de les partides a l’atzar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSingle(page);
  const field = page.locator('.rg .board');
  await button(page, 'Pista').click();
  await page.getByRole('button', { name: 'Segona pista' }).click();
  await page.setViewportSize({ width: 320, height: 568 });
  await expect.poll(() => field.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await expect(button(page, 'Confirma')).toBeInViewport({ ratio: .99 });
  await page.setViewportSize({ width: 390, height: 844 });
  await rollDice(page, 'remiglific');
  await expect.poll(() => field.locator('.tile').first().evaluate(el => el.clientWidth)).toBeGreaterThanOrEqual(52);
  await expect.poll(() => field.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await expect(button(page, 'Confirma')).toBeInViewport({ ratio: .99 });
});

test('una partida a mitges del dia 17 es conserva en estrenar el catàleg el dia 18', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-17T22:58:00Z'));
  await open(page);
  await button(page, 'Pista').click();
  const old = await boardCodes(page);
  await page.clock.setFixedTime(new Date('2026-12-17T23:02:00Z'));
  await page.reload();
  await expect(rackTiles(page)).toHaveCount(6);
  await page.getByRole('button', { name: 'Ves al d’avui' }).click();
  await expect(rackTiles(page)).toHaveCount(4);
  await expect(page.locator('.mj-day')).toHaveText('Avui · 18/12');
  await move(page, ['G2', 'G3']);
  await page.getByRole('button', { name: 'Acaba’l' }).click();
  await expect(rackTiles(page)).toHaveCount(6);
  await expect(button(page, 'Pista 1/2')).toBeVisible();
  expect(await boardCodes(page)).toBe(old);
  await page.getByRole('button', { name: 'Ves al d’avui' }).click();
  await expect(rackTiles(page)).toHaveCount(3);
  await expect(button(page, 'Pista')).toBeVisible();
});

test('la taula, el faristol i les pistes respecten l’estil de fitxes del Remigi', async ({ page }) => {
  await openSingle(page);
  for (const style of ['invers', 'classic']) {
    await page.evaluate((value) => localStorage.setItem('remigi:fitxes', value), style);
    await page.reload();
    await expect(rackTiles(page)).toHaveCount(4);
    await expect(page.locator('.app.fitxes-inverses')).toHaveCount(style === 'invers' ? 1 : 0);
    for (const area of ['.board', '.rack']) {
      const tiles = page.locator('.rg ' + area + ' .tile');
      await expect(tiles.locator('.tile-forma:visible')).toHaveCount(await tiles.count());
    }
    await page.locator('.rg-botons').getByRole('button', { name: /^Pista/ }).click();
    const panel = page.getByRole('region', { name: 'Pista' });
    if (style === 'invers') await panel.getByRole('button', { name: 'Segona pista' }).click();
    await expect(panel.locator('.tile-forma').first()).toBeVisible();
  }
});

test('les escales sempre pugen al repte del dia, a l’atzar, en recarregar i en desfer', async ({ page }) => {
  await openSingle(page);
  const order = () => page.locator('.rg .board .meld').evaluateAll(rows =>
    rows.map(row => [...row.querySelectorAll('[data-tile]')].map(t => Number(t.textContent))));
  const initial = await order();
  const ascending = (rows: number[][]) => rows.length > 0 &&
    rows.every(row => row.every((n, i) => !i || n === row[i - 1] || n === row[i - 1] + 1));
  expect(ascending(initial)).toBe(true);
  await move(page, ['G2', 'G3']);
  const extended = await order();
  expect(extended[2]).toEqual([2, 3, 4, 5, 6]);
  await page.reload();
  await expect(rackTiles(page)).toHaveCount(3);
  expect(await order()).toEqual(extended);
  await button(page, 'Desfés').click();
  expect(await order()).toEqual(initial);
  await rollDice(page, 'remiglific');
  expect(ascending(await order())).toBe(true);
});

test('les escales de sis a vuit ocupen una sola línia i ajusten tot el tauler', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSingle(page);
  const field = page.locator('.rg .board');
  for (const width of [390, 320, 430]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    let previous = Infinity;
    for (const count of [6, 7, 8]) {
      // Reproduïm també les combinacions provisionals mentre es mouen les fitxes.
      const size = await field.evaluate((board, n) => {
        const row = board.querySelector('.meld')!;
        while (row.children.length > n) row.lastElementChild!.remove();
        while (row.children.length < n) row.append(row.firstElementChild!.cloneNode(true));
        const first = row.firstElementChild!.getBoundingClientRect();
        const last = row.lastElementChild!.getBoundingClientRect();
        const box = row.getBoundingClientRect();
        return {
          width: first.width, dy: Math.abs(first.top - last.top),
          edge: Math.max(Math.abs(first.left - box.left), Math.abs(box.right - last.right)),
          mismatch: Math.max(...Array.from(board.querySelectorAll('.meld .tile'), t =>
            Math.abs(t.getBoundingClientRect().width - first.width))),
          overflow: board.scrollWidth - board.clientWidth,
        };
      }, count);
      expect(size.width).toBeLessThan(previous);
      expect(size.dy).toBeLessThan(1);
      expect(size.edge).toBeLessThan(1.5);
      expect(size.mismatch).toBeLessThan(.5);
      expect(size.overflow).toBeLessThanOrEqual(1);
      previous = size.width;
    }
  }
});
