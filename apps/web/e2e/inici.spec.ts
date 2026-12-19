import { dailyId as bridgeId, solution } from '../src/remiponts/game';
import { expect, test } from '@playwright/test';
import { dailyId, newPlay, puzzle, solutions } from '../src/remiquatre/game';
import { dailyStart } from '../src/remicrackdia/desat';
import { TOTAL_MOVES } from '../src/remicrackdia/regles';

test('a l’inici, la marca «Remigi» és a baix a la dreta del feltre i no toca les targetes', async ({ page }) => {
  // Hora fixa: a mitjanit canvia la partida del dia i el bàner es redibuixa
  // enmig de les mesures (el CI hi va fallar a les 00 h).
  await page.clock.setFixedTime(new Date('2026-11-22T11:00:00Z'));
  await page.goto('./');
  // Es mesura amb la pàgina ja assentada: les lletres carregades i sense transicions.
  await page.locator('.inici-modes .mode-card').first().waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForLoadState('networkidle');
  const taula = (await page.locator('.inici-taula').boundingBox())!;
  const marca = (await page.locator('.inici-taula .marca-taula').boundingBox())!;
  // Enganxada a la cantonada de baix a la dreta del feltre.
  expect(taula.x + taula.width - (marca.x + marca.width)).toBeLessThan(30);
  expect(taula.y + taula.height - (marca.y + marca.height)).toBeLessThan(30);
  // I cap targeta de mode no se li encavalca.
  const cards = await page.locator('.mode-card').all();
  expect(cards).toHaveLength(2);
  // Ordre: el faristol de Remigi, el bàner de la partida del dia i, a sota, les dues targetes.
  const faristol = (await page.locator('.inici-faristol').boundingBox())!;
  const bàner = (await page.locator('.dia-boto').boundingBox())!;
  expect(faristol.y + faristol.height).toBeLessThanOrEqual(bàner.y);
  for (const card of cards) expect((await card.boundingBox())!.y).toBeGreaterThan(bàner.y + bàner.height - 1);
  for (const card of [...cards, page.locator('.dia-boto')]) {
    const b = (await card.boundingBox())!;
    expect(b.y + b.height <= marca.y || b.x + b.width <= marca.x).toBe(true);
  }
});

