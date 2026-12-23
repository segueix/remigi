import { expect, test } from '@playwright/test';

// Amb «reduir el moviment», les animacions (i les cadenes llargues) van més de pressa.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

/** Tots els elements, per saltar-ne les presentacions (que es proven a part). */
const TOTS = [
  'bloc', 'caixa', 'caixa2', 'gel', 'cadena', 'molsa', 'teranyina', 'compte', 'tapada', 'camaleo', 'comodi', 'bomba', 'fletxa', 'llamp',
  'numero', 'pinzell', 'remoli', 'doble', 'trucat', 'ou', 'daurada', 'bruta', 'mirall', 'portal', 'cinta', 'font', 'clepsidra', 'gerro',
  'clau', 'cofre', 'bombeta', 'estrella', 'llufa', 'tortell', 'neu', 'glac', 'ninot', 'pala', 'bassal', 'boira', 'sorra', 'fulles', 'confeti', 'cor',
];

/** Les proves que posen la seva data (les de Nadal i les dels dies). */
const AMB_DATA = (title: string) => title.startsWith('presentació') || title.startsWith('Nadal') || title.startsWith('festes') || title.startsWith('nivells per dia');

test.beforeEach(async ({ page }, info) => {
  // Fora de Nadal (hi ha daus i no sona la nadala), tret de les proves que porten la seva data.
  if (!AMB_DATA(info.title)) await page.clock.install({ time: new Date('2026-06-15T12:00:00') });
  // Totes en mode complet (el de qualsevol mòbil potent), tret de la del mode lleuger.
  const tier = info.title.startsWith('mode lleuger') ? 'lleuger' : 'complet';
  await page.addInitScript((t) => localStorage.setItem('remigi:remicrack:rendiment', t), tier);
  if (info.title.startsWith('presentació')) return;
  await page.addInitScript((ids) => {
    if (!localStorage.getItem('remigi:remicrack:vistos')) localStorage.setItem('remigi:remicrack:vistos', JSON.stringify(ids));
  }, TOTS);
});

/** RemiCrack s'obre pel camí dels nivells; d'allà, el nivell que toca. */
async function obre(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await page.getByRole('button', { name: /^Juga el nivell \d+$/ }).click();
}

/**
 * RemiCrack: s'obre des de l'enllaç petit de l'inici, té una graella de 8×8
 * amb daus, moure un dau gasta un moviment i, si l'app es tanca, la partida
 * es reprèn on era.
 */
/**
 * El tauler no diu on hi ha jugades: cap llum a les fitxes que combinen, cap marc ni «×2» en triar una fitxa, res
 * en apuntar a una veïna i cap pista automàtica, encara que passi molta estona. L'historial es descarrega des de
 * Configuració (sense l'opció de la pista automàtica, que ja no hi és).
 */
test('RemiCrack: el tauler no dona pistes d’on moure, i l’historial de partides es descarrega', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('./');
  await obre(page);
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  const cells = page.locator('.remicrack-cel');
  await expect(cells).toHaveCount(64);
  // El faristol hi és des del nivell 1.
  await expect(page.locator('.rc-faristol')).toBeVisible();
  await page.clock.runFor(20_000);
  await expect(page.locator('.remicrack-cel.viable, .remicrack-cel.pista-auto, .remicrack-cel[data-pista-dir]')).toHaveCount(0);

  // Triar una fitxa i passar el ratolí per les veïnes: no es marca res.
  const fitxa = page.locator('.remicrack-cel[data-fila="3"][data-col="3"]');
  await fitxa.click({ force: true });
  await expect(fitxa).toHaveClass(/triada/);
  for (const [fila, col] of [[2, 3], [4, 3], [3, 2], [3, 4]]) {
    const box = (await page.locator(`.remicrack-cel[data-fila="${fila}"][data-col="${col}"]`).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 2 });
    await expect(page.locator('.remicrack-cel.combina, .remicrack-cel[data-doble], .remicrack-cel.previst, .remicrack-cel[data-previst]')).toHaveCount(0);
  }
  await fitxa.click({ force: true });
  await page.mouse.move(0, 0);
  // Triar i deixar anar no gasta res.
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', '20');
  await expect(page.getByRole('button', { name: /^Pista \(en queden 2\)/ })).toBeVisible();

  // A «Com es juga» › Configuració ja no hi ha la pista automàtica. L'historial es descarrega sense enviar-lo enlloc.
  await page.getByRole('button', { name: 'Com es juga' }).click();
  await expect(page.getByRole('checkbox', { name: /Pista automàtica/ })).toHaveCount(0);
  await page.getByText('Diagnòstic').click();
  const baixada = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descarrega historial de partides' }).click();
  const fitxer = await baixada;
  expect(fitxer.suggestedFilename()).toMatch(/^remicrack-historial-\d{8}\.json$/);
  const historial = JSON.parse(await (await fitxer.createReadStream()).toArray().then((c) => Buffer.concat(c).toString('utf8')));
  expect(historial.joc).toBe('RemiCrack');
  const partida = historial.partides.at(-1);
  expect(partida.estat).toBe('en-curs');
  expect(partida.assistencia).toBe(false);
  expect(partida.estrelles.factors).toEqual([1, 1.25, 1.6]);
  expect(partida.accions.filter((a: { tipus: string }) => a.tipus === 'pista-auto')).toEqual([]);
  await page.getByRole('button', { name: 'Entesos' }).click();
});

