import { expect, test, type Page } from '@playwright/test';
import levels from '../src/remipiles/levels';
import { apply, canMove, decode, moves, solved, type Move, type Piles } from '../src/remipiles/puzzle';

const boards = levels.map(([piles, path]) => ({ piles: decode(piles), path: path.match(/../g)!.map(m => [Number(m[0]), Number(m[1])] as Move) }));
const pile = (page: Page, i: number) => page.locator('.rj [data-pile="' + i + '"]');
const read = (page: Page) => page.locator('.rj-pile').evaluateAll(all => all.map(p => p.querySelectorAll('.rj-tile').length));
const sizes = (piles: Piles) => piles.map(p => p.length);

function solvedUntil(level: number) {
  if (localStorage.getItem('remigi:remipiles:progres:v1')) return;
  const best = Object.fromEntries(Array.from({ length: level }, (_, i) =>
    [i, { day: '2026-12-20', level: i, seconds: 9, hints: 0, tiles: 8 }]));
  localStorage.setItem('remigi:remipiles:progres:v1', JSON.stringify({ best, days: [], recent: [], current: level }));
}

async function solve(page: Page, level: number) {
  let { piles } = boards[level];
  for (const move of boards[level].path) {
    await pile(page, move[0]).click();
    await pile(page, move[1]).click();
    piles = apply(piles, move);
    await expect.poll(() => read(page)).toEqual(sizes(piles));
  }
}

test('endreça les piles, enllaça amb el següent repte i només puntua al perfil', async ({ page }) => {
  await page.goto('./');
  await page.locator('.home-more summary').click();
  await page.locator('.home-more').getByRole('button', { name: 'RemiPiles' }).click();
  await expect(page.locator('.rj-stacks')).toBeVisible();
  await solve(page, 0);
  const win = page.getByRole('dialog', { name: 'Tot endreçat!' });
  await expect(win.getByRole('img', { name: '3 estrelles de 3' })).toBeVisible();
  await win.getByRole('button', { name: 'Nivell 2' }).click();
  await expect(page.locator('.mj-level')).toContainText('Nivell 2');
  await solve(page, 1);
  await win.getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-piles')).toContainText('2 de 120');
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.locator('.journey-games summary').filter({ hasText: 'RemiPiles' })).toContainText('2 de 120 resolts');
  await page.goto('./remipiles/');
  await expect(page.locator('.mj-level')).toContainText('Nivell 3');
});

test('s’hi pot jugar arrossegant i amb el teclat', async ({ page }) => {
  await page.goto('./remipiles/');
  await expect(page.locator('.rj-stacks')).toBeVisible();
  for (const [i, [from, to]] of boards[0].path.entries()) {
    if (i % 2) {
      await pile(page, from).focus();
      await page.keyboard.press('Enter');
      await pile(page, to).focus();
      await page.keyboard.press('Enter');
    } else await pile(page, from).dragTo(pile(page, to));
  }
  await expect(page.getByRole('dialog', { name: 'Tot endreçat!' })).toBeVisible();
});

test('rebutja els moviments que no lliguen, desa la partida i permet desfer', async ({ page }) => {
  await page.addInitScript(solvedUntil, 22);
  await page.goto('./remipiles/');
  await expect(page.locator('.mj-level')).toContainText('Nivell 23');
  const { piles, path } = boards[22];
  await pile(page, 0).click();
  await pile(page, 1).click();
  await expect(page.locator('.rj-message')).toContainText('plena');
  expect(await read(page)).toEqual(sizes(piles));
  await pile(page, path[0][0]).click();
  await pile(page, path[0][1]).click();
  const next = apply(piles, path[0]);
  await expect.poll(() => read(page)).toEqual(sizes(next));
  const illegal = next.flatMap((_, a) => next.map((_, b) => [a, b] as Move))
    .find(([a, b]) => a !== b && next[a].length && next[b].length && next[b].length < 4 && !canMove(next, a, b))!;
  await pile(page, illegal[0]).click();
  await pile(page, illegal[1]).click();
  await expect(page.locator('.rj-message')).toContainText('no lliga');
  await page.reload();
  await expect.poll(() => read(page)).toEqual(sizes(next));
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect.poll(() => read(page)).toEqual(sizes(piles));
});

