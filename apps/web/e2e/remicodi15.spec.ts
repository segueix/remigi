import { expect, test, type Locator, type Page } from '@playwright/test';
import { RULES, RULES_V3_FROM, allCodes, dailyCode, tileName } from '../src/remicodi/codi';
import { THREE_KNOWN_TEXT, cluesOf, isLegalRow, knowledgeOf, startRow } from '../src/remicodi/regles';

/*
 * El RemiCodi de 15 fitxes (regles de la versió 3): un dia posterior a
 * l'activació. El faristol del dia surt del motor i els intents es calculen
 * amb les mateixes regles del joc, de manera que les proves saben quines
 * files són legals sense mirar res de la pàgina.
 */
const DAY = addDays(RULES_V3_FROM, 3);
const SECRET = dailyCode(DAY, 15);
const [s0, s1, s2, s3] = SECRET;
const v3 = RULES[3];
/** Fitxes que l'oponent no té. */
const OUT = Array.from({ length: 15 }, (_, i) => i).filter((i) => !SECRET.includes(i));

function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const know = (guesses: number[][], secret: readonly number[] = SECRET) => knowledgeOf(cluesOf(secret, guesses), v3);
/**
 * Intents legals que no encerten, triats en ordre lexicogràfic. Segons el
 * faristol, les regles poden acabar obligant a encertar abans del vuitè: els
 * dies d'aquestes proves estan triats perquè n'hi hagi prou.
 */
function misses(n: number, secret: readonly number[] = SECRET): number[][] {
  const out: number[][] = [];
  for (const c of allCodes(15)) {
    if (out.length === n) break;
    if (c.join() !== secret.join() && isLegalRow(know(out, secret), c)) out.push(c);
  }
  return out;
}

const rackTile = (page: Page, id: number) => page.locator('.cd-faristol-fitxa').nth(id);
const slot = (page: Page, i: number) => page.locator(`[data-casella="${i}"]`);
const validate = (page: Page) => page.getByRole('button', { name: 'Valida', exact: true });
const message = (page: Page) => page.locator('.cd-missatge');
const tries = (page: Page, n: number) => expect(page.getByLabel(`Intents: ${n} de 8`)).toBeVisible();

/**
 * Escriu un intent a la fila activa, que ja porta les verdes de l'intent
 * anterior: deixa les que hi van, treu les que no (excepció de les tres) i
 * posa la resta triant la casella. Després valida.
 */
async function enter(page: Page, code: readonly number[], before: number[][], secret: readonly number[] = SECRET) {
  const row = startRow(know(before, secret));
  for (let i = 0; i < 4; i++) {
    if (row[i] === code[i]) continue;
    if (row[i] !== null) await slot(page, i).click();
    await slot(page, i).click();
    await rackTile(page, code[i]).click();
  }
  await validate(page).click();
}

async function dragBetween(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2 + 10, { steps: 3 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
}

function setDay(page: Page, day: string) {
  return page.clock.setFixedTime(new Date(`${day}T12:00:00Z`));
}

test.beforeEach(async ({ page }) => {
  await setDay(page, DAY);
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('e2e:net')) {
      localStorage.clear();
      sessionStorage.setItem('e2e:net', '1');
      localStorage.setItem('remigi:remicodi:ajuda', '1');
      localStorage.setItem('remigi:remicodi:ajuda:v3', '1');
    }
  });
});

test('15 fitxes en tres files de cinc, i «Com es juga» nou amb l’excepció de les tres', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('e2e:ajuda')) return;
    sessionStorage.setItem('e2e:ajuda', '1');
    localStorage.removeItem('remigi:remicodi:ajuda:v3');
  });
  await page.goto('./remicodi/');
  const help = page.getByRole('dialog', { name: 'Com es juga' });
  await expect(help).toBeVisible();
  await expect(help).toContainText('de les 15 del teu faristol (cinc colors, de l’1 al 3)');
  await help.getByRole('button', { name: 'Pas 5 de l’exemple' }).click();
  await expect(help).toContainText('Excepció: amb tres descobertes en pots deixar una fora, encara que sigui verda');
  await expect(help.getByLabel('2 lila: no hi és', { exact: true })).toBeVisible();
  await expect(help).toContainText('l’intent 3 aparta el 3 groc');
  await help.getByRole('button', { name: 'Som-hi!' }).click();

  const tiles = page.locator('.cd-faristol-fitxa');
  await expect(tiles).toHaveCount(15);
  const boxes = await tiles.evaluateAll((list) => list.map((el) => el.getBoundingClientRect()).map((r) => ({ x: Math.round(r.left), y: Math.round(r.top) })));
  // Tres files (els uns, els dosos i els tresos) i una columna per color.
  for (const row of [0, 5, 10]) expect(new Set(boxes.slice(row, row + 5).map((b) => b.y)).size).toBe(1);
  expect(boxes[5].y).toBeGreaterThan(boxes[0].y);
  expect(boxes[10].y).toBeGreaterThan(boxes[5].y);
  for (let c = 0; c < 5; c++) expect(new Set([boxes[c].x, boxes[c + 5].x, boxes[c + 10].x]).size).toBe(1);
  await expect(page.getByRole('button', { name: '3 lila', exact: true })).toBeVisible();
  // La segona vegada ja no surt sola.
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Com es juga' })).toHaveCount(0);
});