test('RemiCrack: graella 8×8 amb daus, jugar una pista, el dau roda i la partida es reprèn', async ({ page }) => {
  // Espera les cascades i, si la pista acaba el nivell, en comença un altre: a la CI no hi cap en 30 s.
  test.slow();
  await page.goto('./');
  await obre(page);
  // L'entrada del nivell: el número, el nom de la forma, la silueta, l'objectiu i els moviments.
  const entrada = page.locator('.rc-capa-entrada');
  await expect(entrada.getByRole('heading', { name: 'Nivell 1 · El quadrat' })).toBeVisible();
  await expect(entrada.locator('.rcn-forma')).toBeVisible();
  await expect(entrada).toContainText(/Objectiu[\s\S]*[\d.]+ punts/);
  await expect(entrada).toContainText(/Moviments[\s\S]*20/);
  // Totes les formes van de l’1 al 3.
  await expect(entrada).toContainText('Fitxes de l’1 al 3');
  await page.getByRole('button', { name: 'Juga', exact: true }).click();

  const cells = page.locator('.remicrack-cel');
  await expect(cells).toHaveCount(64);
  // Les fitxes del tauler mostren el número i el color, sense el símbol geomètric.
  await expect(cells.locator('.rc-fitxa .rc-num').first()).toBeVisible();
  await expect(cells.locator('.rc-fitxa .tile-forma')).toHaveCount(0);

  // Les pistes demanades són limitades (la pista automàtica no surt fins als 10 s i és una altra marca).
  await page.waitForTimeout(5500);
  await expect(page.locator('.remicrack-cel.pista')).toHaveCount(0);
  await page.getByRole('button', { name: /^Pista \(en queden 2\)/ }).click();
  await expect(page.locator('.remicrack-cel.pista')).toHaveCount(2);
  await expect(page.getByRole('button', { name: /^Pista \(en queda 1\)/ })).toBeDisabled();
  // Els llindars de les estrelles són a la vista: objectiu, ×1,25 i ×1,6 (`STAR_FACTORS`).
  await expect(page.locator('.rc-llindars')).toContainText(/★★★ [\d.]+/);
  await expect(page.getByRole('button', { name: 'Efectes sonors' })).toHaveAttribute('aria-pressed', 'true');

  // Es juga la pista lliscant el dit d'una fitxa a l'altra: es mou abans d'aixecar-lo, i abans
  // d'esclatar, les peces del motiu parpellegen.
  const pista = page.locator('.remicrack-cel.pista');
  const de = (await pista.nth(0).boundingBox())!;
  const a = (await pista.nth(1).boundingBox())!;
  // El parpelleig dura poc: es vigila si apareix.
  await page.evaluate(() => {
    const w = window as unknown as { motiu?: boolean; overlap?: boolean };
    w.motiu = false;
    new MutationObserver(() => {
      if (document.querySelector('.remicrack-cel.motiu')) w.motiu = true;
      if (document.querySelector('.remicrack-cel.nova:is(.motiu, .esclata, .impacte)')) w.overlap = true;
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  await page.mouse.move(de.x + de.width / 2, de.y + de.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2, { steps: 6 });
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', '19');
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => (window as unknown as { motiu?: boolean }).motiu)).toBe(true);
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', '19');
  // Amb les cadenes, una sola jugada pot arribar a les 3 estrelles i acabar el nivell: llavors se'n comença un altre.
  const superat = page.getByRole('dialog', { name: 'Nivell superat' });
  await expect(page.getByRole('button', { name: /^Pista \(en queda 1\)/ }).or(superat)).toBeVisible({ timeout: 30000 });
  await expect(async () => {
    if (await superat.isVisible()) return;
    await expect(page.getByRole('button', { name: /^Pista \(en queda 1\)/ })).toBeEnabled();
  }).toPass({ timeout: 60000 });
  expect(await page.evaluate(() => (window as unknown as { overlap?: boolean }).overlap)).not.toBe(true);
  const nivellSuperat = await superat.isVisible();
  if (nivellSuperat) {
    await superat.getByRole('button', { name: /^Camí: nivell 2/ }).click();
    await page.getByRole('button', { name: 'Juga el nivell 2' }).click();
    await page.getByRole('button', { name: 'Juga', exact: true }).click();
  }
  const abans = Number(await page.locator('[data-moviments]').getAttribute('data-moviments'));

  // Les jugades dobles poden fer esclatar tots els daus: si no en queda cap, se'n posa un a la partida
  // desada, on no faci cap combinació, i es reprèn.
  if (!(await page.locator('.remicrack-cel[aria-label^="Dau"]').count())) {
    await page.evaluate(() => {
      type P = { kind: string; color?: string; value?: number; face?: number; special?: string } | null;
      const g = JSON.parse(localStorage.getItem('remigi:remicrack:partida')!) as { grid: P[][] };
      const at = (r: number, c: number) => g.grid[r]?.[c] ?? null;
      const forms = (cells: P[]) => {
        if (cells.some((p) => !p || (p.kind !== 'tile' && p.kind !== 'die'))) return false;
        if (cells.some((p) => p!.special)) return true;
        const n = cells.map((p) => (p!.kind === 'die' ? p!.face! : p!.value!));
        const colors = cells.filter((p) => p!.kind === 'tile').map((p) => p!.color);
        const trio = n.every((v) => v === n[0]) && new Set(colors).size === colors.length;
        const escala = new Set(colors).size <= 1 && [1, -1].some((d) => n.every((v, i) => v === n[0]! + d * i));
        return trio || escala;
      };
      for (let r = 0; r < 8; r++)
        for (let c = 0; c < 7; c++)
          for (let face = 1; face <= 5; face++) {
            if (at(r, c)?.kind !== 'tile' || at(r, c)?.special) continue;
            const old = g.grid[r]![c]!;
            g.grid[r]![c] = { kind: 'die', face, id: 'e2e-dau' } as P;
            let bad = false;
            for (let k = -2; k <= 0; k++) {
              const row = [0, 1, 2].map((i) => at(r, c + k + i));
              const col = [0, 1, 2].map((i) => at(r + k + i, c));
              if ((c + k >= 0 && c + k + 2 < 8 && forms(row)) || (r + k >= 0 && r + k + 2 < 8 && forms(col))) bad = true;
            }
            if (!bad) {
              localStorage.setItem('remigi:remicrack:partida', JSON.stringify(g));
              return;
            }
            g.grid[r]![c] = old;
          }
    });
    await page.reload();
    await obre(page);
    await page.getByRole('button', { name: 'Continua' }).click();
  }

  const dau = page.locator('.remicrack-cel[aria-label^="Dau"]').first();
  await expect(dau).toBeVisible();
  const row = Number(await dau.getAttribute('data-fila'));
  const col = Number(await dau.getAttribute('data-col'));
  const vei = page.locator(`.remicrack-cel[data-fila="${row}"][data-col="${col < 7 ? col + 1 : col - 1}"]`);
  // Es vigila si en algun moment apareix el cub (amb «reduir el moviment» dura molt poc).
  await page.evaluate(() => {
    const w = window as unknown as { rodat?: boolean };
    w.rodat = false;
    new MutationObserver(() => {
      if (document.querySelector('.rc-cub, .remicrack-cel.xoca')) w.rodat = true;
    }).observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  await dau.click();
  await vei.click();
  // El dau roda (un cub en 3D) fins a la casella veïna (o, si la veïna també és un dau, xoquen).
  await expect.poll(() => page.evaluate(() => (window as unknown as { rodat?: boolean }).rodat)).toBe(true);
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', String(abans - 1));
  // Les cinc ajudes i la pista es mantenen accessibles a la safata, sense desplegable de dades.
  await expect(page.getByRole('group', { name: 'Ajudes', exact: true }).getByRole('button')).toHaveCount(6);
  await expect(page.locator('[data-moviments]')).toBeVisible();

  // L'app es tanca i es torna a obrir: la partida es reprèn.
  await page.reload();
  await obre(page);
  await expect(page.getByRole('heading', { name: 'Partida desada' })).toBeVisible();
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', String(abans - 1));
  // La pista gastada no torna (en un nivell nou, n'hi ha de noves).
  if (!nivellSuperat) await expect(page.getByRole('button', { name: /^Pista \(en queda 1\)/ })).toBeEnabled({ timeout: 15000 });
});

/** Desa una partida amb `punts(objectiu)` punts i la reprèn. */
async function partidaAmb(page: import('@playwright/test').Page, punts: (objectiu: number) => number) {
  await page.goto('./');
  await obre(page);
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', '20');
  await page.goto('./');
  await page.evaluate((f) => {
    const g = JSON.parse(localStorage.getItem('remigi:remicrack:partida')!);
    // Un objectiu alt: la jugada de la pista no arriba sola al doble (★★★), que acabaria el nivell.
    g.target = 60000;
    g.score = new Function('t', `return (${f})(t)`)(g.target);
    localStorage.setItem('remigi:remicrack:partida', JSON.stringify(g));
  }, punts.toString());
  await page.reload();
  await obre(page);
  await page.getByRole('button', { name: 'Continua' }).click();
  // Es juga la pista.
  await page.getByRole('button', { name: /^Pista \(/ }).click();
  const pista = page.locator('.remicrack-cel.pista');
  await pista.nth(0).click();
  await pista.nth(1).click();
}

test('arribar a l’objectiu no acaba el nivell: es continua jugant sense preguntar', async ({ page }) => {
  await partidaAmb(page, (t) => t - 100);
  await expect(page.locator('.rc-objectiu')).toContainText('Objectiu assolit: continua', { timeout: 60000 });
  // L'explicació llarga és a l'ajuda.
  await page.getByRole('button', { name: 'Com es juga' }).click();
  await expect(page.getByRole('dialog', { name: 'Com es juga' })).toContainText('El nivell s’acaba quan gastes els 20 moviments');
  await page.getByRole('button', { name: 'Entesos' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Pista \(en queda 1\)/ })).toBeEnabled({ timeout: 60000 });
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', '19');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('arribar a les 3 estrelles acaba el nivell: al mig, només les estrelles i continuar o tornar a jugar', async ({ page }) => {
  await partidaAmb(page, (t) => 2 * t - 100);
  const final = page.getByRole('dialog', { name: 'Nivell superat' });
  await expect(final).toBeVisible({ timeout: 60000 });
  await expect(final.locator('.rc-pixels')).toContainText('+30 píxels');
  await expect(final.getByLabel('3 estrelles')).toBeVisible();
  await expect(final.locator('.quiz-encert-estrella.plena')).toHaveCount(3);
  await expect(final.getByRole('button')).toHaveCount(2);
  await expect(final.getByRole('button', { name: 'Torna a jugar' })).toBeVisible();
  await expect(final).not.toContainText('punts');
  // ★★★: tres ajudes diferents, i es veuen al resultat.
  const premi = final.getByRole('group', { name: 'Ajudes guanyades' });
  await expect(premi).toContainText('Has guanyat 3 ajudes');
  await expect(premi.locator('li')).toHaveCount(3);
  const ajudes = await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicrack:ajudes') ?? '{}'));
  expect(['martell', 'canvi', 'moviments', 'noves', 'pista'].reduce((sum, id) => sum + (ajudes[id] ?? 0), 0)).toBeGreaterThanOrEqual(8 + 3);
  const seguent = final.getByRole('button', { name: /^Camí: nivell 2/ });
  await expect(seguent.locator('.rc-silueta')).toBeVisible();
  await seguent.click();
  // Al camí: el nivell 1 superat amb les seves estrelles, el 2 és el que toca i el 3 és tancat.
  await expect(page.getByRole('button', { name: 'Nivell 1, superat, 3 estrelles' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nivell 3, tancat' })).toBeVisible();
  await page.getByRole('button', { name: 'Nivell 3, tancat' }).click({ force: true });
  await expect(page.locator('.rc-capa-entrada')).toHaveCount(0);
  await page.getByRole('button', { name: 'Nivell 2, el que toca' }).click();
  await expect(page.locator('.rc-capa-entrada').getByRole('heading', { name: 'Nivell 2 · L’octàgon' }).or(page.locator('.rc-capa-entrada').getByRole('heading', { name: "Nivell 2 · L'octàgon" }))).toBeVisible();
});

test('«El pont» (nivell 10): la forma té buits, les caselles actives i la mateixa silueta en reintentar', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 9, fails: 0, level: 10, best: 0, recent: [] }));
    localStorage.removeItem('remigi:remicrack:partida');
  });
  await page.reload();
  await obre(page);
  const entrada = page.locator('.rc-capa-entrada');
  await expect(entrada.getByRole('heading', { name: 'Nivell 10 · El pont' })).toBeVisible();
  await expect(entrada).toContainText('Fitxes de l’1 al 3');
  // El mapa real és visible al darrere; el tauler només es munta en jugar.
  await expect(page.locator('.rc-mapa-terra').first()).toBeAttached();
  await expect(page.locator('.remicrack-cel')).toHaveCount(0);
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  await expect(page.locator('.rc-paisatge[data-tema="paisatge"] svg path').first()).toBeAttached();
  // 64 − 12 caselles buides: 52 actives, i 12 buits que no responen.
  await expect(page.locator('.remicrack-cel')).toHaveCount(52);
  await expect(page.locator('.remicrack-buit')).toHaveCount(12);
  await expect(page.locator('.rc-slot')).toHaveCount(52);
  const desat = await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicrack:partida')!));
  expect(desat.mask[0]).toBe('111001110');
  expect(desat.numbers).toBe(3);
  // Reintentar: la mateixa silueta.
  await page.reload();
  await obre(page);
  await page.getByRole('button', { name: 'Torna a començar' }).click();
  await expect(page.locator('.rc-capa-entrada').getByRole('heading', { name: 'Nivell 10 · El pont' })).toBeVisible();
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  await expect(page.locator('.remicrack-buit')).toHaveCount(12);
});

test('«Començar de zero» ho esborra tot després de confirmar-ho', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 9, fails: 0, level: 10, best: 4321, recent: [1, 2] }));
    localStorage.removeItem('remigi:remicrack:partida');
  });
  await page.reload();
  await obre(page);
  await expect(page.locator('.rc-capa-entrada').getByRole('heading', { name: 'Nivell 10 · El pont' })).toBeVisible();
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  await page.getByRole('button', { name: 'Com es juga' }).click();
  const ajuda = page.getByRole('dialog', { name: 'Com es juga' });
  // Sense compte, s'hi pot entrar amb Google per desar el progrés.
  await expect(ajuda).toContainText('Entra amb Google per activar la sincronització amb el teu Drive.');
  await expect(ajuda.getByRole('button', { name: 'Entra amb Google' })).toBeVisible();
  await ajuda.getByRole('button', { name: /Començar de zero/ }).click();
  await expect(ajuda).toContainText('S’esborrarà tot');
  // «No» no toca res.
  await ajuda.getByRole('button', { name: 'No', exact: true }).click();
  await expect(ajuda.getByRole('button', { name: 'Sí, esborra-ho tot' })).toHaveCount(0);
  await ajuda.getByRole('button', { name: /Començar de zero/ }).click();
  await ajuda.getByRole('button', { name: 'Sí, esborra-ho tot' }).click();
  // Es torna al camí, al començament.
  await page.getByRole('button', { name: 'Juga el nivell 1' }).click();
  // També s'oblida quins elements s'han presentat: al desembre, tornen a sortir les presentacions.
  const nou = page.getByRole('dialog', { name: /^Element nou/ });
  await expect(page.locator('.rc-capa-entrada').or(nou)).toBeVisible();
  while (await nou.isVisible()) {
    await nou.getByRole('button', { name: /^Entesos/ }).click();
    await page.waitForTimeout(150);
  }
  await expect(page.locator('.rc-capa-entrada').getByRole('heading', { name: 'Nivell 1 · El quadrat' })).toBeVisible();
  const progres = await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicrack') ?? 'null'));
  expect(progres === null || (progres.level === 1 && progres.best === 0)).toBe(true);
});

