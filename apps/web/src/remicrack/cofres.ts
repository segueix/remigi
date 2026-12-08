/**
 * Els cofres del camí de RemiCrack (`docs/REMICRACK.md`, «Cofres del camí»).
 *
 * - Un cofre per cada tram de 5 nivells (els 5 nivells nous de cada dia), en
 *   un lloc a l'atzar del tram: entre el nivell `after` i el següent. Es pot
 *   obrir quan ja s'ha superat el nivell `after`, i només una vegada.
 * - Cinc estils (pirata, reial, «crack», fitxes i caramel), a l'atzar però
 *   reproduïbles, sense repetir el del tram d'abans.
 * - En obrir-lo surt un tauler de 5×5 amb fitxes de l'1 al 3 dels quatre
 *   colors, sense fitxes especials ni daus, sense cap combinació feta i amb
 *   4 jugades que combinen com a mínim. Hi ha `CHEST_TRIES` intents: cada
 *   combinació (trio o escala de tres) dona una ajuda a l'atzar.
 */
import { HELP_IDS, type HelpId } from './desat';
import {
  SIZE,
  applyGravity,
  cloneGrid,
  createBoard,
  createRng,
  findMatches,
  isActive,
  moveKind,
  nextRandom,
  randomTile,
  scoringMoves,
  swapped,
  type Grid,
  type Mask,
  type Pos,
  type Rng,
} from './remicrack';

/** Cada quants nivells hi ha un cofre (els nivells nous de cada dia). */
export const CHEST_EVERY = 5;
/** El tauler del cofre: 5×5, fitxes de l'1 al 3. */
export const CHEST_SIZE = 5;
export const CHEST_NUMBERS = 3;
/** Jugades que combinen, com a mínim, en obrir-lo. */
export const CHEST_MIN_MOVES = 4;
/** Intents per cofre: un intercanvi que no combina també en gasta un. */
export const CHEST_TRIES = 3;

export type ChestStyle = 'pirata' | 'reial' | 'crack' | 'fitxes' | 'caramel';
export const CHEST_STYLES: readonly ChestStyle[] = ['pirata', 'reial', 'crack', 'fitxes', 'caramel'];
export const CHEST_NAMES: Record<ChestStyle, string> = {
  pirata: 'El cofre del pirata',
  reial: 'El cofre reial',
  crack: 'El cofre «crack»',
  fitxes: 'El cofre de fitxes',
  caramel: 'El cofre de caramel',
};

export interface Chest {
  /** El tram (0, 1, 2…): els nivells del 5·tram + 1 al 5·tram + 5. */
  block: number;
  /** El cofre és entre aquest nivell i el següent. */
  after: number;
  style: ChestStyle;
}

const seeded = (n: number) => createRng((n * 2654435761) >>> 0 || 1);

function styleOf(block: number): ChestStyle {
  const pick = (b: number, avoid: ChestStyle | null): ChestStyle => {
    const rng = seeded(b * 31 + 7);
    const options = CHEST_STYLES.filter((s) => s !== avoid);
    return options[Math.floor(nextRandom(rng) * options.length)]!;
  };
  // Sense repetir el del tram d'abans (es recalcula des d'uns quants trams enrere).
  let style: ChestStyle | null = null;
  for (let b = Math.max(0, block - 6); b <= block; b++) style = pick(b, style);
  return style!;
}

/** El cofre d'un tram: entre quins nivells és i de quin estil. */
export function chestOf(block: number): Chest {
  const rng = seeded(block * 17 + 3);
  // Entre el primer i el quart nivell del tram (mai després de l'últim: el del tram següent ja és un altre).
  const after = block * CHEST_EVERY + 1 + Math.floor(nextRandom(rng) * (CHEST_EVERY - 1));
  return { block, after, style: styleOf(block) };
}

/** Els cofres dels nivells `from`–`to`. */
export function chestsBetween(from: number, to: number): Chest[] {
  const out: Chest[] = [];
  for (let b = Math.max(0, Math.floor((from - 1) / CHEST_EVERY)); b * CHEST_EVERY + 1 <= to; b++) {
    const chest = chestOf(b);
    if (chest.after >= from - 1 && chest.after <= to) out.push(chest);
  }
  return out;
}

/** Es pot obrir: ja s'ha superat el nivell d'abans del cofre. */
export const chestReached = (chest: Chest, current: number) => current > chest.after;

/** La màscara del tauler del cofre: 5×5 a dalt a l'esquerra de la graella del motor. */
export function chestMask(): Mask {
  return Array.from({ length: SIZE }, (_, row) => Array.from({ length: SIZE }, (_, col) => row < CHEST_SIZE && col < CHEST_SIZE));
}

/** El tauler d'un cofre: fitxes de l'1 al 3, sense especials ni daus, sense combinacions fetes i amb 4 jugades com a mínim. */
export function createChestBoard(rng: Rng): Grid {
  return createBoard(rng, { mask: chestMask(), numbers: CHEST_NUMBERS, minMoves: CHEST_MIN_MOVES, dice: false, attempts: 2000 });
}

export interface ChestMove {
  /** Si l'intercanvi ha fet una combinació (i, per tant, un premi). */
  match: boolean;
  /** Les caselles de la combinació (desapareixen). */
  removed: Pos[];
  /** El tauler després: les fitxes cauen i n'entren de noves (sense combinacions fetes). */
  grid: Grid;
}

/** Intercanvia dues fitxes veïnes del cofre. Si combinen, la combinació desapareix i n'entren de noves. */
export function chestSwap(grid: Grid, a: Pos, b: Pos, rng: Rng): ChestMove {
  const mask = chestMask();
  const near = Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
  if (!near || !isActive(mask, a) || !isActive(mask, b) || moveKind(grid, a, b, mask) !== 'match') return { match: false, removed: [], grid };
  const after = swapped(grid, a, b);
  const removed = new Map<string, Pos>();
  for (const m of findMatches(after)) for (const p of m.cells) removed.set(`${p.row},${p.col}`, p);
  const next = cloneGrid(after);
  for (const p of removed.values()) next[p.row]![p.col] = null;
  const list = [...removed.values()];
  // Les de sobre cauen i entren fitxes noves per dalt, sense fer combinacions soles. Si en caure ja en fan una,
  // les noves entren al lloc de les que han esclatat (sense caure): així el tauler mai no queda amb combinacions fetes.
  const fallen = applyGravity(next, mask);
  const base = findMatches(fallen).length === 0 ? fallen : next;
  let fallback: Grid | null = null;
  for (let attempt = 0; attempt < 300; attempt++) {
    const filled = cloneGrid(base);
    for (let row = 0; row < CHEST_SIZE; row++)
      for (let col = 0; col < CHEST_SIZE; col++) if (!filled[row]![col]) filled[row]![col] = randomTile(rng, CHEST_NUMBERS);
    if (findMatches(filled).length) continue;
    if (scoringMoves(filled, mask).length > 0) return { match: true, removed: list, grid: filled };
    fallback ??= filled;
  }
  return { match: true, removed: list, grid: fallback ?? base };
}

/** El premi d'una combinació: una de les ajudes, a l'atzar (també «Fitxes noves»). */
export function chestPrize(rng: Rng): HelpId {
  return HELP_IDS[Math.floor(nextRandom(rng) * HELP_IDS.length)]!;
}