test('l’exemple de les tres: la fila nova porta les verdes, se’n pot apartar una i es guanya', async ({ page }) => {
  await page.goto('./remicodi/');
  const x = OUT[0];
  const g1 = [s0, s1, s2, x];
  await enter(page, g1, []);
  await tries(page, 1);
  await expect(message(page)).toContainText(THREE_KNOWN_TEXT);
  // La fila següent ja porta les tres verdes, però no es valida sola.
  for (let i = 0; i < 3; i++) await expect(slot(page, i)).toHaveAccessibleName(`Casella ${i + 1}: ${tileName(SECRET[i])}, verda`);
  await expect(slot(page, 3)).toHaveAccessibleName('Casella 4: buida');
  // Amb tres descobertes, una verda es pot retirar (i tornar a posar).
  await slot(page, 2).click();
  await expect(slot(page, 2)).toHaveAccessibleName('Casella 3: buida');
  await rackTile(page, s2).click();
  await expect(slot(page, 2)).toHaveAccessibleName(`Casella 3: ${tileName(s2)}, verda`);
  await slot(page, 2).click();
  // Dues fitxes noves: una a la casella de la verda apartada i l'altra a la quarta.
  const fresh = OUT.find((id) => id !== x)!;
  await slot(page, 2).click();
  await rackTile(page, fresh).click();
  await rackTile(page, s3).click();
  await validate(page).click();
  await tries(page, 2);
  // L'omesa continua descoberta: ara la fila ja és la solució, però cal validar-la.
  for (let i = 0; i < 4; i++) await expect(slot(page, i)).toHaveAccessibleName(`Casella ${i + 1}: ${tileName(SECRET[i])}, verda, fixa`);
  await expect(page.locator('.cd-fila.feta')).toHaveCount(2);
  await validate(page).click();
  const result = page.getByRole('dialog', { name: 'Resultat del RemiCodi' });
  await expect(result).toBeVisible();
  await expect(result.locator('dd').first()).toHaveText('3/8');
});

test('les accions que les regles no permeten no canvien la fila ni gasten intents', async ({ page }) => {
  await page.goto('./remicodi/');
  const [a, b, c] = OUT;
  // s1 a la casella 1: blava. a, b i c: vermelles.
  await enter(page, [s1, a, b, c], []);
  await tries(page, 1);
  // Senyals del faristol: blava, vermella i nova (no només amb el color).
  await expect(rackTile(page, s1)).toHaveAttribute('data-estat', 'blava');
  await expect(rackTile(page, s1).locator('.cd-senyal')).toHaveText('↔');
  await expect(rackTile(page, a)).toHaveAttribute('data-estat', 'vermella');
  await expect(rackTile(page, a)).toHaveAttribute('aria-disabled', 'true');
  await expect(rackTile(page, s0)).toHaveAttribute('data-estat', 'nova');
  await expect(message(page)).toContainText('Intent 1');
  // Una vermella no es pot jugar.
  // (Està marcada com a no disponible per als lectors de pantalla, però el toc explica per què.)
  await rackTile(page, a).click({ force: true });
  await expect(message(page)).toContainText(`${tileName(a)}: ja ha tingut marc vermell`);
  await expect(slot(page, 0)).toHaveAccessibleName('Casella 1: buida');
  // Una blava no torna a la casella on ja ha estat blava (triant la casella o arrossegant-la).
  await slot(page, 0).click();
  await rackTile(page, s1).click();
  await expect(message(page)).toContainText(`${tileName(s1)} ja ha estat blava a la casella 1`);
  await expect(slot(page, 0)).toHaveAccessibleName('Casella 1: buida');
  await dragBetween(page, rackTile(page, s1), slot(page, 0));
  await expect(slot(page, 0)).toHaveAccessibleName('Casella 1: buida');
  // Tocada sense casella, va a la primera on pot anar.
  await rackTile(page, s1).click();
  await expect(slot(page, 1)).toHaveAccessibleName(`Casella 2: ${tileName(s1)}`);
  // Intercanviar-la cap a la casella 1, tampoc.
  await dragBetween(page, slot(page, 1), slot(page, 0));
  await expect(slot(page, 1)).toHaveAccessibleName(`Casella 2: ${tileName(s1)}`);
  // Copiar l'intent 1: només hi queda el que pot tornar a la seva casella (res), i es pot desfer.
  await page.locator('.cd-fila.feta').first().getByRole('button').click();
  await expect(message(page)).toContainText('Has copiat l’intent 1 sense les 4 fitxes que no poden tornar');
  for (let i = 0; i < 4; i++) await expect(slot(page, i)).toHaveAccessibleName(`Casella ${i + 1}: buida`);
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(slot(page, 1)).toHaveAccessibleName(`Casella 2: ${tileName(s1)}`);
  // Una fila completa sense la descoberta: no es valida i no gasta cap intent.
  await page.getByRole('button', { name: 'Buida', exact: true }).click();
  const fresh = [s0, s2, s3, OUT[3]];
  for (const id of fresh) await rackTile(page, id).click();
  await validate(page).click();
  await expect(message(page)).toContainText(`Cal fer servir la fitxa descoberta: ${tileName(s1)}`);
  await tries(page, 1);
  await expect(page.locator('.cd-fila.feta')).toHaveCount(1);
});