test('seguint les pistes sempre s’acaba, també des d’una posició dolenta', async ({ page }) => {
  test.slow();
  await page.addInitScript(solvedUntil, 32);
  await page.goto('./remipiles/');
  await expect(page.locator('.rj-stacks')).toBeVisible();
  let { piles } = boards[32];
  for (let i = 0; i < 6; i++) {
    const [move] = moves(piles).slice(-1);
    if (!move) break;
    await pile(page, move[0]).click();
    await pile(page, move[1]).click();
    piles = apply(piles, move);
  }
  expect(solved(piles)).toBe(false);
  const win = page.locator('.mj-win');
  for (let i = 0; i < 120 && !await win.isVisible(); i++) {
    const button = page.getByRole('button', { name: 'Pista' });
    if (!await button.isEnabled()) break;
    await button.click();
    const source = page.locator('.rj-pile:has(.rj-tile[data-tip])');
    if (!await source.count()) continue;
    const target = page.locator('.rj-pile[data-tip]');
    const [a, b] = [await source.getAttribute('data-pile'), await target.getAttribute('data-pile')];
    await pile(page, Number(a)).click();
    // La pila assenyalada batega sempre: no cal esperar que s’aturi.
    await pile(page, Number(b)).click({ force: true });
  }
  await expect(win).toBeVisible();
  await expect(win.getByRole('img', { name: /^[12] estrell/ })).toBeVisible();
});

test('el gest tàctil mou les fitxes sense desplaçar la pàgina', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Només en pantalles tàctils');
  await page.goto('./remipiles/');
  await expect(page.locator('.rj-stacks')).toBeVisible();
  const client = await page.context().newCDPSession(page);
  const center = async (i: number) => {
    const box = (await pile(page, i).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  for (const [i, [from, to]] of boards[0].path.entries()) {
    if (i % 2) {
      await pile(page, from).tap();
      await pile(page, to).tap();
      continue;
    }
    const a = await center(from), b = await center(to);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
    for (const t of [.3, .7, 1]) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }] });
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  await expect(page.getByRole('dialog', { name: 'Tot endreçat!' })).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

// Repartits en blocs perquè es puguin resoldre en paral·lel. Els clics sense coordenades equivalen al teclat.
for (let first = 0; first < boards.length; first += 20) {
  test(`els reptes del ${first + 1} al ${first + 20} es poden completar al navegador`, async ({ page }) => {
    test.slow();
    await page.addInitScript(solvedUntil, first);
    await page.goto('./remipiles/');
    for (let i = first; i < first + 20; i++) {
      await expect(page.locator('.mj-level')).toContainText('Nivell ' + (i + 1) + ' ');
      await page.evaluate(async cells => {
        for (const x of cells) {
          document.querySelector<HTMLButtonElement>('.rj [data-pile="' + x + '"]')!.click();
          await new Promise(resolve => setTimeout(resolve));
        }
      }, boards[i].path.flat());
      const win = page.locator('.mj-win');
      await expect(win).toBeVisible();
      if (i + 1 < boards.length) await win.locator('.mj-primary').click();
      else await expect(win).toContainText('Has resolt els 120 nivells!');
    }
  });
}

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 800]]) {
  test(`les deu piles hi caben a ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(solvedUntil, 100);
    await page.goto('./remipiles/');
    await expect(page.locator('.rj-pile')).toHaveCount(10);
    const board = (await page.locator('.rj-board').boundingBox())!;
    for (const target of await page.locator('.rj-board, .rj > .mj-tools, .rj-pile, .rj-pile .rj-tile').all()) {
      const box = (await target.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
    // Cap fitxa no surt de la seva pila.
    const spill = await page.locator('.rj-pile').evaluateAll(all => all.some(p => {
      const box = p.getBoundingClientRect();
      return [...p.querySelectorAll('.rj-tile')].some(t => t.getBoundingClientRect().top < box.top);
    }));
    expect(spill).toBe(false);
    expect(board.height).toBeGreaterThan(180);
  });
}