test('elements: el nivell 4 estrena el comodí (a l’entrada, «Nou!»), i els botons porten les icones de l’app', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 3, fails: 0, level: 4, best: 0, recent: [] }));
    localStorage.removeItem('remigi:remicrack:partida');
  });
  await page.reload();
  await obre(page);
  const entrada = page.locator('.rc-capa-entrada');
  await expect(entrada.locator('.rc-elements .rc-nou')).toContainText('Comodí');
  await expect(entrada.locator('.rc-elements .rc-nou')).toContainText('Nou!');
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  await expect(page.locator('.rc-comodi').first()).toBeVisible();
  // Les icones de l'app: altaveu, ajuda, inici, pista i dades.
  for (const name of ['Efectes sonors', 'Com es juga', 'Camí']) await expect(page.getByRole('button', { name }).locator('svg.icona')).toBeVisible();
  await expect(page.locator('.rc-pista svg.icona')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Fitxa fora/ }).locator('svg.icona')).toBeVisible();
  // L'ajuda explica els elements del nivell.
  await page.getByRole('button', { name: 'Com es juga' }).click();
  await expect(page.getByRole('dialog', { name: 'Com es juga' })).toContainText('esborra les dues diagonals');
});

test('objectius del Remigi: el nivell 3 demana trios, ★ és complir-lo i la partida desada el conserva', async ({ page }) => {
  test.slow();
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 2, fails: 0, level: 3, best: 0, recent: [] }));
    localStorage.removeItem('remigi:remicrack:partida');
  });
  await page.reload();
  await obre(page);
  // A la finestra del nivell: l'objectiu amb la icona i, als llindars, ★ és l'objectiu (★★ i ★★★, punts).
  const entrada = page.locator('.rc-capa-entrada');
  await expect(entrada.locator('.rcn-repte')).toContainText(/Fes \d+ trios/);
  await expect(entrada.locator('.rcn-repte .rc-mostra')).toHaveCount(3);
  await expect(entrada.locator('.rcn-llindars li').first()).toContainText('objectiu');
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  // Al joc: la franja de l'objectiu amb el compte, i la primera estrella mostra el progrés de la missió.
  const repte = page.locator('.rc-repte');
  await expect(repte).toContainText(/Fes \d+ trios/);
  await expect(repte.locator('.rc-repte-compte')).toHaveText(/^0\/\d+$/);
  await expect(page.locator('.rc-fita')).toHaveCount(3);
  await expect(page.locator('.rc-fita').first()).not.toHaveClass(/assolit/);
  await expect(page.locator('.rc-llindars > span').first()).toContainText(/0\/\d+/);
  await expect(page.locator('.rc-objectiu')).toContainText(/★★ a [\d.]+/);
  // Es juga la pista: el compte de la franja és el que es desa.
  await page.getByRole('button', { name: /^Pista \(/ }).click();
  const pista = page.locator('.remicrack-cel.pista');
  await pista.nth(0).click();
  await pista.nth(1).click();
  await expect(page.getByRole('button', { name: /^Pista \(en queda/ })).toBeEnabled({ timeout: 60000 });
  const desada = await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicrack:partida')!));
  expect(desada.objective.kind).toBe('trios');
  // (Si una cadena llarga l'ha complert d'una jugada, la franja ja hi posa ✓.)
  await expect(repte.locator('.rc-repte-compte')).toHaveText(
    desada.objectiveDone >= desada.objective.amount ? '✓' : `${desada.objectiveDone}/${desada.objective.amount}`,
  );
  // Amb l'objectiu complert, la franja ho diu i la partida es reprèn amb ★ (en sortir, el joc desa la partida: primer es surt).
  await page.goto('./');
  await page.evaluate(() => {
    const g = JSON.parse(localStorage.getItem('remigi:remicrack:partida')!);
    g.objectiveDone = g.objective.amount;
    localStorage.setItem('remigi:remicrack:partida', JSON.stringify(g));
  });
  await page.reload();
  await obre(page);
  await expect(page.locator('.rcn-repte')).toContainText('fets');
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(repte).toHaveAttribute('data-fet');
  await expect(repte).toContainText('Objectiu complert ★');
  await page.getByRole('button', { name: 'Com es juga' }).click();
  await expect(page.getByRole('dialog', { name: 'Com es juga' })).toContainText('Objectiu: Fes');
  await expect(page.getByRole('dialog', { name: 'Com es juga' })).toContainText('★ en complir-lo');
});

test('pantalles: la partida amb repte i faristol cap sencera i conserva la selecció en girar', async ({ page }) => {
  test.slow();
  await page.addInitScript(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 2, fails: 0, level: 3, best: 0, recent: [] }));
  });
  await page.goto('./');
  await obre(page);
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  await expect(page.locator('.rc-repte')).toBeVisible();
  const cell = page.locator('.remicrack-cel').first();
  await cell.click();
  const board = page.locator('.remicrack-tauler');
  for (const [width, height] of [[768, 1024], [1024, 768], [1280, 720], [844, 390], [568, 320], [320, 568], [360, 640], [600, 960]]) {
    await page.setViewportSize({ width, height });
    await expect(cell).toHaveClass(/triada/);
    // En girar la pantalla, la barra del navegador i les unitats dinàmiques
    // de la finestra no sempre s'actualitzen al mateix fotograma.
    await expect(async () => {
      const rect = (await board.boundingBox())!;
      expect(Math.abs(rect.width - rect.height)).toBeLessThan(1);
      expect(rect.width).toBeGreaterThan(Math.min(width, height) * 0.65);
      const tray = (await page.locator('.rc-safata').boundingBox())!;
      for (const key of ['x', 'y', 'width', 'height'] as const) {
        expect(Math.abs(rect[key] - tray[key])).toBeLessThan(1);
      }
      const outside = await page.locator('.rc-cap, .rc-hud, .rc-repte, .remicrack-tauler, .rc-faristol, .rc-ajuda-boto')
        .evaluateAll((els) => els.filter((el) => {
          const r = el.getBoundingClientRect();
          return r.left < -1 || r.top < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1;
        }).map((el) => el.className));
      expect(outside, `${width} × ${height}`).toEqual([]);
    }).toPass({ timeout: 5000 });
  }
  await cell.click();
  await expect(cell).not.toHaveClass(/triada/);
});

/** Toca les caselles del tauler, una rere l'altra, fins que la fitxa triada del faristol s'hi pot baixar (o se n'acaben). */
async function baixaFitxa(page: import('@playwright/test').Page, abans: string) {
  const llocs = await page.locator('.remicrack-cel').evaluateAll((els) => els.map((el) => [el.getAttribute('data-fila'), el.getAttribute('data-col')]));
  for (const [fila, col] of llocs) {
    await page.locator(`.remicrack-cel[data-fila="${fila}"][data-col="${col}"]`).click({ force: true });
    if ((await page.locator('[data-moviments]').getAttribute('data-moviments')) !== abans) return true;
  }
  return false;
}

test('faristol: dues maneres de començar; abans de sortir marca on es pot posar (daurades ≥ 30), després no; sense límit; des de la 3a partida, petit', async ({ page }) => {
  test.slow();
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 8, fails: 0, level: 9, best: 0, recent: [] }));
    localStorage.removeItem('remigi:remicrack:partida');
  });
  await page.reload();
  await obre(page);
  await expect(page.locator('.rcn-faristol')).toContainText('baixa una fitxa teva que sumi 30');
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  // La primera partida: el faristol, entre el tauler i les ajudes, tancat i amb les dues maneres de començar.
  const faristol = page.getByRole('group', { name: /^Faristol/ });
  await expect(faristol).toContainText('surt amb 30');
  await expect(faristol).not.toContainText('baixades');
  await expect(faristol).toContainText('Comença intercanviant dues fitxes del tauler o surt del faristol amb 30');
  const tauler = (await page.locator('.remicrack-tauler').boundingBox())!;
  const caixa = (await faristol.boundingBox())!;
  const ajudes = (await page.getByRole('group', { name: 'Ajudes' }).boundingBox())!;
  if (page.viewportSize()!.width > page.viewportSize()!.height) {
    expect(caixa.x + caixa.width).toBeLessThanOrEqual(tauler.x);
  } else {
    expect(caixa.y).toBeGreaterThan(tauler.y + tauler.height - 2);
  }
  expect(caixa.y + caixa.height).toBeLessThan(ajudes.y + 2);
  const fitxes = faristol.getByRole('button', { name: /^Fitxa del faristol/ });
  await expect(fitxes).toHaveCount(3);
  // Abans de sortir, triar una fitxa marca on es pot posar i quant sumaria: daurades les de 30 o més, i la que més
  // suma, més brillant; les altres, grises.
  await fitxes.nth(0).click();
  await expect(fitxes.nth(0)).toHaveAttribute('aria-pressed', 'true');
  const sumes = await page.locator('.remicrack-cel[data-suma]').evaluateAll((els) =>
    els.map((el) => ({ suma: Number(el.getAttribute('data-suma')), daurada: el.classList.contains('faristol-lloc'), millor: el.classList.contains('faristol-millor') })),
  );
  for (const c of sumes) expect(c.daurada).toBe(c.suma >= 30);
  const daurades = sumes.filter((c) => c.daurada);
  if (daurades.length) {
    const max = Math.max(...daurades.map((c) => c.suma));
    expect(sumes.filter((c) => c.millor).every((c) => c.suma === max)).toBe(true);
    expect(sumes.some((c) => c.millor)).toBe(true);
  }
  // Una casella on no s'hi val: el rètol diu per què i no gasta res.
  await page.locator('.remicrack-cel').first().click({ force: true });
  const moviments = await page.locator('[data-moviments]').getAttribute('data-moviments');
  if (moviments === '20')
    await expect(page.locator('.remicrack-punts')).toContainText(/Aquí no fa trio ni escala|Per sortir cal 30 \(fas \d+\)|no es pot canviar/);

  // Ja oberta (es desa la partida així), n'hi ha prou que la fitxa faci combinació, tantes vegades com es vulgui.
  await page.goto('./');
  await page.evaluate(() => {
    const g = JSON.parse(localStorage.getItem('remigi:remicrack:partida')!);
    g.rack.opened = true;
    localStorage.setItem('remigi:remicrack:partida', JSON.stringify(g));
  });
  await page.reload();
  await obre(page);
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(faristol).toContainText('obert');
  // Un cop s'ha sortit, ja no es marca res.
  await fitxes.nth(0).click();
  await expect(page.locator('.remicrack-cel[data-suma], .remicrack-cel.faristol-lloc, .remicrack-cel.faristol-curt')).toHaveCount(0);
  await fitxes.nth(0).click();
  let baixades = 0;
  for (let i = 0; i < 3 && baixades < 2; i++) {
    const abans = (await page.locator('[data-moviments]').getAttribute('data-moviments'))!;
    await fitxes.nth(i).click();
    if (await baixaFitxa(page, abans)) {
      baixades++;
      // Mentre esclata, el faristol no s'apaga: les fitxes no queden desactivades.
      await expect(fitxes.nth(0)).toBeEnabled();
      await expect(page.locator('.remicrack-tauler')).toHaveAttribute('aria-busy', 'false', { timeout: 30000 });
    } else await fitxes.nth(i).click();
  }
  expect(baixades).toBeGreaterThanOrEqual(1);
  await expect(fitxes).toHaveCount(3);
  // L'ajuda ho explica.
  await page.getByRole('button', { name: 'Com es juga' }).click();
  await expect(page.getByRole('dialog', { name: 'Com es juga' })).toContainText('la primera vegada la jugada ha de sumar 30 o més');
  await expect(page.getByRole('dialog', { name: 'Com es juga' })).toContainText('pots baixar-ne tantes com vulguis');
  await page.getByRole('button', { name: 'Entesos' }).click();

  // La tercera partida amb faristol: petit i net, només les tres fitxes (sense normes).
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack:faristol-partides', '2');
    localStorage.removeItem('remigi:remicrack:partida');
  });
  await page.reload();
  await obre(page);
  // Ni la finestra del nivell ni l'entrada repeteixen la norma del faristol.
  await expect(page.locator('.rcn-faristol')).toHaveCount(0);
  await expect(page.locator('.rc-entrada-faristol')).toHaveCount(0);
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  await expect(page.locator('.rc-faristol[data-net]')).toBeVisible();
  await expect(faristol).toHaveAccessibleName('Faristol (surt amb 30)');
  await expect(page.locator('.rc-faristol-text, .rc-faristol-cap')).toHaveCount(0);
  await expect(fitxes).toHaveCount(3);
  expect(await page.evaluate(() => localStorage.getItem('remigi:remicrack:faristol-partides'))).toBe('3');
  // El suport de fusta sobresurt una mica pels costats de les fitxes.
  const peu = await page.locator('.rc-faristol[data-net]').evaluate((el) => {
    const r = el.getBoundingClientRect();
    const lleixa = getComputedStyle(el, '::after');
    return { ample: r.width, esquerra: parseFloat(lleixa.left), dreta: parseFloat(lleixa.right) };
  });
  expect(peu.esquerra).toBeLessThan(0);
  expect(peu.dreta).toBeLessThan(0);
});