test('amb una verda, queda fixa; en recarregar, una verda apartada amb l’excepció continua fora', async ({ page }) => {
  await page.goto('./remicodi/');
  const [a, b, c, d] = OUT;
  await enter(page, [s0, a, b, c], []);
  await expect(slot(page, 0)).toHaveAccessibleName(`Casella 1: ${tileName(s0)}, verda, fixa`);
  await slot(page, 0).click();
  await expect(message(page)).toContainText('les verdes es queden al seu lloc');
  await expect(slot(page, 0)).toHaveAccessibleName(`Casella 1: ${tileName(s0)}, verda, fixa`);
  // «Buida» la deixa al seu lloc.
  await rackTile(page, d).click();
  await page.getByRole('button', { name: 'Buida', exact: true }).click();
  await expect(slot(page, 0)).toHaveAccessibleName(`Casella 1: ${tileName(s0)}, verda, fixa`);
  await expect(slot(page, 1)).toHaveAccessibleName('Casella 2: buida');
  // Ara tres verdes, se n'aparta una i es recarrega.
  await enter(page, [s0, s1, s2, d], [[s0, a, b, c]]);
  await expect(message(page)).toContainText(THREE_KNOWN_TEXT);
  await slot(page, 1).click();
  await expect(slot(page, 1)).toHaveAccessibleName('Casella 2: buida');
  await page.reload();
  await expect(page.locator('.cd-fila.feta')).toHaveCount(2);
  await expect(slot(page, 1)).toHaveAccessibleName('Casella 2: buida');
  await expect(slot(page, 0)).toHaveAccessibleName(`Casella 1: ${tileName(s0)}, verda`);
  await expect(slot(page, 2)).toHaveAccessibleName(`Casella 3: ${tileName(s2)}, verda`);
});

test('es pot perdre a la vuitena fila amb jugades legals', async ({ page }) => {
  const day = addDays(RULES_V3_FROM, 4);
  const secret = dailyCode(day, 15);
  await setDay(page, day);
  await page.goto('./remicodi/');
  const eight = misses(8, secret);
  expect(eight).toHaveLength(8);
  for (let i = 0; i < 8; i++) await enter(page, eight[i], eight.slice(0, i), secret);
  const result = page.getByRole('dialog', { name: 'Resultat del RemiCodi' });
  await expect(result).toBeVisible();
  await expect(result.locator('dd').first()).toHaveText('X/8');
  await expect(page.locator('.cd-oponent')).toHaveClass(/revelat/);
});

test('es pot guanyar a la vuitena fila', async ({ page }) => {
  await page.goto('./remicodi/');
  const seven = misses(7);
  expect(seven).toHaveLength(7);
  for (let i = 0; i < 7; i++) await enter(page, seven[i], seven.slice(0, i));
  await enter(page, SECRET, seven);
  const result = page.getByRole('dialog', { name: 'Resultat del RemiCodi' });
  await expect(result).toBeVisible();
  await expect(result.locator('dd').first()).toHaveText('8/8');
});

