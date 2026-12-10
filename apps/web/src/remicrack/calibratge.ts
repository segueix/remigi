/**
 * Simulacions de calibratge de RemiCrack, fora de la partida. Serveixen per
 * triar el rang de números de cada família de formes i l'objectiu (vegeu
 * `FAMILY_NUMBERS` a `nivells.ts`, `FAMILY_FACTOR` a `dificultat.ts` i
 * `docs/REMICRACK.md`). S'executen amb:
 *
 *     RC_CALIBRATGE=1 npx vitest run src/remicrack/calibratge.test.ts
 *
 * Dos jugadors automàtics:
 * - `atzar`: tria a l'atzar entre les jugades que puntuen.
 * - `linies`: prioritza les línies i els daus que es veuen abans de moure (el
 *   primer pas de la jugada; les cascades no es veuen).
 */
import { dicedAsBulbs, placeElements, spawnExtras, type ElementId } from './elements';
import {
  clearSet,
  createBoard,
  emptyCells,
  enrichBoard,
  createRng,
  findMatches,
  giftJokers,
  moveKind,
  nextRandom,
  playMove,
  scoringMoves,
  STAR_FACTORS,
  swapped,
  type Cells,
  type Grid,
  type Mask,
  type Pos,
  type Rng,
} from './remicrack';

export type Player = 'atzar' | 'linies';

export interface Shape {
  mask?: Mask;
  numbers: number;
  /** Els elements del nivell (per mesurar com canvien els punts). */
  elements?: ElementId[];
}

/** Un tauler d'inici amb els elements posats (com `createLevelBoard`). */
function startBoard(shape: Shape, rng: Rng): { grid: Grid; cells: Cells } {
  const rich = (grid: Grid, cells: Cells) => ({ grid: enrichBoard(grid, rng, { mask: shape.mask, cells, numbers: shape.numbers }), cells });
  for (let attempt = 0; attempt < 60; attempt++) {
    const grid = createBoard(rng, { mask: shape.mask, numbers: shape.numbers, bulbs: dicedAsBulbs(shape.elements ?? []) });
    const cells = emptyCells();
    if (!shape.elements?.length) return rich(grid, cells);
    if (placeElements(grid, cells, shape.mask!, shape.elements, rng, shape.numbers, null) && scoringMoves(grid, shape.mask, cells).length >= 3)
      return rich(grid, cells);
  }
  return { grid: createBoard(rng, { mask: shape.mask, numbers: shape.numbers }), cells: emptyCells() };
}

/** El que es veu d'una jugada abans de fer-la: línies del primer pas i daus que hi esclatarien. */
export function visibleValue(grid: Grid, a: Pos, b: Pos, mask?: Mask, cells?: Cells): number {
  const kind = moveKind(grid, a, b, mask, cells);
  if (kind === 'dice') {
    const pa = grid[a.row]![a.col]!;
    const pb = grid[b.row]![b.col]!;
    const sum = (pa.kind === 'die' ? pa.face : 0) + (pb.kind === 'die' ? pb.face : 0);
    return sum / 4;
  }
  const after = swapped(grid, a, b);
  const set = clearSet(after, findMatches(after), cells);
  return set.lines.length + 2 * set.dice + (set.construction ? 2 : 0);
}

export function chooseMove(grid: Grid, player: Player, pick: Rng, mask?: Mask, cells?: Cells): [Pos, Pos] | null {
  const options = scoringMoves(grid, mask, cells);
  if (!options.length) return null;
  if (player === 'atzar') return options[Math.floor(nextRandom(pick) * options.length)]!;
  let best: [Pos, Pos][] = [];
  let bestValue = -1;
  for (const m of options) {
    const v = visibleValue(grid, m[0], m[1], mask, cells);
    if (v > bestValue) {
      bestValue = v;
      best = [m];
    } else if (v === bestValue) best.push(m);
  }
  return best[Math.floor(nextRandom(pick) * best.length)]!;
}