test('en rejugar, la finestra del nivell indica les estrelles aconseguides en aquell nivell', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 3, fails: 0, level: 5, best: 0, recent: [] }));
    localStorage.setItem('remigi:remicrack:estrelles', JSON.stringify({ 1: 3, 2: 1, 3: 2 }));
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  for (const [level, stars] of [[1, 3], [2, 1], [3, 2], [4, 0], [5, 0]] as const) {
    await page.getByRole('button', { name: new RegExp(`^Nivell ${level},`) }).click();
    const preview = page.getByRole('dialog', { name: new RegExp(`^Nivell ${level} · `) });
    await expect(preview.getByRole('button', { name: 'Juga', exact: true })).toBeVisible();
    if (stars > 0) {
      await expect(preview.getByText(`Has aconseguit ${stars} de 3 estrelles`)).toBeVisible();
    } else {
      // Nivell antic sense registre d’estrelles i nivell nou.
      await expect(preview.getByText(/Has aconseguit/)).toHaveCount(0);
    }
    await preview.getByRole('button', { name: 'Tanca', exact: true }).click();
  }
});

test('el camí: s\'obre amb RemiCrack a dalt a la dreta, només es pot jugar el nivell que toca i es torna al camí', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 3, fails: 0, level: 5, best: 0, recent: [] }));
    localStorage.setItem('remigi:remicrack:estrelles', JSON.stringify({ 1: 3, 2: 1 }));
    localStorage.removeItem('remigi:remicrack:partida');
  });
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  const logo = page.getByRole('heading', { name: 'RemiCrack' });
  await expect(logo).toBeVisible();
  const caixa = (await logo.boundingBox())!;
  const ample = page.viewportSize()!.width;
  expect(caixa.x + caixa.width).toBeGreaterThan(ample * 0.85);
  expect(caixa.y).toBeLessThan(80);
  await expect(page.getByRole('button', { name: 'Nivell 1, superat, 3 estrelles' })).toBeAttached();
  await expect(page.getByRole('button', { name: 'Nivell 5, el que toca' })).toBeVisible();
  // El 10 es fa amb una fitxa de 10 (amb el seu símbol decoratiu del mapa).
  await expect(page.getByRole('button', { name: 'Nivell 10, tancat' }).locator('.rc-fitxa')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Nivell 10, tancat' }).locator('.tile-forma')).toHaveCount(1);
  await page.getByRole('button', { name: 'Nivell 6, tancat' }).click({ force: true });
  await expect(page.locator('.rc-capa-entrada')).toHaveCount(0);
  // El nivell no es mou sota el punter mentre es prem: el primer toc obre el joc.
  const node = page.getByRole('button', { name: 'Nivell 5, el que toca' });
  await node.scrollIntoViewIfNeeded();
  const box = (await node.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const pressed = (await node.boundingBox())!;
  expect(Math.abs(pressed.x - box.x)).toBeLessThan(2);
  expect(Math.abs(pressed.y - box.y)).toBeLessThan(2);
  await page.mouse.up();
  const preview = page.getByRole('dialog', { name: /^Nivell 5 · / });
  await expect(preview).toBeVisible();
  await expect(preview.getByRole('group', { name: 'Ajudes disponibles' })).toBeVisible();
  await expect(preview).toHaveAttribute('data-nivell-tema', 'paisatge');
  // Estil «neó»: el color del capítol a la finestra, el número gran, els punts de cada estrella i «Juga!» lila clar.
  await expect(preview).toHaveAttribute('style', /--rc-nivell-accent:\s*#7c3aed/);
  await expect(preview.locator('.rcn-neo')).toHaveCSS('background-image', /linear-gradient/);
  await expect(preview.locator('.rcn-numero')).toContainText('5');
  await expect(preview.getByRole('list', { name: 'Punts per a cada estrella' }).getByRole('listitem')).toHaveCount(3);
  await expect(preview.locator('.rcn-juga')).toHaveCSS('background-image', /rgb\(196, 181, 253\)/);
  await expect(preview.locator('.rcn-juga svg')).toHaveCount(0);
  await expect(page.locator('.rc-mapa-terra').first()).toBeAttached();
  await expect(page.locator('.remicrack-cel')).toHaveCount(0);
  await preview.getByRole('button', { name: 'Tanca', exact: true }).click();
  await expect(preview).toHaveCount(0);
  await node.click();
  await preview.getByRole('button', { name: 'Juga', exact: true }).click();
  await page.getByRole('button', { name: 'Camí' }).click();
  // El personatge també obre el nivell amb un sol toc; la partida es reprèn.
  // Al mòbil, el quadre petit de dalt; a l'ordinador, les columnes dels costats.
  const mobil = (page.viewportSize()?.width ?? 0) < 768;
  if (mobil) {
    await expect(page.getByRole('group', { name: 'Progrés acumulat' })).toBeVisible();
    await expect(page.locator('[aria-label="4 estrelles acumulades"]')).toBeVisible();
  } else await expect(page.getByRole('complementary', { name: 'El teu camí' }).locator('[data-color="or"]')).toContainText('★ 4');
  await page.getByRole('button', { name: 'Juga des del personatge: nivell 5' }).click();
  await expect(page.getByRole('button', { name: 'Continua' })).toBeVisible();
  const saved = await page.evaluate(() => localStorage.getItem('remigi:remicrack:partida'));
  await page.getByRole('dialog', { name: /^Nivell 5 · / }).getByRole('button', { name: 'Tanca', exact: true }).click();
  expect(await page.evaluate(() => localStorage.getItem('remigi:remicrack:partida'))).toBe(saved);
  await page.getByRole('button', { name: 'Juga el nivell 5' }).click();
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(page.locator('.remicrack-cel').first()).toBeVisible();
});

test('presentació: al desembre, cada element nou s’explica abans de jugar (bombetes i estrella de Nadal)', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-07T11:00:00') });
  await page.goto('./');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('remigi:instruccions:remicrack', '1'); });
  await page.reload();
  await obre(page);
  // La fitxa de nivell ja permet consultar els elements, abans de jugar.
  const entrada = page.locator('.rc-capa-entrada');
  const elementButtons = entrada.locator('.rc-element-boto');
  expect(await elementButtons.count()).toBeGreaterThanOrEqual(2);
  for (const button of await elementButtons.all()) {
    // Xips de vidre damunt del fons fosc del capítol: text blanc i fons translúcid.
    await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(button.locator('..')).toHaveCSS('background-color', /^rgba\(\d+, \d+, \d+, 0\.\d+\)$/);
  }
  await entrada.getByRole('button', { name: 'Estrella de Nadal: com funciona' }).click();
  await page.getByRole('dialog', { name: 'Estrella de Nadal' }).getByRole('button', { name: 'Tanca' }).click();
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  const bombeta = page.getByRole('dialog', { name: 'Element nou: Bombeta de l’arbre' });
  await expect(bombeta).toBeVisible();
  await expect(bombeta).toContainText('Com funciona');
  await expect(bombeta).toContainText('només d’aquell color');
  await bombeta.getByRole('button', { name: /^Entesos/ }).click();
  const estrella = page.getByRole('dialog', { name: 'Element nou: Estrella de Nadal' });
  await expect(estrella).toContainText('esclata tot el tauler');
  await estrella.getByRole('button', { name: 'Entesos' }).click();
  // Després de la darrera explicació es juga sense una segona pantalla d'entrada.
  // Al tauler hi ha una sola estrella i bombetes.
  await expect(page.locator('.remicrack-cel[aria-label^="Estrella de Nadal"]')).toHaveCount(1);
  await expect(page.locator('.remicrack-cel[aria-label^="Bombeta"]').first()).toBeVisible();
  // En tornar-hi, ja no es presenten.
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await page.getByRole('button', { name: /^Juga el nivell/ }).click();
  await page.getByRole('button', { name: 'Torna a començar' }).click();
  await expect(page.locator('.rc-capa-entrada')).toBeVisible();
});