test('amb el dit: tocar, treure i arrossegar respecten les regles', async ({ page }, info) => {
  test.skip(info.project.name !== 'mòbil', 'Només amb pantalla tàctil');
  await page.goto('./remicodi/');
  const [a, b, c] = OUT;
  await rackTile(page, s1).tap();
  await rackTile(page, a).tap();
  await rackTile(page, b).tap();
  await rackTile(page, c).tap();
  await validate(page).tap();
  await tries(page, 1);
  await rackTile(page, a).tap({ force: true });
  await expect(message(page)).toContainText('ja ha tingut marc vermell');
  await rackTile(page, s1).tap();
  await expect(slot(page, 1)).toHaveAccessibleName(`Casella 2: ${tileName(s1)}`);
  await slot(page, 1).tap();
  await expect(slot(page, 1)).toHaveAccessibleName('Casella 2: buida');
});

test('el missatge d’estat diu què demana la fila', async ({ page }) => {
  await page.goto('./remicodi/');
  const [a, b, c] = OUT;
  await enter(page, [s1, a, b, c], []);
  await page.getByRole('button', { name: 'Anota' }).click();
  await page.getByRole('button', { name: 'Anota' }).click();
  await expect(message(page)).toContainText('Fes servir la descoberta i tres fitxes noves.');
});

test('a les pantalles petites, a la tauleta i a l’ordinador tot hi cap sense desplaçament', async ({ page }, info) => {
  const sizes = info.project.name === 'mòbil' ? [{ width: 360, height: 640 }, { width: 393, height: 727 }] : [{ width: 768, height: 1024 }, { width: 1280, height: 800 }];
  for (const size of sizes) {
    await page.setViewportSize(size);
    await page.goto('./remicodi/');
    for (const locator of [page.locator('.cd-cap'), page.locator('.cd-oponent'), page.locator('.cd-fila').nth(7), page.locator('.cd-faristol'), validate(page)]) {
      const box = (await locator.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(size.height + 0.5);
      expect(box.x + box.width).toBeLessThanOrEqual(size.width + 0.5);
    }
    expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
    const tile = (await rackTile(page, 14).boundingBox())!;
    expect(tile.height).toBeGreaterThanOrEqual(size.width < 400 ? 32 : 36);
  }
});

test.describe('abans de l’activació', () => {
  const BEFORE = addDays(RULES_V3_FROM, -10);

  test('el mode de prova (?regles=15) juga les regles noves sense tocar el repte del dia', async ({ page }) => {
    await setDay(page, BEFORE);
    await page.goto('./remicodi/?regles=15');
    await expect(page.locator('.cd-mode')).toContainText('Prova de 15 fitxes');
    await expect(page.locator('.cd-mode')).toContainText('sense classificació');
    await expect(page.locator('.cd-faristol-fitxa')).toHaveCount(15);
    // El repte del dia continua sent el de 10 fitxes, sense començar.
    await page.getByRole('button', { name: 'Repte del dia' }).click();
    await expect(page.locator('.cd-faristol-fitxa')).toHaveCount(10);
    const store = await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicodi:v3')!));
    expect(store.daily).toEqual({});
    expect(store.play).toBeNull();
    expect(store.random.play.spec.rules).toBe(3);
    // Sense el paràmetre, el mode es manté durant la sessió; amb ?regles=10 es tanca.
    await page.goto('./remicodi/?regles=10');
    await expect(page.locator('.cd-mode')).toContainText('Repte del dia');
    await expect(page.locator('.cd-faristol-fitxa')).toHaveCount(10);
  });

  test('sense el mode de prova, el repte és de 10 fitxes i el desat v2 es conserva', async ({ page }) => {
    await setDay(page, BEFORE);
    const yesterday = addDays(BEFORE, -1);
    const secret = dailyCode(yesterday, 10);
    await page.addInitScript(
      ([day, code]) => {
        if (sessionStorage.getItem('e2e:v2')) return;
        sessionStorage.setItem('e2e:v2', '1');
        const result = { spec: { kind: 'diari', day, seed: 0 }, solved: true, tries: 1, seconds: 40, guesses: [code], secret: code, at: '' };
        localStorage.setItem('remigi:remicodi:v2', JSON.stringify({ sound: true, daily: { [day as string]: result }, previous: {}, play: null, random: { played: 0, won: 0, dist: [0, 0, 0, 0, 0, 0, 0, 0], play: null }, log: [result] }));
      },
      [yesterday, secret] as const,
    );
    await page.goto('./remicodi/');
    await expect(page.locator('.cd-faristol-fitxa')).toHaveCount(10);
    await page.getByRole('button', { name: 'Estadístiques i historial' }).click();
    const stats = page.getByRole('dialog', { name: 'Estadístiques i historial' });
    await expect(stats.locator('.cd-xifres').first()).toContainText('Jugades1');
    await expect(stats.locator('.cd-xifres').first()).toContainText('Ratxa1');
  });
});
