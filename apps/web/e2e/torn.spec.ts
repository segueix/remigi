import { expect, test } from '@playwright/test';
import {
  avanca,
  entraAlJocLliure,
  entraAmbPartida,
  f,
  obreMenu,
} from './ajudants';

/**
 * El torn del jugador: el faristol que es col·loca a mà, el botó únic
 * d'avançar, el rellotge de la taula i què passa quan s'acaba el temps.
 */

/**
 * Les fitxes del faristol, en l'ordre en què es veuen. El parèntesi del nom
 * («acabada de robar») no hi entra: aquí es mira l'ordre, no les marques.
 */
const etiquetes = (page: import('@playwright/test').Page) =>
  page
    .locator('.rack .tile')
    .evaluateAll((tiles) =>
      tiles.map((tile) => (tile.getAttribute('aria-label') ?? '').replace(/ \(.*\)$/, '')),
    );

test.describe('el faristol es col·loca a mà', () => {
  const ma = [f('red', 1), f('blue', 2), f('black', 3), f('orange', 4), f('red', 5)];

  test('tocar una fitxa i després una altra la deixa just abans', async ({ page }) => {
    await entraAmbPartida(page, { rack: ma, haObert: true });
    expect(await etiquetes(page)).toEqual(['1 vermell', '2 blau', '3 negre', '4 groc', '5 vermell']);

    // La primera se'n va a davant de la quarta.
    await page.locator('.rack .tile[aria-label="1 vermell"]').click();
    await page.locator('.rack .tile[aria-label="4 groc"]').click();
    expect(await etiquetes(page)).toEqual(['2 blau', '3 negre', '1 vermell', '4 groc', '5 vermell']);

    // I no s'ha mogut res més: la fitxa continua sent teva, no ha baixat.
    await expect(page.locator('.board .meld')).toHaveCount(0);
    await expect(page.locator('.rack .tile')).toHaveCount(5);
  });

  test('l’ordre es manté quan acaba el torn i quan es continua la partida', async ({ page }) => {
    await entraAmbPartida(page, { rack: ma, haObert: true });
    await page.locator('.rack .tile[aria-label="5 vermell"]').click();
    await page.locator('.rack .tile[aria-label="1 vermell"]').click();
    const ordre = await etiquetes(page);
    expect(ordre[0]).toBe('5 vermell');

    // Avançar roba i passa el torn; en tornar, el faristol continua igual
    // (amb la fitxa robada al final, que és on se la busca).
    await avanca(page).click();
    await expect(page.locator('.turn-line')).toContainText('et toca a tu');
    const després = await etiquetes(page);
    expect(després.slice(0, ordre.length)).toEqual(ordre);
    await expect(page.locator('.rack .tile.drawn').last()).toBeVisible();

    // I sobreviu a tancar la pestanya: va desat amb la partida.
    await page.reload();
    await entraAlJocLliure(page);
    expect(await etiquetes(page)).toEqual(després);
  });

  test('una fitxa nova entra al seu lloc si el faristol està ordenat', async ({ page }) => {
    await entraAmbPartida(page, {
      rack: [f('black', 9), f('red', 2), f('blue', 5), f('red', 7)],
      sac: [f('orange', 6)],
      haObert: true,
    });

    await page.getByRole('button', { name: 'per número' }).click();
    expect(await etiquetes(page)).toEqual(['2 vermell', '5 blau', '7 vermell', '9 negre']);

    await avanca(page).click();
    await expect(page.locator('.turn-line')).toContainText('et toca a tu');

    expect(await etiquetes(page)).toEqual([
      '2 vermell',
      '5 blau',
      '6 groc',
      '7 vermell',
      '9 negre',
    ]);
    await expect(page.locator('.rack .tile.drawn[aria-label^="6 groc"]')).toHaveCount(1);
  });

  test('ordenat per color, la nova va al seu color i no salta a números', async ({ page }) => {
    await entraAmbPartida(page, {
      // Aquest ordre és ambigu: per color i per número dona exactament igual.
      rack: [f('black', 9), f('red', 2), f('blue', 5)],
      sac: [f('orange', 6)],
      haObert: true,
    });

    await page.getByRole('button', { name: 'per color' }).click();
    expect(await etiquetes(page)).toEqual(['2 vermell', '5 blau', '9 negre']);

    await avanca(page).click();
    await expect(page.locator('.turn-line')).toContainText('et toca a tu');

    // El 6 groc pertany al bloc groc, no entre el 5 i el 9 per valor.
    expect(await etiquetes(page)).toEqual(['2 vermell', '5 blau', '9 negre', '6 groc']);
    await expect(page.locator('.rack .tile.drawn[aria-label^="6 groc"]')).toHaveCount(1);
  });

  test('l’ordre automàtic es pot continuar retocant a mà', async ({ page }) => {
    await entraAmbPartida(page, {
      rack: [f('black', 9), f('red', 2), f('blue', 5), f('red', 7)],
      haObert: true,
    });

    await page.getByRole('button', { name: 'per número' }).click();
    expect(await etiquetes(page)).toEqual(['2 vermell', '5 blau', '7 vermell', '9 negre']);

    await page.getByRole('button', { name: 'per color' }).click();
    expect(await etiquetes(page)).toEqual(['2 vermell', '7 vermell', '5 blau', '9 negre']);

    // I després d'ordenar es continua col·locant a mà des d'on ha quedat.
    await page.locator('.rack .tile[aria-label="9 negre"]').click();
    await page.locator('.rack .tile[aria-label="2 vermell"]').click();
    expect(await etiquetes(page)).toEqual(['9 negre', '2 vermell', '7 vermell', '5 blau']);
  });

  test('arrossegar una fitxa dins del faristol la deixa on la deixes', async ({ page }) => {
    await entraAmbPartida(page, { rack: ma, haObert: true });
    const origen = page.locator('.rack .tile[aria-label="1 vermell"]');
    const desti = page.locator('.rack .tile[aria-label="3 negre"]');
    const a = (await origen.boundingBox())!;
    const b = (await desti.boundingBox())!;

    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    // Per la meitat dreta de la tercera: la fitxa hi ha d'entrar just després.
    await page.mouse.move(b.x + b.width - 2, b.y + b.height / 2, { steps: 10 });
    await expect(page.locator('.rack-lloc.cau-abans, .rack-lloc.cau-despres')).toHaveCount(1);
    await page.mouse.up();

    expect(await etiquetes(page)).toEqual(['2 blau', '3 negre', '1 vermell', '4 groc', '5 vermell']);
  });
});