test('Avui i Els meus jocs són accessibles amb un sol toc i el tutorial es veu a dalt', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.home-next')).toHaveAccessibleName('Comença · Partida del dia');
  await expect(page.locator('.home-learn')).toBeInViewport();
  await page.getByRole('button', { name: 'Els meus jocs' }).click();
  await expect(page.getByRole('heading', { name: 'Els meus jocs' })).toBeFocused();
  await expect(page.locator('.mode-lliure')).toBeInViewport();
  await page.getByRole('button', { name: 'Avui', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Avui' })).toBeFocused();
  await expect(page.locator('.home-next')).toBeInViewport();
  await page.locator('.home-learn').click();
  await expect(page.getByRole('dialog', { name: 'Benvingut al Remigi' })).toBeVisible();
});

test('Avui prioritza una partida a mitges i exclou l’arxiu i els entrenaments', async ({ page }) => {
  const day = '2026-12-15';
  await page.clock.setFixedTime(new Date(day + 'T12:00:00Z'));
  const initial = newPlay(dailyId(day));
  const first = initial.board.indexOf(-1);
  const play = { ...initial, board: initial.board.map((t, i) => i === first ? solutions(initial.board)[0][i] : t), moves: 1 };
  await page.addInitScript(({ day, play }) => {
    localStorage.setItem('remigi:remiquatre:v1', JSON.stringify({ play }));
    localStorage.setItem('remigi:remidoku:diari:v4', JSON.stringify({ archive: { [day]: { moves: 20, hints: 0 } } }));
    localStorage.setItem('remigi:remicrack-dia:v1', JSON.stringify({ training: { played: 2, best: 500 } }));
  }, { day, play });
  await page.goto('./');
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-quatre .repte-juga')).toHaveText('Continua');
  await page.getByRole('button', { name: 'Continua · RemiQuatre' }).click();
  await expect(page.getByRole('heading', { name: 'RemiQuatre' })).toBeVisible();
});

test('Avui compta la derrota, salta els jocs acabats i obre el perfil amb els cinc resultats', async ({ page }) => {
  const day = '2026-12-19';
  const board = solutions(puzzle(dailyId(day)))[0];
  await page.clock.setFixedTime(new Date(day + 'T12:00:00Z'));
  await page.goto('./');
  await page.locator('.home-next').waitFor();
  await page.evaluate(({ day, board, start, moves }) => {
    localStorage.setItem('remigi:dia', JSON.stringify({ results: [{ day, won: false, moves: 18, points: 12 }] }));
    localStorage.setItem('remigi:remidoku:diari:v4', JSON.stringify({ daily: { [day]: { moves: 20, hints: 0 } } }));
    localStorage.setItem('remigi:remiquatre:v1', JSON.stringify({ daily: { [day]: {
      board, moves: 13, seconds: 31,
    } } }));
    localStorage.setItem('remigi:remicrack-dia:v1', JSON.stringify({ daily: { [day]: {
      ...start, score: 745, direct: 745, chain: 0, moves: Array(moves).fill({}), actions: [],
    } } }));
  }, { day, board, start: dailyStart(day), moves: TOTAL_MOVES });
  await page.reload();
  await expect(page.locator('.home-summary')).toContainText('3 de 5');
  await expect(page.locator('.home-next')).toHaveAccessibleName('Comença · RemiGlífic');
  await expect(page.locator('.repte-quatre')).toContainText('13 moviments');
  await page.locator('.home-more summary').click();
  await expect(page.locator('.repte-crack')).toContainText('745 punts');
  await page.evaluate(({ day, ponts }) => {
    localStorage.setItem('remigi:remiponts:v1', JSON.stringify({ daily: { [day]: {
      board: ponts, moves: 12, hints: 0, seconds: 22,
    } } }));
    localStorage.setItem('remigi:remiglific:v1', JSON.stringify({ results: { [day]: {
      day, id: 2, version: 1, hints: 0, turnHints: [0, 0, 0], moves: 9, turnMoves: [2, 4, 3], seconds: 45, at: '',
    } } }));
  }, { day, ponts: solution(bridgeId(day)) });
  await page.reload();
  await expect(page.locator('.home-summary')).toContainText('Has completat els 5 reptes!');
  await expect(page.locator('.reptes-dia .repte-juga')).toHaveText(Array(4).fill('Resultat'));
  await page.locator('.home-next').click();
  await expect(page.locator('.journey-level')).toBeVisible();
  await expect(page.locator('.journey-day')).toContainText('Avui · 5 de 5');
  await expect(page.locator('.journey-day')).toContainText('RemiPonts · 12 moviments');
  await expect(page.locator('.journey-day')).not.toContainText('RemiCrack');
  await page.clock.setFixedTime(new Date('2026-12-19T23:01:00Z'));
  await page.reload();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
});

test('els bàners de Joc lliure i Repte comparteixen fila i alineen els botons en mòbils petits', async ({ page }) => {
  await page.goto('./');
  const cards = page.locator('.inici-modes .mode-card');
  await expect(cards).toHaveCount(2);
  for (const width of [320, 360, 390, 430]) {
    await page.setViewportSize({ width, height: 740 });
    const [left, right] = await cards.evaluateAll(elements => elements.map(el => {
      const box = el.getBoundingClientRect();
      return {
        x: box.left, end: box.right, top: box.top,
        action: el.querySelector('.mode-cta')!.getBoundingClientRect().top,
        overflow: el.scrollWidth - el.clientWidth,
      };
    }));
    expect(left.top).toBeCloseTo(right.top, 0);
    expect(left.action).toBeCloseTo(right.action, 0);
    expect(left.end).toBeLessThan(right.x);
    expect(left.x).toBeGreaterThanOrEqual(0);
    expect(right.end).toBeLessThanOrEqual(width);
    expect(Math.max(left.overflow, right.overflow)).toBeLessThanOrEqual(1);
  }
});