test('presentació: al gener, la llufa dels Innocents i el tortell de Reis substitueixen els de Nadal', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-06T11:00:00') });
  await page.goto('./');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('remigi:instruccions:remicrack', '1'); });
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await expect(page.locator('.rc-mapa-on')).toContainText('Reis i llufes');
  // A les 11 del matí, la corba del sol porta el sol (i a les 11 de la nit, la lluna).
  await expect(page.locator('.rc-sol')).toHaveAttribute('data-astre', 'sol');
  await page.getByRole('button', { name: /^Juga el nivell 1/ }).click();
  const entrada = page.locator('.rc-capa-entrada');
  await expect(entrada.getByRole('button', { name: 'Tortell de Reis: com funciona' })).toBeVisible();
  await expect(entrada.getByRole('button', { name: 'Estrella de Nadal: com funciona' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  const llufa = page.getByRole('dialog', { name: 'Element nou: Llufa dels Innocents' });
  await expect(llufa).toContainText('només d’aquell color');
  await llufa.getByRole('button', { name: /^Entesos/ }).click();
  const tortell = page.getByRole('dialog', { name: 'Element nou: Tortell de Reis' });
  await expect(tortell).toContainText('esclata tot el tauler');
  await tortell.getByRole('button', { name: 'Entesos' }).click();
  // Al tauler, un sol tortell, llufes i cap estrella, bombeta ni dau.
  await expect(page.locator('.remicrack-cel[aria-label^="Tortell de Reis"]')).toHaveCount(1);
  await expect(page.locator('.remicrack-cel[aria-label^="Llufa"]').first()).toBeVisible();
  await expect(page.locator('.remicrack-cel[aria-label^="Estrella de Nadal"], .remicrack-cel[aria-label^="Bombeta"], .remicrack-cel[aria-label^="Dau"]')).toHaveCount(0);
  // A la franja de dalt, els dos elements de gener i la fitxa de festa que hi ha al tauler.
  await expect.poll(() => page.locator('.rc-especials-boto').evaluateAll((all) => all.map((b) => b.getAttribute('title'))))
    .toEqual(['Llufa dels Innocents', 'Tortell de Reis', 'La corona dels Reis']);
  // Fora de Nadal, a la partida sona la melodia del títol del capítol (també es pot silenciar).
  await expect(page.getByRole('button', { name: 'Música', exact: true })).toHaveAttribute('title', /^Música: la melodia de «/);
});

test('ajudes: «Cadenes potenciades» queda activa 4 jugades, es desa amb la partida i el 1r intent nou sense ★★★ en regala una', async ({ page }) => {
  await page.goto('./');
  // El nivell 1 ja s'ha jugat un cop sense ★★★: el proper intent porta una «Cadenes potenciades» de regal.
  await page.evaluate(() => localStorage.setItem('remigi:remicrack:impuls', JSON.stringify({ 1: { tries: 1, best: 0.7, at: 1 } })));
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await page.getByRole('button', { name: /^Juga el nivell \d+$/ }).click();
  await expect(page.locator('.rcn-impuls')).toContainText('Cadenes potenciades de regal');
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  // 2 de sortida + 1 de regal.
  const cadenes = page.locator('.rc-ajudes [data-ajuda="cadenes"]');
  await expect(cadenes).toHaveAttribute('aria-label', 'Cadenes potenciades (en queden 3)');
  await cadenes.click();
  await expect(cadenes).toHaveAttribute('aria-label', 'Cadenes potenciades: activa, queden 4 jugades');
  await expect(cadenes).toHaveAttribute('aria-pressed', 'true');
  await expect(cadenes).toContainText('×2 · 4');
  // Mentre és activa, no se'n gasta una altra.
  await cadenes.click();
  await expect(cadenes).toHaveAttribute('aria-label', 'Cadenes potenciades: activa, queden 4 jugades');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicrack:ajudes') ?? '{}').cadenes)).toBe(2);
  // Es desa amb la partida: en reprendre-la, continua activa.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicrack:partida') ?? '{}').chainCharge)).toBe(4);
  // El regal no torna en tornar a començar el mateix intent.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicrack:impuls') ?? '{}')['1'].gifted)).toBe(true);
});

test('ajudes: +3 moviments, el martell i l’intercanvi lliure no gasten moviments', async ({ page }) => {
  await page.goto('./');
  await obre(page);
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  const moviments = page.locator('[data-moviments]');
  await expect(moviments).toHaveAttribute('data-moviments', '20');
  await page.getByRole('button', { name: '+3 moviments (en queden 2)' }).click();
  await expect(moviments).toHaveAttribute('data-moviments', '23');
  await expect(page.getByRole('button', { name: '+3 moviments (en queda 1)' })).toBeVisible();

  // El martell: es tria, s'explica i treu la peça tocada.
  await page.getByRole('button', { name: 'Fitxa fora (en queden 2)' }).click();
  // (També hi ha el text del faristol, que des del nivell 1 hi és sempre: es busca el missatge de l'ajuda.)
  await expect(page.getByRole('status').filter({ hasText: 'Toca la peça que vols treure' })).toHaveCount(1);
  const peca = page.locator('.remicrack-cel[data-fila="7"][data-col="3"]');
  await peca.click();
  await expect(page.getByRole('button', { name: 'Fitxa fora (en queda 1)' })).toBeEnabled({ timeout: 30000 });
  await expect(moviments).toHaveAttribute('data-moviments', '23');

  // L'intercanvi lliure: directament al tauler (sense rètol ni marc al voltant). En triar una fitxa, les veïnes
  // amb què es pot canviar porten un marc blanc; només tocant-ne una es fa l'intercanvi.
  await page.getByRole('button', { name: 'Intercanvi lliure (en queden 2)' }).click();
  await expect(page.locator('.rc-eina-avis')).toHaveCount(0);
  await page.locator('.remicrack-cel[data-fila="0"][data-col="0"]').click();
  const marcades = page.locator('.remicrack-cel.canviable');
  await expect(marcades).not.toHaveCount(0);
  for (const pos of await marcades.evaluateAll((els) => els.map((e) => [Number((e as HTMLElement).dataset.fila), Number((e as HTMLElement).dataset.col)])))
    expect(Math.abs(pos[0]!) + Math.abs(pos[1]!)).toBe(1);
  // Una fitxa no marcada no fa l'intercanvi: la tria.
  const lluny = page.locator('.remicrack-cel[data-fila="5"]').filter({ has: page.locator('.rc-fitxa') }).first();
  const filaLluny = await lluny.getAttribute('data-col');
  await lluny.click();
  await expect(page.locator('.remicrack-cel.triada')).toHaveAttribute('data-col', filaLluny!);
  await expect(page.locator('.remicrack-cel.triada')).toHaveAttribute('data-fila', '5');
  await expect(page.getByRole('button', { name: 'Intercanvi lliure (en queden 2)' })).toBeVisible();
  await page.locator('.remicrack-cel[data-fila="0"][data-col="0"]').click();
  await page.locator('.remicrack-cel[data-fila="0"][data-col="1"]').click();
  await expect(page.getByRole('button', { name: 'Intercanvi lliure (en queda 1)' })).toBeEnabled({ timeout: 30000 });
  await expect(moviments).toHaveAttribute('data-moviments', '23');

  // «Fitxes noves»: les fitxes normals es tornen a sortejar, sense gastar moviment.
  const abans = await page.locator('.remicrack-cel').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')).join('|'));
  await page.getByRole('button', { name: 'Fitxes noves (en queden 2)' }).click();
  await expect(page.getByRole('button', { name: 'Fitxes noves (en queda 1)' })).toBeVisible();
  await expect
    .poll(() => page.locator('.remicrack-cel').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')).join('|')))
    .not.toBe(abans);
  await expect(moviments).toHaveAttribute('data-moviments', '23');

  // Les ajudes es desen.
  const desades = await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicrack:ajudes') ?? 'null'));
  expect(desades).toMatchObject({ martell: 1, canvi: 1, moviments: 1, noves: 1 });
});

test('compartir: al camí, el botó de dalt a la dreta convida a fer el RemiCrack (logo i 5 nivells nous cada dia)', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  // Sense el menú de compartir del sistema (com en aquest navegador de proves): una finestra amb la imatge.
  await page.getByRole('button', { name: 'Comparteix el RemiCrack' }).click();
  const finestra = page.getByRole('dialog', { name: 'Repta algú al RemiCrack' });
  await expect(finestra).toBeVisible();
  await expect(finestra.getByRole('img', { name: /comença el teu camí/i })).toHaveJSProperty('complete', true);
  await expect(finestra).toContainText('5 nivells nous cada dia');
  const whatsapp = finestra.getByRole('link', { name: 'WhatsApp' });
  await expect(whatsapp).toHaveAttribute('href', /eltauler\.cat%2Fremigi%2Fremicrack%2F/);
  await expect(whatsapp).toHaveAttribute('href', /comen%C3%A7a%20el%20teu%20cam%C3%AD/);
  await finestra.getByRole('button', { name: 'Tanca' }).click();
  await expect(finestra).toHaveCount(0);
});

test('avatar: el cercle del Remi obre la secció de l’avatar; es tria entre cinc colors, es desa i el camí el mostra', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./');
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  // De sortida, el Remi lila, al cercle i caminant pel camí.
  const cercle = page.getByRole('button', { name: /^El teu Remi/ });
  await expect(cercle).toHaveAttribute('data-color', 'lila');
  await expect(page.locator('.rc-mapa-jo-cara')).toHaveAttribute('data-color', 'lila');
  await cercle.click();
  const finestra = page.getByRole('dialog', { name: 'El teu Remi' });
  await expect(finestra).toBeVisible();
  const colors = finestra.getByRole('group', { name: 'Color del Remi' }).getByRole('button');
  await expect(colors).toHaveCount(5);
  await expect(finestra.getByRole('button', { name: 'Lila' })).toHaveAttribute('aria-pressed', 'true');
  // De moment, només el color: els complements arribaran amb les estrelles.
  await expect(finestra).toContainText('Aviat');
  await finestra.getByRole('button', { name: 'Blau' }).click();
  await expect(finestra.getByRole('button', { name: 'Blau' })).toHaveAttribute('aria-pressed', 'true');
  await finestra.getByRole('button', { name: 'Fet' }).click();
  await expect(finestra).toHaveCount(0);
  await expect(cercle).toHaveAttribute('data-color', 'blau');
  await expect(page.locator('.rc-mapa-jo-cara')).toHaveAttribute('data-color', 'blau');
  // Queda desat: en tornar, el Remi és blau.
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await expect(page.getByRole('button', { name: /^El teu Remi/ })).toHaveAttribute('data-color', 'blau');

  // A l'ordinador, el cercle és el primer de dalt a l'esquerra i gran.
  await page.setViewportSize({ width: 1280, height: 860 });
  const box = (await page.getByRole('button', { name: /^El teu Remi/ }).boundingBox())!;
  const inici = (await page.getByRole('button', { name: 'Inici' }).boundingBox())!;
  expect(box.x).toBeLessThan(inici.x);
  expect(box.width).toBeGreaterThan(60);
});