test.describe('doble toc per jugar ràpid', () => {
  test('la fitxa no es desplaça després del primer toc en pantalla tàctil', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'el problema només afecta pantalles tàctils');

    await entraAmbPartida(page, {
      board: [[f('red', 5), f('blue', 5), f('black', 5)]],
      rack: [f('orange', 5)],
      haObert: true,
    });

    const quart = page.locator('.rack .tile[aria-label="5 groc"]');

    // Playwright pot desplaçar lleugerament la pàgina quan fa tap() per posar
    // l'objectiu dins de la zona visible. Ho fem abans de mesurar perquè la
    // prova comprovi el moviment causat pel primer toc, no l'auto-scroll del
    // propi Playwright.
    await quart.scrollIntoViewIfNeeded();
    const abans = (await quart.boundingBox())!;
    await quart.tap();
    const despres = (await quart.boundingBox())!;

    // Un píxel pot variar per l'arrodoniment subpíxel del navegador.
    // El desplaçament real que trencava el doble toc era de 2 px o més.
    expect(Math.abs(despres.y - abans.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(despres.x - abans.x)).toBeLessThanOrEqual(1);
  });

  test('afegeix el quart 5 al grup encara amb una pausa humana entre tocs', async ({ page, isMobile }) => {
    await entraAmbPartida(page, {
      board: [[f('red', 5), f('blue', 5), f('black', 5)]],
      rack: [f('orange', 5)],
      haObert: true,
    });

    const quart = page.locator('.rack .tile[aria-label="5 groc"]');
    if (isMobile) await quart.tap();
    else await quart.click();

    // 450 ms feia fallar el límit antic de 360 ms, tot i ser un doble toc
    // perfectament natural sobre una pantalla tàctil.
    await page.waitForTimeout(450);

    if (isMobile) await quart.tap();
    else await quart.click();

    await expect(page.locator('.board .meld')).toHaveCount(1);
    await expect(page.locator('.board .meld .tile')).toHaveCount(4);
    await expect(page.locator('.rack .tile')).toHaveCount(0);
  });
});

