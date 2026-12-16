/**
 * El repte de cada dia: la data (hora de Barcelona) i la versió del tauler
 * donen la forma, el tauler, les reposicions i el faristol inicial. Cap
 * ajust segons el jugador, el nivell del mapa o els intents previs.
 *
 * Les formes giren en voltes de set dies: cada volta és una barreja de les
 * set formes, i si la primera de la volta coincidís amb la darrera de
 * l'anterior s'intercanvien les dues primeres. Mai la mateixa dos dies
 * seguits.
 */
import { createRng, nextRandom } from '../remicrack/remicrack';
import type { Family } from '../remicrack/nivells';
import { createGame, type Game } from './motor';
import { SHAPES } from './regles';

// Els canvis només de puntuació no han de moure les fitxes de les partides desades.
const BOARD_VERSION = 'rcd-1';

/** El primer dia del repte (el dia 1 de la rotació de les formes). */
export const FIRST_DAY = '2026-12-14';

/** FNV-1a de 32 bits d'un text. */
export function hashText(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const parse = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y!, m! - 1, d!);
};

/** Dies des del primer dia (0 el primer; negatiu abans). */
export const dayIndex = (day: string) => Math.round((parse(day) - parse(FIRST_DAY)) / 86_400_000);

/** La barreja de les formes d'una volta de set dies. */
function cycleOrder(cycle: number): Family[] {
  const rng = createRng(hashText(`${BOARD_VERSION}:formes:${cycle}`));
  const order = [...SHAPES];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(rng) * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

const cache = new Map<number, Family[]>();

/** L'ordre d'una volta, ja corregit perquè no repeteixi la darrera forma de la volta anterior. */
function cycleShapes(cycle: number): Family[] {
  const hit = cache.get(cycle);
  if (hit) return hit;
  const order = cycleOrder(cycle);
  const previousLast = cycleOrder(cycle - 1).at(-1);
  // La volta anterior també pot haver intercanviat les dues primeres, però mai l'última.
  if (order[0] === previousLast) [order[0], order[1]] = [order[1]!, order[0]!];
  cache.set(cycle, order);
  return order;
}

/** La forma del repte d'un dia. */
export function dailyShape(day: string): Family {
  const index = dayIndex(day);
  const n = SHAPES.length;
  const cycle = Math.floor(index / n);
  return cycleShapes(cycle)[((index % n) + n) % n]!;
}

/** Les llavors del repte d'un dia: el tauler i les reposicions, i el faristol (independent). */
export function dailySeeds(day: string): { seed: number; rackSeed: number } {
  return { seed: hashText(`${BOARD_VERSION}:tauler:${day}`), rackSeed: hashText(`${BOARD_VERSION}:faristol:${day}`) };
}

/** La partida del repte d'un dia (la mateixa per a tothom). */
export function dailyGame(day: string): Game {
  return createGame({ kind: 'diari', day, shape: dailyShape(day), ...dailySeeds(day) });
}

/**
 * Un entrenament: un altre tauler (llavor a l'atzar) i una de les set formes.
 * No toca el resultat del dia, ni les seves ajudes, ni la classificació.
 */
export function trainingGame(day: string, random: () => number = Math.random): Game {
  const seed = Math.floor(random() * 2 ** 32) >>> 0;
  const shape = SHAPES[Math.floor(random() * SHAPES.length)]!;
  return createGame({ kind: 'entrenament', day, shape, seed, rackSeed: hashText(`${BOARD_VERSION}:faristol:${seed}`) });
}
