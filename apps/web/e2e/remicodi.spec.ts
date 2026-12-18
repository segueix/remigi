import { expect, test, type Page } from '@playwright/test';
import { allCodes, dailyCode, feedback, knownGreens, tileHints } from '../src/remicodi/codi';

/*
 * El RemiCodi: endevinar el faristol de l'oponent. El faristol del dia surt
 * del motor (el mateix codi que fa servir el joc), així les proves saben què
 * cal endevinar sense mirar res de la pàgina.
 */
const TODAY = '2026-12-15';
const SECRET = dailyCode(TODAY, 10);
/** Intents que no encerten (diferents entre ells). */
const MISSES = allCodes(10).filter((c) => c.join() !== SECRET.join());

const rackTile = (page: Page, id: number) => page.locator('.cd-faristol-fitxa').nth(id);
const slot = (page: Page, i: number) => page.locator(`[data-casella="${i}"]`);
const validate = (page: Page) => page.getByRole('button', { name: 'Valida', exact: true });
const rows = (page: Page) => page.locator('.cd-fila');

async function play(page: Page, code: readonly number[]) {
  for (const id of code) await rackTile(page, id).click();
  await validate(page).click();
}

async function dragBetween(page: Page, from: import('@playwright/test').Locator, to: import('@playwright/test').Locator) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2 + 10, { steps: 3 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00Z`));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('e2e:net')) {
      localStorage.clear();
      sessionStorage.setItem('e2e:net', '1');
    }
    (window as unknown as { shared: unknown }).shared = null;
    navigator.share = async (data) => {
      (window as unknown as { shared: unknown }).shared = data;
    };
  });
});

test('el bàner de l’inici obre el RemiCodi, amb un gest inicial i «Com es juga» a demanda', async ({ page }) => {
  await page.goto('./');
  const link = page.getByRole('button', { name: 'RemiCodi', exact: true });
  await expect(link).toBeVisible();
  await expect(page.locator('.reptes-dia .repte-card')).toHaveCount(4);
  const box = (await link.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  await link.click();
  const help = page.getByRole('dialog', { name: 'Com es juga' });
  await expect(page.locator('[data-gest="remicodi"] .gest-ma')).toBeVisible();
  await expect(help).toHaveCount(0);
  await page.getByRole('button', { name: 'Com es juga' }).click();
  await expect(page.locator('.gest-guia')).toHaveCount(0);
  await expect(help).toBeVisible();
  await expect(help).toContainText('L’oponent amaga 4 fitxes');
  await expect(help).toContainText('de les 10 del teu faristol');
  // Un marc a cada fitxa: verd al seu lloc, blau en un altre lloc i vermell si no hi és.
  await help.getByRole('button', { name: 'Pas 3 de l’exemple' }).click();
  await expect(help).toContainText('Marc blau: l’oponent la té, però en un altre lloc.');
  await help.getByRole('button', { name: 'Pas 5 de l’exemple' }).click();
  await expect(help.locator('.cd-exemple .cd-marc')).toHaveCount(4);
  await expect(help.getByLabel('1 vermell: al seu lloc', { exact: true })).toBeVisible();
  // El lila també hi és.
  await expect(help.getByLabel('1 lila: en un altre lloc', { exact: true })).toBeVisible();
  await expect(help.getByLabel('2 groc: no hi és', { exact: true })).toBeVisible();
  await expect(help).toContainText('copiar-lo');
  // El consell per quan ja en tens tres al lloc.
  await help.getByRole('button', { name: 'Pas 6 de l’exemple' }).click();
  await expect(help).toContainText('juga quatre fitxes noves alhora');
  await help.getByRole('button', { name: 'Som-hi!' }).click();
  await expect(help).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'RemiCodi' })).toBeVisible();
  await expect(page.getByText('Endevina el faristol de l’oponent')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Faristol de l’oponent, amagat' })).toBeVisible();
  // El text continua sent opcional.
  await page.goto('./remicodi/');
  await expect(rows(page)).toHaveCount(8);
  await expect(page.getByRole('dialog', { name: 'Com es juga' })).toHaveCount(0);
});

test('col·locar, triar casella, arrossegar, intercanviar, retirar, desfer i buidar', async ({ page }) => {
  await page.goto('./remicodi/');
  await expect(validate(page)).toBeDisabled();
  // Tocar: a la primera casella lliure; la fitxa usada queda atenuada.
  await rackTile(page, 0).click();
  await rackTile(page, 1).click();
  await expect(slot(page, 0)).toHaveAccessibleName('Casella 1: 1 vermell');
  await expect(slot(page, 1)).toHaveAccessibleName('Casella 2: 1 blau');
  await expect(rackTile(page, 0)).toHaveClass(/usada/);
  // Triar abans una casella concreta.
  await slot(page, 3).click();
  await rackTile(page, 6).click();
  await expect(slot(page, 3)).toHaveAccessibleName('Casella 4: 2 blau');
  // Tocar una fitxa col·locada la retira.
  await slot(page, 1).click();
  await expect(slot(page, 1)).toHaveAccessibleName('Casella 2: buida');
  await expect(rackTile(page, 1)).not.toHaveClass(/usada/);
  // Arrossegar del faristol a una casella i intercanviar-ne dues de la fila.
  await dragBetween(page, rackTile(page, 5), slot(page, 2));
  await expect(slot(page, 2)).toHaveAccessibleName('Casella 3: 2 vermell');
  await dragBetween(page, slot(page, 0), slot(page, 3));
  await expect(slot(page, 0)).toHaveAccessibleName('Casella 1: 2 blau');
  await expect(slot(page, 3)).toHaveAccessibleName('Casella 4: 1 vermell');
  // Amb el teclat: les fletxes la mouen de lloc.
  await slot(page, 2).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(slot(page, 1)).toHaveAccessibleName('Casella 2: 2 vermell');
  // Retornar-la al faristol arrossegant-la.
  await dragBetween(page, slot(page, 1), page.getByRole('group', { name: 'El teu faristol' }));
  await expect(slot(page, 1)).toHaveAccessibleName('Casella 2: buida');
  // Desfer l'última acció i buidar la fila.
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(slot(page, 1)).toHaveAccessibleName('Casella 2: 2 vermell');
  await rackTile(page, 7).click();
  // Fila completa: mai es valida sola.
  await expect(page.locator('.cd-fila.feta')).toHaveCount(0);
  await expect(validate(page)).toBeEnabled();
  await page.getByRole('button', { name: 'Buida' }).click();
  for (let i = 0; i < 4; i++) await expect(slot(page, i)).toHaveAccessibleName(`Casella ${i + 1}: buida`);
  await expect(validate(page)).toBeDisabled();
});

test('un marc a cada fitxa, copiar un intent anterior i la combinació repetida sense gastar cap intent', async ({ page }) => {
  await page.goto('./remicodi/');
  // Un intent amb alguna fitxa al lloc i alguna en un altre lloc.
  const guess = MISSES.find((c) => feedback(SECRET, c).green === 1 && feedback(SECRET, c).blue === 1)!;
  const hints = tileHints(SECRET, guess);
  await play(page, guess);
  const first = rows(page).nth(0);
  await expect(first).toHaveClass(/feta/);
  // Cada fitxa porta el seu marc, en ordre.
  const marks = first.locator('.cd-marc');
  await expect(marks).toHaveCount(4);
  const cls = { green: /marc-verd/, blue: /marc-blau/, red: /marc-vermell/ } as const;
  for (let i = 0; i < 4; i++) await expect(marks.nth(i)).toHaveClass(cls[hints[i]]);
  await expect(first.getByRole('button', { name: /Toca per copiar-lo/ })).toHaveAccessibleName(/^Intent 1: (?=.*al seu lloc)(?=.*en un altre lloc)(?=.*no hi és)/);
  await expect(page.getByLabel('Intents: 1 de 8')).toBeVisible();
  // Un toc a l'intent validat el copia a la fila activa, en el mateix ordre.
  await first.getByRole('button', { name: /Toca per copiar-lo a la fila/ }).click();
  for (let i = 0; i < 4; i++) await expect(slot(page, i)).toHaveAccessibleName(new RegExp(`Casella ${i + 1}: [12] `));
  await expect(page.locator('.cd-missatge')).toContainText('Has copiat l’intent 1');
  // L'intent validat no canvia, i la còpia es pot desfer.
  await expect(page.locator('.cd-fila.feta')).toHaveCount(1);
  await page.getByRole('button', { name: 'Desfés' }).click();
  for (let i = 0; i < 4; i++) await expect(slot(page, i)).toHaveAccessibleName(`Casella ${i + 1}: buida`);
  // La mateixa combinació (copiada i validada tal qual): avís i cap intent gastat.
  await first.getByRole('button', { name: /Toca per copiar-lo a la fila/ }).click();
  await validate(page).click();
  await expect(page.locator('.cd-missatge')).toContainText('Ja has provat aquesta combinació');
  await expect(page.getByLabel('Intents: 1 de 8')).toBeVisible();
  await expect(page.locator('.cd-fila.feta')).toHaveCount(1);
  // Canviar-ne una fitxa i validar: segon intent.
  await slot(page, 0).click();
  const other = Array.from({ length: 10 }, (_, id) => id).find((id) => !guess.includes(id))!;
  await rackTile(page, other).click();
  await validate(page).click();
  await expect(page.getByLabel('Intents: 2 de 8')).toBeVisible();
});

test('el botó ✓ posa a la fila les fitxes que ja són al seu lloc, de tots els intents', async ({ page }) => {
  await page.goto('./remicodi/');
  const greenAt = (c: readonly number[]) => c.flatMap((id, i) => (id === SECRET[i] ? [i] : []));
  const none = MISSES.find((c) => greenAt(c).length === 0)!;
  const a = MISSES.find((c) => greenAt(c).length === 1)!;
  const b = MISSES.find((c) => greenAt(c).length === 1 && greenAt(c)[0] !== greenAt(a)[0])!;
  const greens = page.getByRole('button', { name: /^Verdes/ });
  // Sense cap marc verd, no hi és.
  await play(page, none);
  await expect(greens).toHaveCount(0);
  await play(page, a);
  await play(page, b);
  await expect(greens).toBeVisible();
  // Una fitxa a la fila: el ✓ la substitueix per les verdes.
  await rackTile(page, none[0]).click();
  await greens.click();
  const expected = knownGreens(SECRET, [none, a, b]);
  expect(expected.filter((v) => v !== null)).toHaveLength(2);
  for (let i = 0; i < 4; i++) {
    await expect(slot(page, i)).toHaveAccessibleName(expected[i] === null ? `Casella ${i + 1}: buida` : /^Casella \d: [12] /);
  }
  await expect(page.locator('.cd-missatge')).toContainText('Hi has posat les 2 fitxes que ja són al seu lloc');
  // Ja hi són: el botó queda apagat fins que la fila canviï.
  await expect(greens).toBeDisabled();
  // Es pot desfer.
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(slot(page, 0)).toHaveAccessibleName(/^Casella 1: [12] /);
  await expect(greens).toBeEnabled();
  await expect(page.getByLabel('Intents: 3 de 8')).toBeVisible();
});

test('victòria: el faristol es gira, el resultat surt centrat i es comparteix sense revelar-lo', async ({ page }) => {
  await page.goto('./remicodi/');
  await play(page, MISSES[1]);
  await play(page, MISSES[2]);
  await play(page, SECRET);
  const result = page.getByRole('dialog', { name: 'Resultat del RemiCodi' });
  await expect(result).toBeVisible();
  await expect(result).toHaveClass(/fr-remicodi/);
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:remicodi:')))).toBe(true);
  await expect(result).toContainText('Has endevinat el faristol!');
  await expect(page.locator('.cd-oponent')).toHaveClass(/revelat/);
  await expect(result.locator('dd').first()).toHaveText('3/8');
  await expect(result.getByRole('img', { name: /El faristol de l’oponent:/ })).toBeVisible();
  await expect(result.getByRole('list', { name: 'Victòries per nombre d’intents' })).toBeVisible();
  await expect(result.locator('.cd-final-dades')).toContainText('Ratxa');
  await expect(result.locator('.cd-final-dades')).toContainText('Millor ratxa');
  await expect(result.locator('.cd-final-dades')).toContainText('100 %');
  // Sempre centrada a la pantalla.
  const box = (await result.boundingBox())!;
  const viewport = page.viewportSize()!;
  if (box.height < viewport.height) expect(Math.abs(box.y + box.height / 2 - viewport.height / 2)).toBeLessThan(4);
  await expect(result.getByRole('button', { name: 'Classificació' })).toBeVisible();
  await expect(result.getByRole('button', { name: 'Partida a l’atzar' })).toBeVisible();
  await expect(result.getByRole('button', { name: 'Inici' })).toBeVisible();

  await result.getByRole('button', { name: 'Comparteix' }).click();
  const shared = (await page.evaluate(() => (window as unknown as { shared: { text: string } }).shared)) as { text: string };
  expect(shared.text).toContain('🔐 RemiCodi · 15/12/2026');
  expect(shared.text).toMatch(/🎯 3\/8 · \d+ s/);
  expect(shared.text).toContain('🟩🟩🟩🟩');
  expect(shared.text).toContain('🔥 1 dia');
  expect(shared.text).toContain('Em superes? https://eltauler.cat/remigi/remicodi/');
  expect(shared.text).not.toMatch(/vermell|blau|groc|negre|lila/);
  expect(shared.text.split('\n').filter((l) => /^[🟩🟦🟥]{4}$/u.test(l))).toHaveLength(3);

  // No es pot tornar a jugar: el resultat continua fins al canvi de dia.
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Resultat del RemiCodi' })).toBeVisible();
  await expect(validate(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Següent repte RemiGlífic' }).click();
  await expect(page.locator('.rg-cap')).toBeVisible();
});

test('derrota: revelació suau al cap de 8 intents, i el resultat no surt a la ratxa', async ({ page }) => {
  await page.goto('./remicodi/');
  for (let i = 0; i < 8; i++) await play(page, MISSES[10 + i]);
  const result = page.getByRole('dialog', { name: 'Resultat del RemiCodi' });
  await expect(result).toBeVisible();
  await expect(result).toContainText('El faristol era aquest');
  await expect(result.locator('dd').first()).toHaveText('X/8');
  await expect(result).toHaveClass(/fr-neutre/);
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:remicodi:')))).toBe(false);
  await expect(page.locator('.cd-oponent')).toHaveClass(/revelat/);
  await expect(page.locator('.cd-oponent')).not.toHaveClass(/obert/);
  await result.getByRole('button', { name: 'Mira el tauler' }).click();
  await expect(page.locator('.cd-fila.feta')).toHaveCount(8);
  await expect(page.locator('.cd-missatge')).toContainText('No l’has endevinat');
});

test('una partida interrompuda es recupera exactament, amb les anotacions', async ({ page }) => {
  await page.goto('./remicodi/');
  await play(page, MISSES[3]);
  await rackTile(page, 4).click();
  await slot(page, 2).click();
  await rackTile(page, 8).click();
  // Anotacions: botó dret, pulsació llarga i el mode «Anota».
  await rackTile(page, 1).click({ button: 'right' });
  await expect(rackTile(page, 1)).toHaveClass(/descartada/);
  const box = (await rackTile(page, 2).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  await expect(rackTile(page, 2)).toHaveClass(/descartada/);
  await page.getByRole('button', { name: 'Anota' }).click();
  await rackTile(page, 2).click();
  await expect(rackTile(page, 2)).toHaveClass(/probable/);
  await expect(rackTile(page, 2)).toHaveAccessibleName(/probable/);
  // Les marques no bloquegen res: amb «Anota» apagat, la fitxa descartada es pot posar.
  await page.getByRole('button', { name: 'Anota' }).click();
  await page.reload();
  await expect(page.locator('.cd-fila.feta')).toHaveCount(1);
  await expect(slot(page, 0)).toHaveAccessibleName('Casella 1: 1 lila');
  await expect(slot(page, 2)).toHaveAccessibleName('Casella 3: 2 negre');
  await expect(rackTile(page, 1)).toHaveClass(/descartada/);
  await expect(rackTile(page, 2)).toHaveClass(/probable/);
  await rackTile(page, 1).click();
  await expect(slot(page, 1)).toHaveAccessibleName('Casella 2: 1 blau');
  // El «Desfés» també es conserva.
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(slot(page, 1)).toHaveAccessibleName('Casella 2: buida');
});

test('canvi de dia: el faristol nou substitueix el d’ahir', async ({ page }) => {
  await page.goto('./remicodi/');
  await play(page, SECRET);
  await expect(page.getByRole('dialog', { name: 'Resultat del RemiCodi' })).toBeVisible();
  // Mitjanit a Barcelona (23:00 UTC a l'hivern).
  await page.clock.setFixedTime(new Date(`${TODAY}T23:00:01Z`));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByRole('dialog', { name: 'Resultat del RemiCodi' })).toHaveCount(0);
  await expect(page.locator('.cd-mode')).toContainText('16/12/2026');
  await expect(page.locator('.cd-fila.feta')).toHaveCount(0);
  // La ratxa d'ahir continua viva avui.
  await page.getByRole('button', { name: 'Estadístiques i historial' }).click();
  const stats = page.getByRole('dialog', { name: 'Estadístiques i historial' });
  await expect(stats.locator('.cd-xifres').first()).toContainText('Ratxa1');
});

test('partides a l’atzar després del repte, amb estadístiques a part i sense classificació', async ({ page }) => {
  await page.goto('./remicodi/');
  // Abans d'acabar el repte, no hi ha dau.
  await expect(page.locator('.cd-barra').getByRole('button', { name: 'Partida a l’atzar' })).toHaveCount(0);
  await play(page, SECRET);
  const result = page.getByRole('dialog', { name: 'Resultat del RemiCodi' });
  await result.getByRole('button', { name: 'Partida a l’atzar' }).click();
  await expect(page.locator('.cd-mode')).toContainText('Partida a l’atzar');
  await expect(page.locator('.cd-mode')).toContainText('Sense classificació');
  await expect(page.locator('.cd-fila.feta')).toHaveCount(0);
  // Perdre-la no toca la ratxa del repte.
  for (let i = 0; i < 8; i++) {
    const code = MISSES[100 + i * 37];
    await play(page, code);
    if (await page.getByRole('dialog', { name: 'Resultat del RemiCodi' }).isVisible()) break;
  }
  const random = page.getByRole('dialog', { name: 'Resultat del RemiCodi' });
  await expect(random).toContainText('Partida a l’atzar');
  await expect(random.getByRole('button', { name: 'Classificació' })).toHaveCount(0);
  await expect(random.locator('.cd-final-dades')).toContainText('Partides');
  await random.getByRole('button', { name: 'Mira el tauler' }).click();
  await page.getByRole('button', { name: 'Estadístiques i historial' }).click();
  const stats = page.getByRole('dialog', { name: 'Estadístiques i historial' });
  await expect(stats.locator('.cd-xifres').first()).toContainText('Jugades1');
  await expect(stats.locator('.cd-xifres').first()).toContainText('Ratxa1');
  await expect(stats.locator('.cd-xifres').nth(1)).toContainText('Jugades1');
  await stats.getByRole('button', { name: 'Tanca' }).click();
  // Tornar al repte del dia: el resultat hi és.
  await page.getByRole('button', { name: 'Repte del dia' }).click();
  await expect(page.getByRole('dialog', { name: 'Resultat del RemiCodi' })).toContainText('Repte del dia');
});

test('l’historial s’exporta en JSON', async ({ page }) => {
  await page.goto('./remicodi/');
  await play(page, SECRET);
  await page.getByRole('dialog', { name: 'Resultat del RemiCodi' }).getByRole('button', { name: 'Mira el tauler' }).click();
  await page.getByRole('button', { name: 'Estadístiques i historial' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporta l’historial (JSON)' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(`remicodi-historial-${TODAY}.json`);
  const data = JSON.parse(await (await file.createReadStream()).toArray().then((c) => Buffer.concat(c).toString()));
  expect(data.joc).toBe('RemiCodi');
  expect(data.games).toHaveLength(1);
  expect(data.daily.won).toBe(1);
});

test('la classificació del RemiCodi és a la pantalla de les classificacions', async ({ page }) => {
  await page.goto('./remicodi/');
  await play(page, SECRET);
  await page.getByRole('dialog', { name: 'Resultat del RemiCodi' }).getByRole('button', { name: 'Classificació' }).click();
  const tab = page.getByRole('tab', { name: 'RemiCodi' });
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.rk-tauler.rk-remicodi')).toContainText('menys intents');
  await expect(page.getByRole('tab', { name: 'Ahir' })).toBeVisible();
  // Les altres classificacions continuen on eren.
  await page.getByRole('tab', { name: 'RemiDoku' }).click();
  await expect(page.locator('.rk-tauler.rk-remidoku')).toBeVisible();
});

test('a les pantalles petites tot hi cap sense desplaçament', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('./remicodi/');
  await play(page, MISSES[5]);
  const inside = async (locator: import('@playwright/test').Locator) => {
    const box = (await locator.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(640 + 0.5);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360 + 0.5);
  };
  for (const locator of [
    page.locator('.cd-cap'),
    page.locator('.cd-oponent'),
    rows(page).nth(7),
    page.locator('.cd-faristol'),
    validate(page),
    page.getByRole('button', { name: 'Desfés' }),
  ]) await inside(locator);
  const scroll = await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight);
  expect(scroll).toBeLessThanOrEqual(0);
  // Les fitxes del faristol es poden tocar bé amb el dit.
  const tile = (await rackTile(page, 0).boundingBox())!;
  expect(tile.height).toBeGreaterThanOrEqual(36);
});

test('la ruta directa té el seu títol, la descripció i l’Open Graph', async ({ page }) => {
  await page.goto('./remicodi/');
  await expect(page).toHaveTitle(/RemiCodi/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /faristol de l’oponent/);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', 'https://eltauler.cat/remigi/remicodi/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://eltauler.cat/remigi/remicodi/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ca');
});

test('l’interruptor «Color» canvia l’aspecte de les fitxes a l’instant i ho recorda', async ({ page }) => {
  await page.goto('./remicodi/');
  const toggle = page.getByRole('switch', { name: /color/i });
  await expect(toggle).toBeVisible();
  // Com a la resta de l'app: per defecte, fitxes de color amb el número blanc.
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.cd')).toHaveClass(/cd-color/);
  const tile = rackTile(page, 0).locator('.cd-fitxa');
  const colored = await tile.evaluate((el) => getComputedStyle(el).color);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('.cd')).not.toHaveClass(/cd-color/);
  // Crema amb el número del color: el número canvia de color.
  await expect.poll(() => tile.evaluate((el) => getComputedStyle(el).color)).not.toBe(colored);
  expect(await page.evaluate(() => localStorage.getItem('remigi:fitxes'))).toBe('classic');
  await page.reload();
  await expect(page.getByRole('switch', { name: /color/i })).toHaveAttribute('aria-checked', 'false');
});

test('a l’ordinador el faristol va a l’esquerra i el tauler és més gran', async ({ page }, info) => {
  test.skip(info.project.name !== 'escriptori', 'Només a l’escriptori');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('./remicodi/');
  const rack = (await page.locator('.cd-faristol').boundingBox())!;
  const board = (await page.locator('.cd-tauler').boundingBox())!;
  expect(rack.x + rack.width).toBeLessThan(board.x);
  const cell = (await slot(page, 0).boundingBox())!;
  expect(cell.height).toBeGreaterThan(56);
  // Sense desplaçament.
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
});

test('un sol joc: 10 fitxes amb el lila en dues files de cinc, sense triar mida, i el revers crema amb «RemiCodi»', async ({ page }) => {
  await page.goto('./remicodi/');
  // El revers de les fitxes amagades porta el nom del joc.
  await expect(page.locator('.cd-oponent .cd-dors').first()).toHaveText('RemiCodi');
  await expect(page.getByRole('radiogroup', { name: 'Fitxes del joc' })).toHaveCount(0);
  await expect(page.locator('.cd-faristol-fitxa')).toHaveCount(10);
  for (const name of ['1 lila', '2 lila', '1 vermell', '2 negre']) await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  // Dues files de cinc: els 1 a dalt i els 2 a baix.
  const tops = await page.locator('.cd-faristol-fitxa').evaluateAll((list) => list.map((el) => Math.round(el.getBoundingClientRect().top)));
  expect(new Set(tops.slice(0, 5)).size).toBe(1);
  expect(new Set(tops.slice(5)).size).toBe(1);
  expect(tops[5]).toBeGreaterThan(tops[0]);
  await expect(page.locator('.cd-mode')).not.toContainText('fitxes');
  // El lila es veu lila amb les fitxes de color.
  const lila = await page.locator('.cd-faristol-fitxa').nth(4).locator('.cd-fitxa').evaluate((el) => getComputedStyle(el).getPropertyValue('--pintura').trim());
  expect(lila).toBe('#8b5cf6');
});

test('les regles d’abans: la ratxa continua i el desat vell no es toca', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('e2e:v1')) return;
    sessionStorage.setItem('e2e:v1', '1');
    const result = { spec: { kind: 'diari', day: '2026-12-14', seed: 0, tiles: 12 }, solved: true, tries: 3, seconds: 70, guesses: [], secret: [], at: '' };
    localStorage.setItem('remigi:remicodi:v1', JSON.stringify({ sound: false, tiles: 12, daily: { '2026-12-14': result } }));
  });
  await page.goto('./remicodi/');
  await play(page, SECRET);
  const result = page.getByRole('dialog', { name: 'Resultat del RemiCodi' });
  await expect(result.locator('.cd-final-ratxa')).toContainText('2 dies seguits');
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('remigi:remicodi:v1')))!).tiles).toBe(12);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicodi:v3')!).sound)).toBe(false);
});