// Gestos natius a coordenades fixes: sense que Locator torni a buscar la fitxa
// entre els dos tocs. CDP genera pointer/touch i els clicks del navegador.
test.describe('gestos reals de doble toc', () => {
  async function input(page: import('@playwright/test').Page, mobile: boolean) {
    const cdp = mobile ? await page.context().newCDPSession(page) : null;
    return async (x: number, y: number, hold = 45, move = 0) => {
      if (cdp) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await page.waitForTimeout(hold);
        if (move) await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove', touchPoints: [{ x: x + move, y }],
        });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.waitForTimeout(hold);
        if (move) await page.mouse.move(x + move, y, { steps: 3 });
        await page.mouse.up();
      }
    };
  }

  async function center(tile: import('@playwright/test').Locator) {
    await tile.scrollIntoViewIfNeeded();
    const box = (await tile.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }

  for (const interval of [90, 450, 550]) {
    test(`quart 5 amb interval ${interval} ms i desviació del dit`, async ({ page, isMobile }) => {
      await entraAmbPartida(page, {
        board: [[f('red', 5), f('blue', 5), f('black', 5)]],
        rack: [f('orange', 5)], haObert: true,
      });
      const tap = await input(page, isMobile);
      const { x, y } = await center(page.locator('.rack .tile'));
      await tap(x, y);
      await expect(page.locator('.rack .tile')).toHaveAttribute('aria-pressed', 'true');
      await page.waitForTimeout(interval);
      await tap(x + 4, y + 3);
      await expect(page.locator('.board .meld')).toHaveCount(1);
      await expect(page.locator('.board .tile')).toHaveCount(4);
      await expect(page.locator('.rack .tile')).toHaveCount(0);
    });
  }

  test('jugada nova i escala amb dobles tocs successius', async ({ page, isMobile }) => {
    await entraAmbPartida(page, {
      rack: [f('red', 1), f('red', 2), f('red', 3)], haObert: true,
    });
    const tap = await input(page, isMobile);
    for (let value = 1; value <= 3; value++) {
      const { x, y } = await center(page.locator('.rack .tile').first());
      await tap(x, y);
      await page.waitForTimeout(100);
      await tap(x + 3, y);
      await expect(page.locator('.board .meld')).toHaveCount(1);
      await expect(page.locator('.board .tile')).toHaveCount(value);
    }
  });

  test('prioritza la jugada que s’està construint abans d’una jugada antiga compatible', async ({ page, isMobile }) => {
    await entraAmbPartida(page, {
      board: [[f('red', 7), f('red', 8), f('red', 9)]],
      rack: [f('red', 5), f('red', 6)],
      haObert: true,
    });
    const tap = await input(page, isMobile);

    // El 5 no encaixa a 7-8-9: el doble toc enceta una jugada nova.
    let pos = await center(page.locator('.rack .tile[aria-label="5 vermell"]'));
    await tap(pos.x, pos.y);
    await page.waitForTimeout(100);
    await tap(pos.x + 3, pos.y);
    await expect(page.locator('.board .meld')).toHaveCount(2);

    // El 6 podria completar 6-7-8-9, però ha de continuar primer el 5 iniciat.
    pos = await center(page.locator('.rack .tile[aria-label="6 vermell"]'));
    await tap(pos.x, pos.y);
    await page.waitForTimeout(100);
    await tap(pos.x + 3, pos.y);

    await expect(page.locator('.board .meld').nth(0).locator('.tile')).toHaveCount(3);
    await expect(page.locator('.board .meld').nth(1).locator('.tile')).toHaveCount(2);
    await expect(page.locator('.board .meld').nth(1)).toContainText('5');
    await expect(page.locator('.board .meld').nth(1)).toContainText('6');
    await expect(page.locator('.rack .tile')).toHaveCount(0);
  });

  test('un drag entre dos tocs anul·la el doble toc pendent', async ({ page, isMobile }) => {
    await entraAmbPartida(page, {
      board: [[f('red', 5), f('blue', 5), f('black', 5)]],
      rack: [f('orange', 5)], haObert: true,
    });
    const tap = await input(page, isMobile);
    const { x, y } = await center(page.locator('.rack .tile'));
    await tap(x, y);
    // Mantenir 230 ms activa el drag tàctil de 180 ms; el ratolí es mou 8 px.
    await tap(x, y, 230, 8);
    await tap(x, y);
    await expect(page.locator('.rack .tile')).toHaveCount(1);
    await expect(page.locator('.rack .tile')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.board .tile')).toHaveCount(3);
  });

  test('el doble toc a la taula ajunta la fitxa amb la darrera que s’ha baixat', async ({ page, isMobile }) => {
    await entraAmbPartida(page, {
      board: [[f('red', 2), f('red', 3), f('red', 4), f('red', 5)]],
      rack: [f('red', 7), f('blue', 5)],
      haObert: true,
    });

    const nova = page.getByRole('button', { name: '+ Jugada nova', exact: true });
    for (const label of ['7 vermell', '5 blau']) {
      await page.locator(`.rack .tile[aria-label="${label}"]`).click();
      await nova.click();
    }

    const tap = await input(page, isMobile);
    const { x, y } = await center(page.locator('.board .tile[aria-label="5 vermell"]'));
    await tap(x, y);
    await tap(x, y);

    const melds = page.locator('.board .meld');
    await expect(melds.nth(0).locator('.tile')).toHaveCount(3);
    await expect(melds.nth(1).locator('.tile')).toHaveCount(1);
    await expect(melds.nth(2).locator('.tile')).toHaveCount(2);
    await expect(melds.nth(2).locator('[aria-label="5 vermell"]')).toBeVisible();
  });

  test('un lliscament no selecciona ni completa un doble toc', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'gest de scroll tàctil');
    await entraAmbPartida(page, { rack: [f('red', 1)], haObert: true });
    const tap = await input(page, true);
    const { x, y } = await center(page.locator('.rack .tile'));
    await tap(x, y);
    await tap(x, y, 30, 24);
    await tap(x, y);
    await expect(page.locator('.rack .tile')).toHaveCount(1);
    await expect(page.locator('.board .tile')).toHaveCount(0);
  });
});

