import { expect, type Page } from '@playwright/test';
import { DICE_BOARDS, type DiceGame } from '../src/series/progress';
import { circuits, type CircuitId } from '../src/series/store';

const progressKey = (game: CircuitId) => `remigi:${circuits[game].key}:progres:${circuits[game].version}`;
const map = (page: Page) => page.locator('.mj-map');

/** Fa veure que ja s'han fet els primers nivells d'un mapa. Va abans d'obrir l'app. */
export const reachLevel = (page: Page, game: CircuitId, reached: number) => page.addInitScript(([key, reached]) => {
  if (!localStorage.getItem(key as string)) localStorage.setItem(key as string, JSON.stringify({ reached, current: reached }));
}, [progressKey(game), reached]);

/** El mapa s'obre en entrar al joc. El botó gran porta al nivell que toca. */
export const playNext = (page: Page) => page.locator('.mj-map[open] .mj-play').click();

/** Obre un joc i juga el nivell que toca, amb tots els d'abans fets. */
export async function startLevel(page: Page, game: CircuitId, index = 0) {
  if (index) await reachLevel(page, game, index);
  await page.goto('./' + (game === 'remicrackdia' ? 'remicrack-del-dia' : game) + '/');
  await playNext(page);
  await expect(page.locator('.mj-level')).toHaveText('Nivell ' + (index + 1));
}

/** Obre el mapa, si encara no ho és. */
export async function openMap(page: Page) {
  await expect(map(page)).toBeAttached();
  if (!await map(page).evaluate((box: HTMLDialogElement) => box.open)) await page.locator('.mj-level').click();
  await expect(map(page)).toBeVisible();
}
/** Tria un nivell al mapa. */
export async function openLevel(page: Page, number: number) {
  await openMap(page);
  const step = map(page).locator(`[data-level="${number}"]`);
  await expect(step).toBeEnabled();
  // La fitxa que toca batega sempre: no cal esperar que s’aturi.
  await step.click({ force: true });
}
/** Obre el repte del dia des del mapa. */
export async function openToday(page: Page) {
  await openMap(page);
  await map(page).locator('.mj-today').click();
}

const diceKey = (game: DiceGame) => `remigi:${game}:atzar:progres:v1`;
/** Els daus trien entre els taulers que no s'han fet. Aquí només en queden uns quants. */
export const leaveBoards = (page: Page, game: DiceGame, boards: number[]) => page.addInitScript(([key, total, boards]) => {
  if (localStorage.getItem(key)) return;
  const done = Array.from({ length: total }, (_, i) => i).filter(i => !boards.includes(i));
  localStorage.setItem(key, JSON.stringify({ current: done[0], best: Object.fromEntries(done.map(level =>
    [level, { day: '2026-12-20', level, seconds: 9, hints: 0, tiles: 9 }])) }));
}, [diceKey(game), DICE_BOARDS, boards] as const);
/** Quin tauler han tret els daus. */
export const rolledBoard = (page: Page, game: DiceGame) =>
  page.evaluate(key => JSON.parse(localStorage.getItem(key)!).current as number, diceKey(game));
/** Tira els daus i torna el tauler que ha sortit. */
export async function rollDice(page: Page, game: DiceGame) {
  await page.locator('.mj-info .mj-dice').click();
  await expect(page.locator('.mj-info')).toContainText('A l’atzar');
  return rolledBoard(page, game);
}