test('columnes del camí: a la tauleta i l’ordinador, les ajudes en cercles i les marques als costats; al mòbil, no', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 9, fails: 0, level: 23, best: 4321, recent: [3, 2, 3] }));
    localStorage.setItem('remigi:remicrack:ajudes', JSON.stringify({ martell: 3, canvi: 0, moviments: 4, noves: 2, gift: '2026-12-08' }));
    localStorage.setItem('remigi:remicrack:marques', JSON.stringify({ time: 24_120_000, streak: 3, best: 6 }));
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  const ajudes = page.getByRole('complementary', { name: 'Les teves ajudes' });
  const cami = page.getByRole('complementary', { name: 'El teu camí' });
  // Al mòbil, només el quadre petit de dalt.
  await expect(page.getByRole('group', { name: 'Progrés acumulat' })).toBeVisible();
  await expect(ajudes).toBeHidden();
  await expect(cami).toBeHidden();
  // A l'ordinador, les dues columnes (i el quadre petit desapareix).
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(ajudes).toBeVisible();
  await expect(cami).toBeVisible();
  await expect(page.getByRole('group', { name: 'Progrés acumulat' })).toBeHidden();
  await expect(ajudes.locator('.rc-torre-cercle')).toHaveCount(6);
  // Cada cercle porta el nombre (el regal del dia en pot haver sumat una).
  await expect(ajudes.locator('[data-ajuda="moviments"] b')).toHaveText(/^[45]$/);
  await expect(ajudes.locator('[data-ajuda="martell"] b')).toHaveText(/^[34]$/);
  await expect(ajudes).toContainText('Regal de demà');
  await expect(cami).toContainText('23');
  await expect(cami).toContainText('4.321');
  await expect(cami).toContainText('6 h 42 min');
  await expect(cami).toContainText('3 victòries');
  await expect(cami).toContainText('Millor: 6');
  // A la tauleta dreta, també, encara que sigui estreta.
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(ajudes).toBeVisible();
  await expect(cami).toBeVisible();
  await page.setViewportSize({ width: 600, height: 960 });
  await expect(ajudes).toBeVisible();
  await expect(cami).toBeVisible();
  await expect(page.getByRole('group', { name: 'Progrés acumulat' })).toBeHidden();
  // Al mòbil horitzontal, les ajudes a l'esquerra: no hi caben senceres i es fan córrer.
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(ajudes).toBeVisible();
  await expect(cami).toBeVisible();
  const desborda = await ajudes.evaluate((el) => el.scrollHeight > el.clientHeight && getComputedStyle(el).overflowY === 'auto');
  expect(desborda).toBe(true);
  await ajudes.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(ajudes).toContainText('Regal de demà');
  await expect(ajudes.locator('[data-ajuda="pista"]')).toBeInViewport();
});

test('pistes guardades: es guanyen com a ajuda i es gasten quan el nivell ja no en té', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 9, fails: 0, level: 23, best: 0, recent: [] }));
    localStorage.setItem('remigi:remicrack:ajudes', JSON.stringify({ martell: 0, canvi: 0, moviments: 0, noves: 0, pista: 1, gift: '2026-12-08' }));
    localStorage.removeItem('remigi:remicrack:partida');
  });
  await page.reload();
  await obre(page);
  const entrada = page.locator('.rc-capa-entrada');
  // El nivell 23 no porta pistes pròpies, però n'hi ha una de guardada.
  await expect(entrada).toContainText('sense pistes (+1 guardada)');
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  await page.getByRole('button', { name: /^Pista \(en queda 1\)/ }).click();
  await expect(page.locator('.remicrack-cel.pista')).toHaveCount(2);
  const desades = await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicrack:ajudes') ?? 'null'));
  expect(desades.pista).toBe(0);
});

test('mode lleuger: als mòbils de gama baixa, sense portes, neu, llums ni desenfocaments, i menys camí a la memòria', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-rc-lleuger', '');
  // Sense les portes de l'entrada: el camí directament.
  await expect(page.getByRole('button', { name: 'Entra' })).toHaveCount(0);
  // Només el capítol que toca i els del costat (el primer: l'1 i el 2).
  await expect(page.locator('.rc-mapa-terra')).toHaveCount(2);
  await expect(page.locator('.rc-mapa-element').first()).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.rc-mapa-juga')).toHaveCSS('animation-name', 'none');

  await page.getByRole('button', { name: /^Juga el nivell \d+$/ }).click();
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  // El fons sense desenfocar; els botons, sense vidre glaçat.
  await expect(page.locator('.rc-paisatge svg')).toBeAttached();
  await expect(page.locator('.rc-paisatge filter')).toHaveCount(0);
  await expect(page.locator('.rc-safata')).toHaveCSS('filter', 'none');
  await expect(page.getByRole('button', { name: 'Camí' })).toHaveCSS('backdrop-filter', 'none');
  // Canviar la qualitat no reinicia la partida.
  await page.getByRole('button', { name: 'Com es juga' }).click();
  const graphics = page.getByRole('combobox', { name: 'Gràfics' });
  await expect(graphics).toHaveValue('lleuger');
  await graphics.selectOption('complet');
  await expect(page.locator('html')).not.toHaveAttribute('data-rc-lleuger', '');
  await graphics.selectOption('lleuger');
  await expect(page.locator('.rc-safata')).toHaveCSS('filter', 'none');
  await page.getByRole('button', { name: 'Entesos' }).click();
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', '20');
  await expect(page.locator('.remicrack-cel')).not.toHaveCount(0);
});

test('mode lleuger: al camí es pot baixar fins al nivell 1, encara que es vagi pel 46', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 9, fails: 0, level: 46, best: 0, recent: [] }));
    localStorage.removeItem('remigi:remicrack:partida');
  });
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Nivell 46, / })).toBeVisible();
  const scroll = page.locator('.rc-mapa-scroll');
  // Baixant de mica en mica, es van dibuixant els capítols de sota.
  for (let i = 0; i < 60; i++) {
    await scroll.evaluate((el) => el.scrollBy(0, el.clientHeight * 0.8));
    await page.waitForTimeout(60);
  }
  await expect(page.getByRole('button', { name: /^Nivell 1, superat/ })).toBeInViewport();
  await expect(page.locator('.rc-mapa-sortida')).toBeAttached();
  // Però a la memòria, només uns quants capítols alhora (el 46 és del 4t, de 15 nivells cadascun).
  expect(await page.locator('.rc-mapa-terra').count()).toBeLessThanOrEqual(3);
  await expect(page.getByRole('button', { name: /^Nivell 46, / })).toHaveCount(0);
});

test('mode complet: als mòbils potents no canvia res', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-rc-lleuger', /.*/);
  await expect(page.locator('.rc-mapa-terra')).toHaveCount(3);
});

test('franja: només hi ha els símbols del tauler i cadascun obre la seva explicació', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 1, fails: 0, level: 2, best: 0, recent: [] }));
    localStorage.setItem('remigi:remicrack:estrelles', JSON.stringify({ 1: 3 }));
  });
  await page.reload();
  await obre(page);
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  const franja = page.getByRole('group', { name: 'Fitxes especials' });
  await expect(franja.getByRole('button', { name: /Estrella de Nadal|Bomba:|Comodí:/ })).toHaveCount(0);
  await expect(franja.getByRole('button', { name: /Sorra/ })).toBeVisible();
  for (const button of await franja.getByRole('button').all()) {
    const name = await button.getAttribute('title');
    await button.click();
    const dialog = page.getByRole('dialog', { name: name!, exact: true });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Tanca' }).click();
  }
});

test('cofres: un al camí cada 5 nivells; s’obre una vegada, el tauler de 5×5 dona ajudes i queda gris', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 9, fails: 0, level: 10, best: 0, recent: [] }));
    localStorage.removeItem('remigi:remicrack:partida');
  });
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  // Els dos primers trams ja s'han passat: els dos cofres es poden obrir; el del tram següent, encara no.
  const plens = page.locator('.rc-mapa-cofre.rc-cofre-ple');
  await expect(plens).toHaveCount(2);
  await expect(page.locator('.rc-mapa-cofre.rc-cofre-tancat').first()).toHaveAttribute('aria-label', /s’obre en superar el nivell \d+/);
  const nom = (await plens.first().getAttribute('aria-label'))!.replace(/: obre’l$/, '');
  await plens.first().dispatchEvent('click');

  const cofre = page.getByRole('dialog', { name: nom });
  await expect(cofre).toBeVisible();
  await expect(cofre.locator('.rc-pixels')).toContainText('+50 píxels');
  const cel = cofre.locator('.rc-cofre-cel');
  await expect(cel).toHaveCount(25);
  // Fitxes de l'1 al 3, sense especials.
  for (const label of await cel.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')!)))
    expect(label).toMatch(/^[123] (vermell|blau|negre|groc)$/);
  // No es pot tancar fins a gastar els intents.
  await expect(cofre.getByRole('button', { name: 'Queden 3 intents' })).toBeDisabled();

  // Tres intents: cada combinació, una ajuda.
  for (let i = 0; i < 3; i++) {
    await expect(cofre.getByRole('grid', { name: 'Tauler del cofre' })).toHaveAttribute('aria-busy', 'false');
    // Una jugada que combina (trio: mateix número, colors diferents; escala: seguits del mateix color).
    const jugada = await page.evaluate(() => {
      type T = { v: number; c: string };
      const g: T[][] = Array.from({ length: 5 }, () => []);
      document.querySelectorAll<HTMLElement>('.rc-cofre-cel').forEach((b) => {
        const [v, c] = b.getAttribute('aria-label')!.split(' ');
        g[+b.dataset.fila!]![+b.dataset.col!] = { v: +v!, c: c! };
      });
      const fa = (t: T[]) =>
        (t.every((x) => x.v === t[0]!.v) && new Set(t.map((x) => x.c)).size === 3) ||
        (t.every((x) => x.c === t[0]!.c) && [1, -1].some((d) => t[1]!.v === t[0]!.v + d && t[2]!.v === t[0]!.v + 2 * d));
      const combina = (m: T[][]) => {
        for (let r = 0; r < 5; r++)
          for (let c = 0; c < 5; c++) {
            if (c <= 2 && fa([m[r]![c]!, m[r]![c + 1]!, m[r]![c + 2]!])) return true;
            if (r <= 2 && fa([m[r]![c]!, m[r + 1]![c]!, m[r + 2]![c]!])) return true;
          }
        return false;
      };
      for (let r = 0; r < 5; r++)
        for (let c = 0; c < 5; c++)
          for (const [dr, dc] of [[0, 1], [1, 0]] as const) {
            const r2 = r + dr;
            const c2 = c + dc;
            if (r2 > 4 || c2 > 4) continue;
            const m = g.map((row) => [...row]);
            [m[r]![c], m[r2]![c2]] = [m[r2]![c2]!, m[r]![c]!];
            if (combina(m)) return [{ row: r, col: c }, { row: r2, col: c2 }];
          }
      throw new Error('Cap jugada');
    });
    const a = cel.and(page.locator(`[data-fila="${jugada[0].row}"][data-col="${jugada[0].col}"]`));
    const b = cel.and(page.locator(`[data-fila="${jugada[1].row}"][data-col="${jugada[1].col}"]`));
    if (i === 0) {
      // Lliscant el dit de la fitxa cap a la veïna: es mou abans d'aixecar-lo.
      const from = (await a.boundingBox())!;
      const to = (await b.boundingBox())!;
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
      await page.mouse.down();
      await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 6 });
      await expect(cofre.getByRole('button', { name: 'Queden 2 intents' })).toBeVisible();
      await page.mouse.up();
    } else {
      // Amb dos tocs: la fitxa i la veïna.
      await a.click();
      await b.click();
    }
    await expect(cofre.locator('.rc-cofre-premi')).toHaveCount(i + 1);
  }
  const premis = await cofre.locator('.rc-cofre-premi').evaluateAll((els) => els.map((e) => e.getAttribute('data-ajuda')!));
  await cofre.getByRole('button', { name: 'Recull els premis' }).click();
  await expect(cofre).toHaveCount(0);

  // Les ajudes guanyades es desen (de sortida, dues de cada i cap pista guardada).
  const desades = await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicrack:ajudes') ?? 'null'));
  const esperades: Record<string, number> = { martell: 2, canvi: 2, moviments: 2, noves: 2, cadenes: 2, pista: 0 };
  for (const id of premis) esperades[id]! += 1;
  expect(desades).toMatchObject(esperades);

  // El cofre queda gris i no es torna a obrir, ni en tornar a entrar.
  await expect(page.getByRole('button', { name: `${nom}, ja obert` })).toHaveClass(/rc-cofre-usat/);
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await expect(page.locator('.rc-mapa-cofre.rc-cofre-ple')).toHaveCount(1);
  await page.getByRole('button', { name: `${nom}, ja obert` }).dispatchEvent('click');
  await expect(page.getByRole('dialog', { name: nom })).toHaveCount(0);
});