test.describe('el rellotge del torn', () => {
  test('es veu a la taula i el menú en canvia la durada', async ({ page }) => {
    await entraAmbPartida(page, { rack: [f('red', 1), f('blue', 2)], temps: '120' });

    const rellotge = page.locator('.rellotge-torn');
    await expect(rellotge).toBeVisible();
    // Compta enrere de debò.
    await expect.poll(async () => Number(await rellotge.innerText())).toBeLessThan(120);

    await obreMenu(page);
    await page.getByRole('button', { name: '30 s' }).click();
    await page.locator('.menu-fons').click({ position: { x: 5, y: 5 } });
    await expect.poll(async () => Number(await rellotge.innerText())).toBeLessThanOrEqual(30);

    // I sense límit no hi ha rellotge que valgui.
    await obreMenu(page);
    await page.getByRole('button', { name: 'sense límit' }).click();
    await page.locator('.menu-fons').click({ position: { x: 5, y: 5 } });
    await expect(rellotge).toHaveCount(0);
  });

  test('quan s’acaba el temps, es desfà el que no has validat i robes', async ({ page }) => {
    await entraAmbPartida(page, {
      rack: [f('red', 12), f('blue', 12), f('black', 12)],
      haObert: true,
      temps: '5',
    });

    // Una fitxa a la taula, sense acabar la jugada.
    await page.locator('.rack .tile[aria-label="12 vermell"]').click();
    await page.getByRole('button', { name: '+ Jugada nova' }).click();
    await expect(page.locator('.board .meld .tile')).toHaveCount(1);
    await expect(page.locator('.rack .tile')).toHaveCount(2);

    // S'acaba el temps: la taula queda com estava i tens una fitxa més.
    await expect(page.locator('.avis-temps')).toContainText('S’ha acabat el temps', {
      timeout: 15_000,
    });
    await expect(page.locator('.board .meld')).toHaveCount(0);
    await expect(page.locator('.rack .tile')).toHaveCount(4);
    await expect(page.locator('.rack .tile.drawn')).toHaveCount(1);
  });
});