const median = (values: number[]) => {
  const sorted = [...values].sort((x, y) => x - y);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
};

export interface FirstMoveReport {
  starts: number;
  /** Jugades que puntuen a l'inici: mitjana i mínim. */
  meanMoves: number;
  minMoves: number;
  /** Percentatge d'inicis en què la primera jugada (a l'atzar) ja dona les 3 estrelles. */
  threeStarsFirst: number;
}

/** Inicis a l'atzar d'una forma: jugades disponibles i victòries automàtiques al primer moviment. */
export function firstMoveReport(shape: Shape, target: number, help: number, starts = 400, seed = 1): FirstMoveReport {
  let total = 0;
  let min = Infinity;
  let three = 0;
  for (let i = 0; i < starts; i++) {
    const rng = createRng(seed * 100_003 + i * 7919);
    const pick = createRng(seed * 31 + i);
    const grid = createBoard(rng, { mask: shape.mask, numbers: shape.numbers });
    const moves = scoringMoves(grid, shape.mask);
    total += moves.length;
    min = Math.min(min, moves.length);
    const [a, b] = moves[Math.floor(nextRandom(pick) * moves.length)]!;
    const r = playMove(grid, a, b, rng, { help, mask: shape.mask, numbers: shape.numbers });
    if (r.points >= target * STAR_FACTORS[2]) three++;
  }
  return { starts, meanMoves: total / starts, minMoves: min, threeStarsFirst: (three / starts) * 100 };
}

export interface GameReport {
  games: number;
  median: number;
  mean: number;
  /** Percentatge de partides que arriben a l'objectiu (en els moviments donats). */
  wins: number;
  /** Percentatge de partides amb 3 estrelles. */
  threeStars: number;
  /** Jugades bloquejades (sense cap jugada que puntuï ni cap dau). */
  blocked: number;
}

/** Partides senceres d'un jugador automàtic sobre una forma, amb un objectiu. */
/** L'impuls d'un nou intent (`impuls.ts`): cadenes que valen més i comodins de regal al tauler d'inici. */
export interface Boost {
  chainBoost?: number;
  /** Només les primeres jugades porten `chainBoost` (com l'ajuda «Cadenes potenciades»); sense, totes. */
  boostMoves?: number;
  jokers?: number;
}

export function gameReport(shape: Shape, player: Player, target: number, help: number, moves = 20, games = 60, seed = 1, boost: Boost = {}): GameReport {
  const scores: number[] = [];
  let wins = 0;
  let three = 0;
  let blocked = 0;
  for (let i = 0; i < games; i++) {
    const rng = createRng(seed * 7_000_003 + i * 104_729);
    const pick = createRng(seed * 17 + i * 3);
    let { grid, cells } = startBoard(shape, rng);
    if (boost.jokers) giftJokers(grid, createRng(seed * 31 + i), shape.mask, boost.jokers);
    const extras = shape.elements ? spawnExtras(shape.elements) : undefined;
    let score = 0;
    let left = moves;
    let played = 0;
    while (left > 0) {
      left--;
      const move = chooseMove(grid, player, pick, shape.mask, cells);
      if (!move) {
        blocked++;
        break;
      }
      const r = playMove(grid, move[0], move[1], rng, { help, mask: shape.mask, numbers: shape.numbers, cells, extras, bulbs: dicedAsBulbs(shape.elements ?? []), chainBoost: boost.boostMoves === undefined || played < boost.boostMoves ? boost.chainBoost : 0 });
      grid = r.grid;
      cells = r.cells ?? cells;
      score += r.points;
      left += r.moves;
      played++;
    }
    scores.push(score);
    if (score >= target) wins++;
    if (score >= target * STAR_FACTORS[2]) three++;
  }
  return {
    games,
    median: median(scores),
    mean: scores.reduce((s, v) => s + v, 0) / games,
    wins: (wins / games) * 100,
    threeStars: (three / games) * 100,
    blocked,
  };
}