test('nivells per dia: de sortida, 10; el nivell 11 s’obre l’endemà, i cada dia 5 més', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-07T19:00:00') });
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 6, fails: 0, level: 11, best: 0, recent: [] }));
    localStorage.setItem('remigi:remicrack:dies', JSON.stringify({ start: '2026-12-07', base: 10 }));
  });
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Torna demà: 5 nivells nous' })).toBeDisabled();
  await expect(page.getByText('Demà, 5 nivells nous')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nivell 11, s’obre demà' })).toBeAttached();
  // L'endemà ja es pot jugar.
  await page.clock.setFixedTime(new Date('2026-12-08T09:00:00'));
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Juga el nivell 11' })).toBeEnabled();
  // Cada dia se n'obren 5: el 15 ja hi és i el 16 és per a demà.
  await expect(page.getByRole('button', { name: 'Nivell 16, s’obre demà' })).toBeAttached();
  await page.getByRole('button', { name: 'Juga el nivell 11' }).click();
  // El nivell 11 encara és del primer capítol (de 15 nivells): «La capsa del Remi», amb el paisatge.
  const preview = page.getByRole('dialog', { name: /^Nivell 11 · / });
  await expect(preview).toHaveAttribute('data-nivell-tema', 'paisatge');
});

test('festes: el dia de Sant Antoni, el primer nivell nou que es juga porta la ferradura i el nom de la festa', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-17T18:00:00') });
  await page.goto('./');
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) if (!key.startsWith('remigi:instruccions:')) localStorage.removeItem(key);
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 1, fails: 0, level: 6, best: 0, recent: [] }));
  });
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await expect(page.locator('.rc-mapa-on')).toContainText('Avui, Sant Antoni');
  await page.getByRole('button', { name: /^Juga el nivell 6/ }).click();
  await expect(page.locator('.rc-capa-entrada').getByRole('note', { name: 'Avui és Sant Antoni' })).toContainText('La ferradura dels Tres Tombs');
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  await expect(page.locator('.remicrack-cel[aria-label*="La ferradura dels Tres Tombs"]')).toHaveCount(1);
  // A dalt de la partida, el nom de la festa en lloc del del capítol.
  await expect(page.locator('.rc-subtitol')).toContainText('Sant Antoni');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicrack:festa') ?? 'null'))).toEqual({ day: '2027-01-17', level: 6 });
});

test('Nadal: la nadala es pot silenciar, el camí explica els elements nous i hi ha nivells amb neu', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-07T17:00:00') });
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 1, fails: 0, level: 2, best: 0, recent: [] }));
    localStorage.setItem('remigi:remicrack:estrelles', JSON.stringify({ 1: 3 }));
  });
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  // Al camí sona la nadala (tot el desembre) i es pot silenciar; es recorda.
  const musica = page.getByRole('button', { name: 'Música', exact: true });
  await expect(musica).toHaveAttribute('title', 'Música: la nadala');
  await expect(musica).toHaveAttribute('aria-pressed', 'true');
  await musica.click();
  await expect(musica).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => localStorage.getItem('remigi:remicrack:musica'))).toBe('no');
  // Al camí: la bombeta i l'estrella al nivell 1, la neu al 2; en tocar-les, s'explica com funcionen.
  await page.getByRole('button', { name: 'Bombeta de l’arbre: com funciona' }).click();
  const targeta = page.getByRole('dialog', { name: 'Bombeta de l’arbre' });
  await expect(targeta).toContainText('en lloc dels daus');
  await targeta.getByRole('button', { name: 'Tanca' }).click();
  await expect(page.getByRole('button', { name: 'Estrella de Nadal: com funciona' })).toBeVisible();
  await page.getByRole('button', { name: 'Neu: com funciona' }).click();
  await expect(page.getByRole('dialog', { name: 'Neu' })).toContainText('Com funciona');
  await page.getByRole('dialog', { name: 'Neu' }).getByRole('button', { name: 'Tanca' }).click();
  // El nivell 2 té neu; per Nadal, bombetes en lloc de daus.
  await page.getByRole('button', { name: 'Juga el nivell 2' }).click();
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  await expect(page.locator('.remicrack-cel[aria-label^="Neu"]').first()).toBeVisible();
  await expect(page.locator('.remicrack-cel[aria-label^="Dau"]')).toHaveCount(0);
  await expect(page.locator('.remicrack-cel[aria-label^="Bombeta"]').first()).toBeVisible();
  const franja = page.getByRole('group', { name: 'Fitxes especials' });
  for (const name of ['Bombeta de l’arbre', 'Estrella de Nadal', 'Neu']) {
    await expect(franja.getByRole('button', { name: name + ': com funciona' })).toHaveCount(1);
  }
  await franja.getByRole('button', { name: 'Neu: com funciona' }).click();
  const neu = page.getByRole('dialog', { name: 'Neu' });
  await expect(neu).toContainText('Com funciona');
  await neu.getByRole('button', { name: 'Tanca' }).click();
  // També a la partida es pot tornar a fer sonar.
  // A la partida, la melodia del capítol.
  await page.getByRole('button', { name: 'Música', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Música', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Música', exact: true })).toHaveAttribute('title', 'Música: la melodia de «La capsa del Remi»');
});

test('rendiment: triar i gastar intercanvis no reinicialitza la partida', async ({ page }) => {
  // 24 clics i dues animacions amb fins a 15 s cadascuna en CI.
  test.setTimeout(60_000);
  await page.goto('./');
  await obre(page);
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  // Surt del joc abans de preparar la partida: el pagehide desa el tauler
  // actiu, i sobreescriuria les dades de la prova si el joc encara fos obert.
  await page.goto('./');
  // Tauler determinista (de l'1 al 3): els dos intercanvis no fan cap
  // combinació (2 3 3 1… i 3 2 3 1…, tot vermell). Els daus
  // del final garanteixen que el tauler té una jugada possible.
  await page.evaluate(() => {
    const key = 'remigi:remicrack:partida';
    const g = JSON.parse(localStorage.getItem(key)!);
    g.grid = Array.from({ length: 9 }, (_, r) => Array.from({ length: 9 }, (_, c) =>
      r < 8 && c < 8 ? { id: `prova-${r}-${c}`, kind: 'tile', color: 'red', value: r === 0 && c === 0 ? 2 : r === 0 && c <= 2 ? 3 : 1 } : null,
    ));
    g.grid[7][6] = { id: 'dau-a', kind: 'die', face: 5 };
    g.grid[7][7] = { id: 'dau-b', kind: 'die', face: 6 };
    localStorage.setItem(key, JSON.stringify(g));
    localStorage.setItem('remigi:remicrack:ajudes', JSON.stringify({ martell: 2, canvi: 2, moviments: 2, gift: '2026-06-15' }));
    localStorage.setItem('remigi:remicrack:so', 'no');
  });
  await page.reload();
  await obre(page);
  await page.getByRole('button', { name: 'Continua' }).click();
  const abans = await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicrack:partida')!));
  // initialState sempre llegeix aquesta clau. No ho ha de tornar a fer
  // durant els renders de selecció, ajuda o animació.
  await page.evaluate(() => {
    const w = window as unknown as { readsRC: number };
    w.readsRC = 0;
    const get = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      if (key === 'remigi:remicrack:partida') w.readsRC++;
      return get.call(this, key);
    };
  });
  const a = page.locator('.remicrack-cel[data-fila="0"][data-col="0"]');
  const b = page.locator('.remicrack-cel[data-fila="0"][data-col="1"]');
  const canvi = page.getByRole('button', { name: /^Intercanvi lliure/ });
  await expect(a.locator('.rc-num')).toHaveText('2');
  await expect(b.locator('.rc-num')).toHaveText('3');
  for (let i = 0; i < 6; i++) {
    await canvi.click();
    await a.click();
    await expect(a).toHaveAttribute('aria-selected', 'true');
    await canvi.click();
    await expect(a).toHaveAttribute('aria-selected', 'false');
  }
  for (const [left, right, count] of [['3', '2', 1], ['2', '3', 0]] as const) {
    await canvi.click();
    await a.click();
    await b.click();
    await expect(a.locator('.rc-num')).toHaveText(left);
    await expect(b.locator('.rc-num')).toHaveText(right);
    // La pista torna a estar activa quan s'acaba l'animació.
    await expect(page.getByRole('button', { name: /^Pista/ })).toBeEnabled({ timeout: 15000 });
    await expect(canvi).toHaveAccessibleName(count ? 'Intercanvi lliure (en queda 1)' : 'Intercanvi lliure (en queden 0)');
  }
  expect(await page.evaluate(() => (window as unknown as { readsRC: number }).readsRC)).toBe(0);
  const despres = await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicrack:partida')!));
  expect(despres.grid).toEqual(abans.grid);
  expect(despres.rng).toEqual(abans.rng);
  expect(despres.movesLeft).toBe(abans.movesLeft);
  expect(despres.score).toBe(abans.score);
});

test('portada: les portes s’obren i desapareixen només en entrar a RemiCrack', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  const portada = page.getByTestId('rc-portada');
  await expect(portada).toBeAttached();
  await expect(portada).toHaveCSS('animation-duration', '3.2s');
  await expect(portada.locator('.rc-porta-esq')).toHaveCSS('animation-duration', '2.35s');
  await expect(page.locator('.rc-mapa-terra').first()).toBeAttached();
  await expect(portada).toHaveCount(0, { timeout: 5000 });
  // El botó gran batega contínuament; la fitxa del mapa és el punt d'entrada estable.
  await page.getByRole('button', { name: 'Nivell 1, el que toca' }).click();
  await page.getByRole('dialog', { name: /^Nivell 1 · / }).getByRole('button', { name: 'Juga', exact: true }).click();
  await page.getByRole('button', { name: 'Camí' }).click();
  await expect(portada).toHaveCount(0);
});

