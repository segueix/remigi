import { expect, test } from '@playwright/test';
import winds from '../src/remivent/levels';
import { decode, search } from '../src/remivent/puzzle';
import { circuitIds, circuits } from '../src/series/store';
import { DICE_BOARDS, LEVELS, type DiceGame } from '../src/series/progress';
import { leaveBoards, openLevel, playNext, reachLevel, rollDice, startLevel } from './nivells';

// El que és igual a tots els jocs. Cada joc prova els seus taulers al seu fitxer.

const path = (game: string) => './' + (game === 'remicrackdia' ? 'remicrack-del-dia' : game) + '/';

for (const game of circuitIds) {
  test(circuits[game].name + ' · el mapa s’obre en entrar, amb 140 nivells i decorat del joc', async ({ page }) => {
    await reachLevel(page, game, 27);
    await page.goto(path(game));
    const map = page.getByRole('dialog', { name: circuits[game].name, exact: true });
    await expect(map).toBeVisible();
    await expect(map.locator('.mj-step')).toHaveCount(LEVELS);
    await expect(map.locator('[data-state="done"]')).toHaveCount(27);
    await expect(map.locator('.mj-map-foot')).toContainText('27 de 140 nivells fets');
    // El que toca és a la vista. Els següents encara no es poden obrir.
    const now = map.getByRole('button', { name: 'Nivell 28, el que toca' });
    await expect(now).toBeInViewport({ ratio: 1 });
    await expect(now).toBeEnabled();
    await expect(map.getByRole('button', { name: 'Nivell 29, tancat' })).toBeDisabled();
    // Cada filera té una escena, i el mapa no es desplaça de costat.
    await expect(map.locator('.mj-scene')).toHaveCount(23);
    expect(await map.locator('.mj-scene').evaluateAll(all => all.filter(s => !s.childElementCount).length)).toBe(0);
    expect(await map.locator('.mj-road').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    expect(await map.locator('.mj-road').evaluate(el => el.scrollHeight - el.clientHeight)).toBeGreaterThan(500);
    await map.getByRole('button', { name: 'Juga el 28' }).click();
    await expect(map).toBeHidden();
    await expect(page.locator('.mj-level')).toHaveText('Nivell 28');
    // Els fets es poden repetir des del mapa.
    await openLevel(page, 5);
    await expect(page.locator('.mj-level')).toHaveText('Nivell 5');
    await page.getByRole('button', { name: 'Nivell 5, obre el mapa' }).click();
    await map.getByRole('button', { name: 'Torna a l’inici' }).click();
    await expect(page.locator('.home-summary')).toBeVisible();
  });
}

test('qui ja feia els 120 nivells d’abans continua pel que li tocava', async ({ page }) => {
  await page.addInitScript(() => {
    const best = Object.fromEntries([0, 1, 2, 5].map(level => [level, { day: '2026-12-20', level, seconds: 9, hints: 0, tiles: 6 }]));
    localStorage.setItem('remigi:remivent:progres:v1', JSON.stringify({ best, days: ['2026-12-20'], recent: [], current: 6, started: true }));
    localStorage.setItem('remigi:remivent:v1', JSON.stringify({ sound: false, plays: {} }));
  });
  await page.goto(path('remivent'));
  await expect(page.locator('.mj-map-foot')).toContainText('4 de 140 nivells fets');
  await playNext(page);
  await expect(page.locator('.mj-level')).toHaveText('Nivell 5');
  await expect(page.getByRole('button', { name: 'Activa el so' })).toBeVisible();
});

test('el mapa hi cap en pantalles petites i apaïsades', async ({ page }) => {
  await reachLevel(page, 'remicodi', 64);
  await page.goto(path('remicodi'));
  const map = page.locator('.mj-map');
  await expect(map).toBeVisible();
  for (const [width, height] of [[320, 568], [390, 844], [740, 360], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    for (const part of ['.mj-map-top', '.mj-today', '.mj-play']) await expect(map.locator(part)).toBeInViewport({ ratio: .99 });
    expect(await map.locator('.mj-road').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    await map.getByRole('button', { name: 'Vés a on ets' }).click();
    await expect(map.locator('[data-state="now"]')).toBeInViewport({ ratio: .99 });
  }
});

const dice: [DiceGame, string][] = [['remidoku', '.rd-tauler'], ['remiquatre', '.rq-board'], ['remiglific', '.rg-unica .board'], ['remicolles', '.rj-board']];

test('els daus són iguals als quatre jocs, liles, i no hi ha cap nivell', async ({ page }) => {
  const looks: object[] = [];
  for (const [game, board] of dice) {
    await page.goto(path(game));
    await expect(page.locator(board)).toBeVisible();
    await expect(page.locator('.mj-map, .mj-list')).toHaveCount(0);
    await expect(page.locator('.mj-info')).not.toContainText('Nivell');
    const button = page.locator('.mj-info').getByRole('button', { name: 'Partida a l’atzar' });
    await expect(button).toBeInViewport({ ratio: .99 });
    looks.push(await button.evaluate(el => {
      const { width, height } = el.getBoundingClientRect(), { background, borderRadius, color, boxShadow } = getComputedStyle(el);
      return { width: Math.round(width), height: Math.round(height), background, borderRadius, color, boxShadow, icon: el.innerHTML };
    }));
    await rollDice(page, game);
    await expect(page.locator(board)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Una altra partida a l’atzar' })).toBeVisible();
  }
  for (const look of looks.slice(1)) expect(look).toEqual(looks[0]);
});

test('els daus no repeteixen cap tauler mentre en quedin per fer', async ({ page }) => {
  await leaveBoards(page, 'remiquatre', [7, 77, DICE_BOARDS - 1]);
  await page.goto(path('remiquatre'));
  const seen = new Set<number>();
  for (let i = 0; i < 6; i++) {
    const id = await rollDice(page, 'remiquatre');
    expect([7, 77, DICE_BOARDS - 1]).toContain(id);
    seen.add(id);
  }
  expect(seen.size).toBeGreaterThan(1);
});

test('en fer una fita de deu, la finestra ho diu i el mapa avança', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startLevel(page, 'remivent', 9);
  const win = page.locator('.mj-win');
  for (const wind of search(decode(winds[9]).board).path!) await page.locator(`.rv-wind[data-wind="${wind}"]`).click();
  await expect(win).toContainText('10 nivells fets!');
  await win.getByRole('button', { name: 'Mapa' }).click();
  await expect(page.locator('.mj-map-foot')).toContainText('10 de 140 nivells fets');
  await expect(page.getByRole('button', { name: 'Nivell 10, fet' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Juga l’11' })).toBeVisible();
});