test.describe('la taula plena', () => {
  test('les fitxes només s’empetiteixen quan ja no hi caben', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'a l’ordinador la taula té lloc de sobres i no s’encongeix mai');

    /*
     * Nou jugades de tres fitxes: en un mòbil vertical encara hi caben totes
     * de mida natural, i encongir-les aquí només faria el joc més petit del
     * compte. En baixar-n'hi més, la taula ja no dona de si i les fitxes es
     * fan un pèl més petites perquè no en quedi cap fora de la vista.
     */
    const taula = page.locator('.board');
    const desborda = () =>
      taula.evaluate((el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
    const midaFitxa = async () => (await taula.locator('.tile').first().boundingBox())!.width;

    const jugades = [];
    for (const color of ['red', 'blue', 'black']) {
      for (const desde of [1, 5, 9]) {
        jugades.push([f(color, desde, 'b'), f(color, desde + 1, 'b'), f(color, desde + 2, 'b')]);
      }
    }
    const ma = [1, 2, 3, 4].map((v) => f('orange', v));
    await entraAmbPartida(page, { rack: ma, board: jugades, haObert: true });
    await expect(taula.locator('.tile')).toHaveCount(27);

    const gran = await midaFitxa();
    expect(await desborda()).toBe(false);

    // Quatre fitxes més, cadascuna en una jugada nova: ara ja no hi caben.
    for (const fitxa of ma) {
      await page.locator(`.rack .tile[aria-label="${fitxa.value} groc"]`).first().click();
      await page.getByRole('button', { name: '+ Jugada nova' }).click();
    }
    await expect(taula.locator('.tile')).toHaveCount(31);

    const petita = await midaFitxa();
    expect(petita).toBeLessThan(gran);
    // Encongides just el que calia, i continuen essent fitxes que es llegeixen:
    // mai per sota de dos terços de la mida natural.
    expect(petita).toBeGreaterThan(gran * 0.66);
    /*
     * Les quatre fitxes soles no són jugades vàlides. L'avís ja no es pinta sota
     * la taula (hi prenia lloc, i amb la taula plena tapava fitxes): en voler
     * enviar surt la «i» vermella al feltre, i el text només s'obre si la toques. Per tant, la
     * taula no desborda ni amb l'avís ni sense.
     */
    await expect(page.getByRole('button', { name: /Hi ha jugades que no valen/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Acabar jugada' }).click();
    await expect(page.getByRole('button', { name: /Hi ha jugades que no valen/ })).toBeVisible();
    await expect(page.locator('.hint')).toHaveCount(0);
    await expect(page.locator('.norma-globus')).toHaveCount(0);
    expect(await desborda()).toBe(false);

    // Tornar una fitxa al faristol no torna a fer créixer les fitxes de seguida:
    // la mida es queda quieta mentre es juga.
    await page.locator('.board .tile[aria-label="4 groc"]').click();
    await page.getByRole('button', { name: 'Torna la fitxa al faristol' }).click();
    await expect(taula.locator('.tile')).toHaveCount(30);
    expect(await midaFitxa()).toBe(petita);
  });
});