test('Supercrack i ajudes: el camí marca els nivells amb més números i les ajudes del mapa s’expliquen en tocar-les', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 4, fails: 0, level: 18, best: 0, recent: [] }));
    localStorage.setItem('remigi:remicrack:ajudes', JSON.stringify({ martell: 3, canvi: 1, moviments: 2, noves: 2, cadenes: 2, gift: '2026-12-08' }));
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  // Els nivells 15 i 20 són Supercrack: l'etiqueta i la pastilla diuen els números.
  await expect(page.getByRole('button', { name: /^Nivell 15, .*Supercrack: fitxes de l’1 al [456]$/ })).toHaveCount(1);
  await expect(page.getByRole('button', { name: /^Nivell 20, .*Supercrack: fitxes de l’1 al [456]$/ })).toHaveCount(1);
  await expect(page.getByRole('button', { name: /^Nivell 16, / })).not.toHaveAttribute('data-super', '');
  await expect(page.locator('.rc-node[data-super] .rc-node-super').first()).toHaveText(/^1–[456]$/);
  // Al mòbil, les ajudes de la barra de dalt obren el requadre.
  await page.getByRole('button', { name: /^Intercanvi lliure: en tens/ }).click();
  const info = page.getByRole('dialog', { name: 'Intercanvi lliure: com funciona' });
  await expect(info).toBeVisible();
  await expect(info).toContainText('Canvia dues peces veïnes');
  await expect(info).toContainText(/en tens \d/i);
  await info.getByRole('button', { name: 'Entesos' }).click();
  await expect(info).toBeHidden();
  // A l'ordinador, els cercles de la columna de l'esquerra.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('complementary', { name: 'Les teves ajudes' }).getByRole('button', { name: /^Cadenes potenciades: en tens/ }).click();
  const cadenes = page.getByRole('dialog', { name: 'Cadenes potenciades: com funciona' });
  await expect(cadenes).toContainText('val el doble');
  // Es tanca tocant fora.
  await page.mouse.click(20, 780);
  await expect(cadenes).toBeHidden();
  // La finestra d'un Supercrack ja superat ho diu.
  await page.getByRole('button', { name: /^Nivell 15, / }).click();
  await expect(page.getByText(/Nivell Supercrack/)).toBeVisible();
  await expect(page.getByText(/· fitxes de l’1 al [456]/)).toBeVisible();
});

test('els dos daus: en gris mentre queden nivells i, fets tots els oberts, un tauler a l’atzar que no compta per al camí', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-08T19:00:00') });
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 6, fails: 0, level: 15, best: 0, recent: [] }));
    localStorage.setItem('remigi:remicrack:dies', JSON.stringify({ start: '2026-12-07', base: 10, perDay: 5 }));
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  // Encara queda el nivell 15 (s'obren fins al 15 el segon dia): els daus, en gris.
  await expect(page.getByRole('button', { name: 'Tauler a l’atzar: quan hagis fet tots els nivells oberts' })).toBeDisabled();
  // Fets tots els oberts: els daus s'encenen.
  await page.evaluate(() => localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 6, fails: 0, level: 16, best: 0, recent: [] })));
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Torna demà: 5 nivells nous' })).toBeDisabled();
  const daus = page.getByRole('button', { name: 'Tauler a l’atzar', exact: true });
  await expect(daus).toBeEnabled();
  await daus.click();
  const finestra = page.getByRole('dialog', { name: /^Tauler a l’atzar · / });
  await expect(finestra).toBeVisible();
  await expect(finestra).toContainText('no compta per al camí; cada 3 guanyats, una ajuda (fins a 2 al dia)');
  // Encara no s'ha jugat cap partida amb faristol, però els daus ja mostren el format definitiu.
  expect(await page.evaluate(() => Number(localStorage.getItem('remigi:remicrack:faristol-partides') ?? 0))).toBe(0);
  await expect(finestra.locator('.rcn-faristol')).toHaveCount(0);
  await finestra.getByRole('button', { name: 'Juga' }).click();
  // Si hi ha elements nous, se'n passen les presentacions.
  for (let i = 0; i < 6; i++) {
    const seguent = page.locator('.rc-capa-presentacio button').first();
    if (!(await seguent.isVisible().catch(() => false))) break;
    await seguent.click();
  }
  await expect(page.locator('.rc-titol h2')).toHaveText(/^Tauler a l’atzar · /);
  const faristol = page.locator('.rc-faristol[data-net]');
  await expect(faristol).toBeVisible();
  await expect(faristol.getByRole('button', { name: /^Fitxa del faristol/ })).toHaveCount(3);
  await expect(page.locator('.rc-faristol-cap, .rc-faristol-text, .rc-entrada-faristol')).toHaveCount(0);
  await expect(page.locator('.remicrack[data-faristol="net"]')).toBeVisible();
  // De tornada al camí, el progrés no ha canviat.
  await page.getByRole('button', { name: 'Camí' }).first().click();
  const progres = await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:remicrack') ?? 'null'));
  expect(progres.level).toBe(16);
  // La partida a mitges es reprèn amb els daus.
  await page.getByRole('button', { name: 'Tauler a l’atzar', exact: true }).click();
  await expect(page.getByRole('dialog', { name: /^Tauler a l’atzar · / }).getByRole('button', { name: 'Continua' })).toBeVisible();
});

test('àlbum de postals: una per capítol acabat, amb el paisatge, i la del capítol d’ara per guanyar', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ step: 6, fails: 0, level: 34, best: 0, recent: [] }));
    localStorage.setItem('remigi:remicrack:estrelles', JSON.stringify({ 1: 3, 2: 2, 16: 1 }));
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  // Al mòbil, al quadre de dalt: dos capítols acabats, dues postals.
  await page.getByRole('button', { name: 'Àlbum de postals: 2' }).click();
  const album = page.getByRole('dialog', { name: 'Àlbum de postals' });
  await expect(album).toContainText('2 postals');
  await expect(album).toContainText('Capítol 3');
  await expect(album).toContainText('3/15');
  await expect(album.getByRole('button', { name: /^Postal del capítol \d+:/ })).toHaveCount(2);
  // Les postals es dibuixen amb el paisatge del capítol.
  await expect(album.locator('.rc-selfie-art[data-ready=true]').first()).toBeVisible();
  await album.getByRole('button', { name: /^Postal del capítol 1:/ }).click();
  await expect(album.locator('.rc-postal-gran')).toContainText('Capítol 1');
  await expect(album.locator('.rc-postal-gran')).toContainText('★ 5 / 45');
  await album.getByRole('button', { name: 'Gira la postal' }).click();
  await expect(album.locator('.rc-revers')).toContainText('La capsa del joc ha bolcat al prat');
  await album.getByRole('button', { name: 'Torna a la imatge' }).click();
  const download = page.waitForEvent('download');
  await album.getByRole('button', { name: 'Descarrega' }).click();
  expect((await download).suggestedFilename()).toBe('RemiCrack-1.jpg');
  await album.getByRole('button', { name: 'Totes les postals' }).click();
  await album.getByRole('button', { name: 'Tanca' }).click();
  await expect(album).toBeHidden();
  // A l'ordinador, a la columna del camí.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('complementary', { name: 'El teu camí' }).getByRole('button', { name: /Àlbum de postals/ }).click();
  await expect(page.getByRole('dialog', { name: 'Àlbum de postals' })).toBeVisible();
});

test('lectura contextual: només durant la pressió i sense indicar cap jugada', async ({ page }) => {
  await page.goto('./');
  await obre(page);
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  const tile = page.locator('.remicrack-cel > .rc-fitxa[data-n="2"]:has(.rc-num)').first();
  const color = await tile.evaluate(el => [...el.classList].find(c => /^rc-(red|blue|orange|black)$/.test(c)));
  const box = (await tile.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const lit = page.locator('.remicrack-cel.rc-afi');
  await expect(lit.first()).toBeVisible();
  await expect(page.locator('.rc-atenuada').first()).toBeVisible();
  await expect(page.locator('.rc-atenuada > .rc-fitxa[data-n="2"], .rc-atenuada > .rc-fitxa.' + color + ':has(.rc-num)')).toHaveCount(0);
  await expect(page.locator('.rc-afi > .rc-fitxa:not([data-n="2"]):not(.' + color + ')')).toHaveCount(0);
  await expect(page.locator('.remicrack-cel.pista')).toHaveCount(0);
  await page.mouse.up();
  await expect(page.locator('.rc-afi, .rc-atenuada')).toHaveCount(0);
  await expect(page.locator('.remicrack-cel.triada')).toHaveCount(1);
});

test('dos tocs ràpids inicien un sol intercanvi sense activar el ressaltat llarg', async ({ page }) => {
  await page.goto('./');
  await obre(page);
  await page.getByRole('button', { name: 'Juga', exact: true }).click();
  await page.getByRole('button', { name: /^Pista \(/ }).click();
  const cells = page.locator('.remicrack-cel.pista');
  await expect(cells).toHaveCount(2);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => {
    const grid = document.querySelector<HTMLElement>('.remicrack-tauler')!;
    const observer = new MutationObserver(() => {
      if (grid.querySelector('.rc-afi, .rc-atenuada')) grid.dataset.highlighted = 'yes';
      if (grid.querySelectorAll('.mou, .xoca').length === 2) {
        grid.dataset.started = 'yes';
        observer.disconnect();
      }
    });
    observer.observe(grid, { attributes: true, attributeFilter: ['class'], subtree: true });
  });
  const targets = await cells.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
  for (const t of targets) await page.mouse.click(t.x + t.width / 2, t.y + t.height / 2);
  const grid = page.locator('.remicrack-tauler');
  await expect(grid).toHaveAttribute('data-started', 'yes');
  await expect(grid).not.toHaveAttribute('data-highlighted', 'yes');
  await expect(page.locator('[data-moviments]')).toHaveAttribute('data-moviments', '19');
});

test('selfies antigues, color fix i últim cofre del capítol', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('remigi:remicrack', JSON.stringify({ level: 61 }));
    localStorage.setItem('remigi:remicrack:avatar', 'blau');
    localStorage.setItem('remigi:remicrack:selfies', JSON.stringify({ 4: null }));
    localStorage.setItem('remigi:remicrack:cofres', JSON.stringify([9, 10]));
  });
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  const welcome = page.locator('.rc-selfie-welcome');
  await expect(welcome.locator('canvas[data-color=blau][data-ready=true]')).toHaveCount(3);
  await welcome.getByRole('button', { name: 'Les selfies del Remi' }).click();
  await page.getByRole('button', { name: /Selfie en curs del capítol 4:/ }).click();
  await expect(page.locator('.rc-postal-gran')).toContainText('550 / 600');
  await page.getByRole('button', { name: /Obre el cofre del nivell/ }).click();
  await expect(page.locator('.rc-pixels')).toContainText('Selfie completa!');
  await page.evaluate(() => localStorage.setItem('remigi:remicrack:avatar', 'negre'));
  await page.reload();
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await page.getByRole('button', { name: /Àlbum de postals/ }).first().click();
  await page.getByRole('button', { name: /Postal del capítol 4:/ }).click();
  await expect(page.locator('.rc-gira .rc-selfie-art')).toHaveAttribute('data-color', 'blau');
});
