/**
 * El motor del RemiCrack del dia: un repte diari independent del camí del
 * RemiCrack, amb les seves regles (`docs/REMICRACK-DIA.md`).
 *
 * Del RemiCrack reutilitza les peces (`TilePiece`, el comodí és
 * `special: 'comodi'`), la graella de 9 × 9 amb la màscara de la forma (la
 * darrera fila i la darrera columna, buides), la gravetat per trams
 * (`applyGravity`), l'atzar amb estat (`createRng`, `nextRandom`), les formes
 * (`familyLayout`) i el faristol (`Rack`, `toRack`). Les combinacions, la
 * puntuació, les previsions, els comodins i les ajudes són pròpies del repte.
 *
 * Tot és pur i determinista: la mateixa partida (llavors) i les mateixes
 * accions donen el mateix resultat a qualsevol aparell. Cap funció no
 * modifica la partida que rep: en tornen una de nova.
 */
import type { TileColor } from '@remigi/core';
import {
  SIZE,
  activeRuns,
  lineMultiplier,
  applyGravity,
  areAdjacent,
  cloneGrid,
  createRng,
  emptyGrid,
  isActive,
  nextRandom,
  type Grid,
  type Mask,
  type Pos,
  type Rng,
  type TilePiece,
} from '../remicrack/remicrack';
import { familyLayout, type Family } from '../remicrack/nivells';
import { RACK_SIZE, toRack, type Rack } from '../remicrack/faristol';
import {
  BOARD,
  CHAIN_BOOST,
  DAILY_MULTIPLIERS,
  COLORS,
  GENERATOR_TRIES,
  HELPS,
  JOKERS,
  NUMBERS,
  POINTS,
  RULES_VERSION,
  START_BOARD,
  TOTAL_MOVES,
  type HelpId,
} from './regles';

export type { Grid, Mask, Pos, Rng, TilePiece };

/* ---------- Peces ---------- */

export const isJoker = (p: TilePiece | null | undefined): boolean => p?.special === 'comodi';

/** Els punts d'una fitxa: cinc vegades el número. El comodí equival a un 2. */
export const pieceValue = (p: TilePiece): number => (isJoker(p) ? POINTS.joker : p.value * POINTS.factor);

const pick = (rng: Rng, n: number) => Math.floor(nextRandom(rng) * n);

/** Una fitxa numerada a l'atzar: de l'1 al 3 i un dels quatre colors. */
function randomTile(rng: Rng, id: string): TilePiece {
  return { id, kind: 'tile', color: COLORS[pick(rng, COLORS.length)]!, value: 1 + pick(rng, NUMBERS) };
}

/** La màscara de la forma, en la graella de 9 × 9 del RemiCrack. */
export function shapeMask(shape: Family): Mask {
  return familyLayout(shape).mask;
}

/** Les caselles actives d'una màscara, en ordre de lectura. */
export function activeCells(mask: Mask): Pos[] {
  const out: Pos[] = [];
  for (let row = 0; row < BOARD; row++) for (let col = 0; col < BOARD; col++) if (mask[row]![col]) out.push({ row, col });
  return out;
}

/* ---------- Combinacions ---------- */

export type ComboKind = 'trio' | 'quartet' | 'escala';
/** Una línia: `r3` (la fila 3) o `c5` (la columna 5). */
export type LineId = string;

export interface Combo {
  kind: ComboKind;
  line: LineId;
  cells: Pos[];
}

/** Com a molt un comodí per combinació. */
const jokersIn = (pieces: readonly TilePiece[]) => pieces.filter(isJoker).length;

/**
 * Trio (3) o quartet (4): el mateix número i colors diferents. El comodí fa
 * del número i del color que falten; només n'hi pot haver un.
 */
export function isSameNumber(pieces: readonly TilePiece[]): boolean {
  if (jokersIn(pieces) > 1) return false;
  const plain = pieces.filter((p) => !isJoker(p));
  if (plain.some((p) => p.value !== plain[0]!.value)) return false;
  return new Set(plain.map((p) => p.color)).size === plain.length;
}

/**
 * Escala: 1-2-3 o 3-2-1 del mateix color. El comodí fa del número i del
 * color que falten (mai d'un 0 ni d'un 4); només n'hi pot haver un.
 */
export function isEscala(pieces: readonly TilePiece[]): boolean {
  if (pieces.length !== 3 || jokersIn(pieces) > 1) return false;
  const plain = pieces.filter((p) => !isJoker(p));
  if (new Set(plain.map((p) => p.color)).size > 1) return false;
  return [
    [1, 2, 3],
    [3, 2, 1],
  ].some((want) => pieces.every((p, i) => isJoker(p) || p.value === want[i]));
}

/** Les caselles d'una línia, en ordre (també les inactives: el buit talla). */
function lineCells(line: LineId): Pos[] {
  const index = Number(line.slice(1));
  return Array.from({ length: BOARD }, (_, k) => (line[0] === 'r' ? { row: index, col: k } : { row: k, col: index }));
}

/** Totes les línies del tauler: les vuit files i les vuit columnes. */
export const LINES: readonly LineId[] = [
  ...Array.from({ length: BOARD }, (_, i) => `r${i}`),
  ...Array.from({ length: BOARD }, (_, i) => `c${i}`),
];

/** Les combinacions d'una línia: totes les finestres de 3 i de 4 caselles seguides (sense buits) que combinen. */
export function lineCombos(grid: Grid, mask: Mask, line: LineId): Combo[] {
  const out: Combo[] = [];
  for (const { from, to } of activeRuns(mask, line)) {
    const cells = lineCells(line).slice(from, to + 1);
    const pieces = cells.map(({ row, col }) => grid[row]![col] as TilePiece | null);
    for (const size of [4, 3] as const) {
      for (let s = 0; s + size <= cells.length; s++) {
        const window = pieces.slice(s, s + size);
        if (window.some((p) => !p || p.kind !== 'tile')) continue;
        const ps = window as TilePiece[];
        const at = cells.slice(s, s + size);
        if (size === 4) {
          if (isSameNumber(ps)) out.push({ kind: 'quartet', line, cells: at });
        } else if (isEscala(ps)) out.push({ kind: 'escala', line, cells: at });
        else if (isSameNumber(ps)) out.push({ kind: 'trio', line, cells: at });
      }
    }
  }
  return out;
}

/** Les línies que tenen alguna combinació (i les combinacions). */
export function findCombos(grid: Grid, mask: Mask, lines: readonly LineId[] = LINES): Combo[] {
  return lines.flatMap((line) => lineCombos(grid, mask, line));
}

/** Les línies que passen per unes caselles (per mirar només el que pot haver canviat). */
export const linesThrough = (...cells: Pos[]): LineId[] => [...new Set(cells.flatMap((p) => [`r${p.row}`, `c${p.col}`]))];

/**
 * Els quartets diferents d'unes combinacions: a la mateixa línia, dues
 * finestres de quatre que es trepitgen són un sol quartet (i un quartet no
 * compta com dos trios).
 */
export function countQuartets(combos: readonly Combo[]): number {
  let n = 0;
  const byLine = new Map<LineId, number[]>();
  for (const c of combos) {
    if (c.kind !== 'quartet') continue;
    const first = c.cells[0]!;
    byLine.set(c.line, [...(byLine.get(c.line) ?? []), c.line[0] === 'r' ? first.col : first.row]);
  }
  for (const starts of byLine.values()) {
    let last = -Infinity;
    for (const s of starts.sort((a, b) => a - b)) {
      if (s > last + 3) {
        n++;
        last = s;
      }
    }
  }
  return n;
}

const key = (p: Pos) => p.row * SIZE + p.col;
const samePos = (a: Pos, b: Pos) => a.row === b.row && a.col === b.col;

/* ---------- Jugades possibles ---------- */

export interface BoardMove {
  a: Pos;
  b: Pos;
  /** Línies que es completen (2 o més: una doble). */
  lines: number;
}

function swappedGrid(grid: Grid, a: Pos, b: Pos): Grid {
  const next = cloneGrid(grid);
  next[a.row]![a.col] = grid[b.row]![b.col]!;
  next[b.row]![b.col] = grid[a.row]![a.col]!;
  return next;
}

/** Les línies que combinen si s'intercanvien `a` i `b` (0: no és una jugada vàlida). */
export function swapLines(grid: Grid, mask: Mask, a: Pos, b: Pos): number {
  if (!areAdjacent(a, b) || !isActive(mask, a) || !isActive(mask, b) || !grid[a.row]![a.col] || !grid[b.row]![b.col]) return 0;
  const next = swappedGrid(grid, a, b);
  return new Set(findCombos(next, mask, linesThrough(a, b)).map((c) => c.line)).size;
}

/** Totes les jugades vàlides entre veïnes del tauler. */
export function boardMoves(grid: Grid, mask: Mask): BoardMove[] {
  const out: BoardMove[] = [];
  for (const a of activeCells(mask)) {
    for (const b of [
      { row: a.row, col: a.col + 1 },
      { row: a.row + 1, col: a.col },
    ]) {
      if (b.row >= BOARD || b.col >= BOARD || !isActive(mask, b)) continue;
      const lines = swapLines(grid, mask, a, b);
      if (lines) out.push({ a, b, lines });
    }
  }
  return out;
}

/** El tauler amb una fitxa del faristol posada a `at`. */
function placedGrid(grid: Grid, at: Pos, tile: TilePiece): Grid {
  const next = cloneGrid(grid);
  next[at.row]![at.col] = tile;
  return next;
}

/**
 * Les línies que combinen si es baixa `tile` a `at` (0: no és vàlida). La
 * fitxa que entra ha de formar part d'una combinació.
 */
export function dropLines(grid: Grid, mask: Mask, at: Pos, tile: TilePiece): number {
  if (!isActive(mask, at) || !grid[at.row]![at.col]) return 0;
  const next = placedGrid(grid, at, tile);
  const combos = findCombos(next, mask, linesThrough(at));
  if (!combos.some((c) => c.cells.some((p) => samePos(p, at)))) return 0;
  return new Set(combos.map((c) => c.line)).size;
}

export interface RackDrop {
  slot: number;
  at: Pos;
  lines: number;
}

/** Totes les baixades vàlides del faristol. */
export function rackDrops(grid: Grid, mask: Mask, rack: Rack): RackDrop[] {
  const out: RackDrop[] = [];
  rack.tiles.forEach((tile, slot) => {
    for (const at of activeCells(mask)) {
      const lines = dropLines(grid, mask, at, tile);
      if (lines) out.push({ slot, at, lines });
    }
  });
  return out;
}

/** Hi ha alguna jugada (intercanvi o baixada)? */
export function hasPlay(grid: Grid, mask: Mask, rack: Rack): boolean {
  return boardMoves(grid, mask).length > 0 || rackDrops(grid, mask, rack).length > 0;
}

/* ---------- La partida ---------- */

export type GameKind = 'diari' | 'entrenament';

export type Action =
  | { t: 'swap'; a: Pos; b: Pos }
  | { t: 'rack'; slot: number; at: Pos }
  | { t: 'lliure'; a: Pos; b: Pos }
  | { t: 'canvi' }
  | { t: 'pista' }
  | { t: 'cadenes' };

/** El que queda a l'historial de cada jugada. */
export interface MoveRecord {
  /** El número de jugada (1–15). */
  n: number;
  kind: 'swap' | 'rack';
  a?: Pos;
  b?: Pos;
  /** La baixada: la posició del faristol, on va i les dues fitxes. */
  slot?: number;
  at?: Pos;
  placed?: PieceInfo;
  recovered?: PieceInfo;
  direct: number;
  chain: number;
  lines: number;
  quartets: number;
  /** Passos de cadena després del directe. */
  chainSteps: number;
  boosted: boolean;
  /** El comodí que ha entrat al final de la jugada. */
  joker?: Pos;
  /** El tauler s'ha hagut de desbloquejar (sortida gratuïta). */
  unblocked?: boolean;
}

export interface PieceInfo {
  color: TileColor | null;
  value: number | null;
  joker: boolean;
}

export const pieceInfo = (p: TilePiece): PieceInfo => (isJoker(p) ? { color: null, value: null, joker: true } : { color: p.color, value: p.value, joker: false });

export interface Game {
  version: string;
  kind: GameKind;
  /** El dia (AAAA-MM-DD, hora de Barcelona): el del repte o el de l'entrenament. */
  day: string;
  /** La llavor del tauler i de les reposicions. */
  seed: number;
  /** La llavor del faristol inicial (independent). */
  rackSeed: number;
  shape: Family;
  grid: Grid;
  rack: Rack;
  /** La fitxa que entrarà primer a cada columna (null si la columna no té caselles). */
  previews: (TilePiece | null)[];
  /** L'atzar de les fitxes que entren. */
  rng: Rng;
  /** L'atzar dels ajustos (comodins, desbloqueig, «Canvia-les totes»). */
  aux: Rng;
  nextId: number;
  movesLeft: number;
  score: number;
  /** Punts de les jugades directes i de les cadenes. */
  direct: number;
  chain: number;
  /** Fitxes de reposició que han entrat al tauler (per als comodins). */
  refills: number;
  /** Comodins pendents (0 o 1). */
  reserve: number;
  helps: Record<HelpId, number>;
  /** Jugades potenciades de «Cadenes ×2» que queden. */
  boost: number;
  best: number;
  quartets: number;
  doubles: number;
  longestChain: number;
  rackPlays: number;
  startJokers: Pos[];
  startRack: TilePiece[];
  jokersIn: { move: number; pos: Pos }[];
  /** Les ajudes fetes servir, amb la jugada en què s'han usat (la jugada següent). */
  helpLog: { help: HelpId; move: number }[];
  actions: Action[];
  record: MoveRecord[];
  finished: boolean;
}

/** Els comodins entre el tauler i el faristol (el límit és conjunt). */
export function countJokers(grid: Grid, rack: Rack): number {
  let n = rack.tiles.filter(isJoker).length;
  for (const row of grid) for (const p of row) if (p && isJoker(p as TilePiece)) n++;
  return n;
}

/** Les fitxes de la graella, per id. */
function positionsById(grid: Grid): Map<string, Pos> {
  const out = new Map<string, Pos>();
  grid.forEach((row, r) => row.forEach((p, c) => p && out.set(p.id, { row: r, col: c })));
  return out;
}

/** El faristol del repte: un 1, un 2 i un 3 de tres colors diferents, sense comodins. */
export function dealRack(rackSeed: number): Rack {
  const rng = createRng(rackSeed);
  const colors = [...COLORS];
  const tiles: TilePiece[] = [];
  for (let i = 0; i < RACK_SIZE; i++) {
    const [color] = colors.splice(pick(rng, colors.length), 1);
    tiles.push({ id: `f${i}`, kind: 'tile', color: color!, value: i + 1 });
  }
  return { tiles, opened: true };
}

/** Una combinació acabaria a `at` amb les veïnes ja posades (finestres que hi acaben, cap amunt i cap a l'esquerra)? */
function closesCombo(grid: Grid, mask: Mask, at: Pos): boolean {
  return findCombos(grid, mask, linesThrough(at)).some((c) => c.cells.some((p) => samePos(p, at)));
}

/** Omple el tauler sense combinacions fetes. */
function dealBoard(mask: Mask, rng: Rng, id: () => string): Grid {
  const grid = emptyGrid();
  for (const at of activeCells(mask)) {
    let tile = randomTile(rng, id());
    for (let k = 0; k < 30; k++) {
      grid[at.row]![at.col] = tile;
      if (!closesCombo(grid, mask, at)) break;
      tile = randomTile(rng, tile.id);
    }
    grid[at.row]![at.col] = tile;
  }
  return grid;
}

const quadrant = (p: Pos) => (p.row < BOARD / 2 ? 0 : 2) + (p.col < BOARD / 2 ? 0 : 1);

/** Posa els comodins inicials en quadrants diferents i lluny entre ells, sense fer cap combinació. */
function placeStartJokers(grid: Grid, mask: Mask, rng: Rng): Pos[] | null {
  const placed: Pos[] = [];
  const cells = activeCells(mask);
  for (let j = 0; j < JOKERS.start; j++) {
    const options = cells.filter(
      (p) => placed.every((q) => quadrant(q) !== quadrant(p) && Math.abs(q.row - p.row) + Math.abs(q.col - p.col) >= 4),
    );
    let done = false;
    for (let k = 0; k < 20 && options.length; k++) {
      const at = options[pick(rng, options.length)]!;
      const before = grid[at.row]![at.col] as TilePiece;
      grid[at.row]![at.col] = { id: before.id, kind: 'tile', color: before.color, value: before.value, special: 'comodi' };
      if (!findCombos(grid, mask, linesThrough(at)).length) {
        placed.push(at);
        done = true;
        break;
      }
      grid[at.row]![at.col] = before;
    }
    if (!done) return null;
  }
  return placed;
}

export interface NewGame {
  kind: GameKind;
  day: string;
  seed: number;
  rackSeed: number;
  shape: Family;
}

/**
 * Una partida nova: el tauler sense combinacions fetes, amb els 2 comodins
 * inicials, almenys 8 jugades vàlides entre veïnes (2 o més de dobles) i
 * almenys una baixada vàlida del faristol. Si cap intent ho compleix, es
 * queda amb el millor.
 */
export function createGame({ kind, day, seed, rackSeed, shape }: NewGame): Game {
  const mask = shapeMask(shape);
  const rack = dealRack(rackSeed);
  const rng = createRng(seed);
  let n = 0;
  const id = () => `d${n++}`;
  let best: { grid: Grid; jokers: Pos[]; score: number } | null = null;
  for (let tries = 0; tries < GENERATOR_TRIES; tries++) {
    const grid = dealBoard(mask, rng, id);
    const jokers = placeStartJokers(grid, mask, rng);
    if (!jokers || findCombos(grid, mask).length) continue;
    const moves = boardMoves(grid, mask);
    const doubles = moves.filter((m) => m.lines >= 2).length;
    const drops = rackDrops(grid, mask, rack).length;
    const ok = moves.length >= START_BOARD.moves && doubles >= START_BOARD.doubles && drops >= 1;
    const score = Math.min(moves.length, START_BOARD.moves) + Math.min(doubles, START_BOARD.doubles) * 4 + Math.min(drops, 1) * 8;
    if (!best || score > best.score) best = { grid, jokers, score };
    if (ok) break;
  }
  const { grid, jokers } = best!;
  const previews: (TilePiece | null)[] = Array.from({ length: SIZE }, (_, col) =>
    col < BOARD && mask.some((row) => row[col]) ? randomTile(rng, id()) : null,
  );
  return {
    version: RULES_VERSION,
    kind,
    day,
    seed,
    rackSeed,
    shape,
    grid,
    rack,
    previews,
    rng,
    aux: createRng((seed ^ 0x2545f491) >>> 0),
    nextId: n,
    movesLeft: TOTAL_MOVES,
    score: 0,
    direct: 0,
    chain: 0,
    refills: 0,
    reserve: 0,
    helps: { ...HELPS },
    boost: 0,
    best: 0,
    quartets: 0,
    doubles: 0,
    longestChain: 0,
    rackPlays: 0,
    startJokers: jokers,
    startRack: rack.tiles.map((t) => ({ ...t })),
    jokersIn: [],
    helpLog: [],
    actions: [],
    record: [],
    finished: false,
  };
}

/* ---------- Resoldre una jugada ---------- */

/** Una fitxa que ha entrat al tauler en un pas. */
export interface Entered {
  id: string;
  pos: Pos;
  /** Era la que s'ensenyava damunt de la columna. */
  previewed: boolean;
  /** Quantes caselles ha caigut des de dalt de la columna (per a l'animació). */
  drop: number;
}

/** Un pas d'eliminació (el directe o un de la cadena). */
export interface Step {
  /** 0: la jugada directa; 1, 2…: la cadena. */
  index: number;
  /** El tauler abans d'esborrar (amb les combinacions fetes). */
  before: Grid;
  lines: { id: LineId; dir: 'row' | 'col' }[];
  /** Les caselles que formen combinació (brillen amb el seu color). */
  combo: Pos[];
  /** Totes les caselles que s'esborren (la unió de les línies). */
  cleared: Pos[];
  multiplier: number;
  /** Valor de les fitxes i les línies abans del multiplicador. */
  base: number;
  /** Quartets i línies de més (només a la jugada directa). */
  bonus: number;
  quartets: number;
  points: number;
  /** El tauler després de caure i omplir-se. */
  after: Grid;
  entered: Entered[];
}

export interface PlayResult {
  hint?: BoardMove | RackDrop;
  game: Game;
  steps: Step[];
  /** El tauler amb la jugada feta, abans d'esborrar res. */
  placed: Grid;
  /** Els punts de la jugada (directe i cadena). */
  points: number;
  /** El comodí nou que ha entrat al final, si n'hi ha. */
  joker: Pos | null;
  /** Les fitxes que s'han ajustat per garantir joc (o el tauler sencer, si s'ha desbloquejat). */
  adjusted: Pos[];
  unblocked: boolean;
  /** La baixada: la fitxa recuperada va a aquesta posició del faristol. */
  recovered?: { slot: number; tile: TilePiece };
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** La fitxa següent d'una columna: la de la previsió i, darrere, una de nova (que encara no s'ha vist). */
function takeFromColumn(game: Game, col: number): TilePiece {
  const tile = game.previews[col]!;
  game.previews[col] = randomTile(game.rng, `d${game.nextId++}`);
  return tile;
}

/**
 * Omple els forats de la capçalera de cada tram, de baix a dalt: la primera
 * fitxa que entra en una columna és la de la previsió. Només les partides anteriors a rcd-4
 * tornen a sortejar les fitxes amagades que ja formarien una combinació.
 */
function refill(game: Game, grid: Grid, mask: Mask): Entered[] {
  const entered: Entered[] = [];
  for (let col = 0; col < BOARD; col++) {
    let first = true;
    for (const { from, to } of activeRuns(mask, `c${col}`)) {
      let holes = 0;
      for (let r = from; r <= to && !grid[r]![col]; r++) holes++;
      for (let k = holes - 1; k >= 0; k--) {
        const pos = { row: from + k, col };
        let tile = takeFromColumn(game, col);
        grid[pos.row]![pos.col] = tile;
        if (game.version === 'rcd-3' && !first && closesCombo(grid, mask, pos)) {
          tile = randomTile(game.aux, tile.id);
          grid[pos.row]![pos.col] = tile;
        }
        entered.push({ id: tile.id, pos, previewed: first, drop: k + 1 });
        first = false;
        game.refills++;
        if (game.refills % JOKERS.every === 0) game.reserve = JOKERS.pending;
      }
    }
  }
  return entered;
}

/** Esborra les línies amb combinació, fa caure i omple, fins que no en queda cap. */
function cascade(game: Game, start: Grid, mask: Mask, boosted: boolean): Step[] {
  const steps: Step[] = [];
  let grid = start;
  for (let index = 0; index < 60; index++) {
    const combos = findCombos(grid, mask);
    if (!combos.length) break;
    const lineIds = [...new Set(combos.map((c) => c.line))];
    const cleared = new Map<number, Pos>();
    for (const line of lineIds) for (const p of lineCells(line)) if (isActive(mask, p) && grid[p.row]![p.col]) cleared.set(key(p), p);
    const combo = new Map<number, Pos>();
    for (const c of combos) for (const p of c.cells) combo.set(key(p), p);
    const legacy = game.version === 'rcd-3';
    const value = [...cleared.values()].reduce((s, p) => s + pieceValue(grid[p.row]![p.col] as TilePiece), 0);
    const quartets = index === 0 ? countQuartets(combos) : 0;
    const base = legacy ? value / POINTS.factor : value + POINTS.line * lineIds.length;
    const bonus = POINTS.quartet * quartets + (legacy && index === 0 ? 10 * (lineIds.length - 1) : 0);
    const multiplier = index === 0
      ? (legacy ? 1 : lineMultiplier(lineIds.length))
      : DAILY_MULTIPLIERS[Math.min(index, DAILY_MULTIPLIERS.length - 1)]! * (boosted ? CHAIN_BOOST.factor : 1);
    const points = Math.round(base * multiplier) + bonus;
    const before = grid;
    const next = cloneGrid(grid);
    for (const p of cleared.values()) next[p.row]![p.col] = null;
    const fallen = applyGravity(next, mask);
    const entered = refill(game, fallen, mask);
    steps.push({
      index,
      before,
      lines: lineIds.map((id) => ({ id, dir: id[0] === 'r' ? 'row' : 'col' })),
      combo: [...combo.values()],
      cleared: [...cleared.values()],
      base,
      bonus,
      quartets,
      multiplier,
      points,
      after: fallen,
      entered,
    });
    grid = fallen;
  }
  return steps;
}

/** Torna a repartir les fitxes numerades d'unes caselles fins que no hi hagi combinacions i quedi joc. */
function reroll(grid: Grid, mask: Mask, rack: Rack, cells: readonly Pos[], rng: Rng, tries: number): boolean {
  const before = cells.map((p) => grid[p.row]![p.col] as TilePiece);
  for (let k = 0; k < tries; k++) {
    cells.forEach((p, i) => {
      const old = before[i]!;
      grid[p.row]![p.col] = isJoker(old) ? old : randomTile(rng, old.id);
    });
    if (!findCombos(grid, mask).length && hasPlay(grid, mask, rack)) return true;
  }
  cells.forEach((p, i) => (grid[p.row]![p.col] = before[i]!));
  return false;
}

/** «Canvia-les totes» i la sortida gratuïta: totes les fitxes numerades del tauler, de nou. */
function reshuffle(grid: Grid, mask: Mask, rack: Rack, rng: Rng): boolean {
  const cells = activeCells(mask).filter((p) => !isJoker(grid[p.row]![p.col] as TilePiece));
  for (let k = 0; k < 400; k++) {
    for (const p of cells) {
      const old = grid[p.row]![p.col] as TilePiece;
      let tile = randomTile(rng, old.id);
      for (let j = 0; j < 30; j++) {
        grid[p.row]![p.col] = tile;
        if (!closesCombo(grid, mask, p)) break;
        tile = randomTile(rng, old.id);
      }
    }
    if (!findCombos(grid, mask).length && hasPlay(grid, mask, rack)) return true;
  }
  return false;
}

/**
 * El final d'una jugada: el comodí de reserva (si en queda algun moviment i
 * hi ha lloc) i, si no queda joc, l'ajust de les fitxes que encara no s'han
 * ensenyat o, si no n'hi ha prou, el desbloqueig gratuït.
 */
function settle(game: Game, mask: Mask, steps: Step[]): { joker: Pos | null; adjusted: Pos[]; unblocked: boolean } {
  const grid = game.grid;
  let joker: Pos | null = null;
  if (game.reserve > 0 && game.movesLeft > 0 && countJokers(grid, game.rack) < JOKERS.max) {
    const where = positionsById(grid);
    const fresh = steps.flatMap((s) => s.entered).filter((e) => !e.previewed);
    const candidates = [...new Set(fresh.map((e) => e.id))]
      .map((id) => where.get(id))
      .filter((p): p is Pos => !!p && !isJoker(grid[p.row]![p.col] as TilePiece))
      .sort((a, b) => key(a) - key(b))
      .filter((p) => {
        const before = grid[p.row]![p.col] as TilePiece;
        grid[p.row]![p.col] = { ...before, special: 'comodi' };
        const ok = !findCombos(grid, mask, linesThrough(p)).length && hasPlay(grid, mask, game.rack);
        grid[p.row]![p.col] = before;
        return ok;
      });
    if (candidates.length) {
      joker = candidates[pick(game.aux, candidates.length)]!;
      const before = grid[joker.row]![joker.col] as TilePiece;
      grid[joker.row]![joker.col] = { ...before, special: 'comodi' };
      game.reserve = 0;
    }
  }
  let adjusted: Pos[] = [];
  let unblocked = false;
  if (game.movesLeft > 0 && !hasPlay(grid, mask, game.rack)) {
    // Primer, només les fitxes del darrer pas que no s'havien ensenyat.
    const where = positionsById(grid);
    const last = steps.at(-1)?.entered ?? [];
    const hidden = last
      .filter((e) => !e.previewed)
      .map((e) => where.get(e.id))
      .filter((p): p is Pos => !!p && !(joker && samePos(p, joker)));
    if (hidden.length && reroll(grid, mask, game.rack, hidden, game.aux, 60)) adjusted = hidden;
    else {
      reshuffle(grid, mask, game.rack, game.aux);
      adjusted = activeCells(mask);
      unblocked = true;
    }
  }
  return { joker, adjusted, unblocked };
}

function finishMove(
  game: Game,
  mask: Mask,
  placed: Grid,
  record: Omit<MoveRecord, 'direct' | 'chain' | 'lines' | 'quartets' | 'chainSteps' | 'boosted'>,
): PlayResult {
  const boosted = game.boost > 0;
  const steps = cascade(game, placed, mask, boosted);
  game.grid = cloneGrid(steps.at(-1)!.after);
  const direct = steps[0]!.points;
  const chain = steps.slice(1).reduce((s, x) => s + x.points, 0);
  game.movesLeft--;
  if (boosted) game.boost--;
  game.score += direct + chain;
  game.direct += direct;
  game.chain += chain;
  game.best = Math.max(game.best, direct + chain);
  game.quartets += steps[0]!.quartets;
  if (steps[0]!.lines.length >= 2) game.doubles++;
  game.longestChain = Math.max(game.longestChain, steps.length - 1);
  const { joker, adjusted, unblocked } = settle(game, mask, steps);
  if (joker) game.jokersIn.push({ move: record.n, pos: joker });
  game.record.push({
    ...record,
    direct,
    chain,
    lines: steps[0]!.lines.length,
    quartets: steps[0]!.quartets,
    chainSteps: steps.length - 1,
    boosted,
    ...(joker ? { joker } : {}),
    ...(unblocked ? { unblocked } : {}),
  });
  if (game.movesLeft === 0) game.finished = true;
  return { game, steps, placed, points: direct + chain, joker, adjusted, unblocked };
}

/** Per què no s'ha pogut fer una acció (o null si s'ha fet). */
export type Refusal = 'acabada' | 'no-veines' | 'no-combina' | 'sense-usos' | 'sense-moviments';

export type Outcome = { ok: true; result: PlayResult } | { ok: false; why: Refusal };

/**
 * Intercanvia dues fitxes veïnes del tauler. Si no combinen, no passa res
 * (ni es gasta cap moviment ni es toca l'atzar).
 */
export function playSwap(source: Game, a: Pos, b: Pos): Outcome {
  if (source.finished) return { ok: false, why: 'acabada' };
  const mask = shapeMask(source.shape);
  if (!areAdjacent(a, b)) return { ok: false, why: 'no-veines' };
  if (!swapLines(source.grid, mask, a, b)) return { ok: false, why: 'no-combina' };
  const game = clone(source);
  game.actions.push({ t: 'swap', a, b });
  const placed = swappedGrid(game.grid, a, b);
  return { ok: true, result: finishMove(game, mask, placed, { n: TOTAL_MOVES - game.movesLeft + 1, kind: 'swap', a, b }) };
}

function placeRackTile(game: Game, slot: number, at: Pos, tile: TilePiece) {
  const replaced = game.grid[at.row]![at.col] as TilePiece;
  const placed = placedGrid(game.grid, at, { ...tile, id: `${tile.id}-t${game.nextId}` });
  const recovered = toRack(replaced, slot, game.nextId++);
  game.rack = { ...game.rack, tiles: game.rack.tiles.map((t, i) => (i === slot ? recovered : t)) };
  game.rackPlays++;
  return { placed, recovered, replaced };
}

/**
 * Baixa la fitxa `slot` del faristol a `at`: ha de formar part d'una
 * combinació. La fitxa del tauler va al mateix lloc del faristol abans
 * d'esborrar res (no puntua) i la jugada es resol com un intercanvi.
 */
export function playRack(source: Game, slot: number, at: Pos): Outcome {
  if (source.finished) return { ok: false, why: 'acabada' };
  const mask = shapeMask(source.shape);
  const tile = source.rack.tiles[slot];
  if (!tile || !dropLines(source.grid, mask, at, tile)) return { ok: false, why: 'no-combina' };
  const game = clone(source);
  game.actions.push({ t: 'rack', slot, at });
  const { placed, recovered, replaced } = placeRackTile(game, slot, at, tile);
  const result = finishMove(game, mask, placed, {
    n: TOTAL_MOVES - game.movesLeft + 1,
    kind: 'rack',
    slot,
    at,
    placed: pieceInfo(tile),
    recovered: pieceInfo(replaced),
  });
  return { ok: true, result: { ...result, recovered: { slot, tile: recovered } } };
}

/**
 * «Intercanvi lliure»: canvia dues fitxes veïnes del tauler sense combinar.
 * Si l'intercanvi ja combina, és una jugada normal i l'ajuda es conserva.
 */
export function freeSwap(source: Game, a: Pos, b: Pos): Outcome {
  if (source.finished) return { ok: false, why: 'acabada' };
  const mask = shapeMask(source.shape);
  if (!areAdjacent(a, b) || !isActive(mask, a) || !isActive(mask, b)) return { ok: false, why: 'no-veines' };
  if (swapLines(source.grid, mask, a, b)) return playSwap(source, a, b);
  if (source.helps.lliure <= 0) return { ok: false, why: 'sense-usos' };
  const game = clone(source);
  game.actions.push({ t: 'lliure', a, b });
  game.helps.lliure--;
  game.helpLog.push({ help: 'lliure', move: TOTAL_MOVES - game.movesLeft + 1 });
  game.grid = swappedGrid(game.grid, a, b);
  let unblocked = false;
  if (!hasPlay(game.grid, mask, game.rack)) {
    reshuffle(game.grid, mask, game.rack, game.aux);
    unblocked = true;
  }
  return { ok: true, result: { game, steps: [], placed: game.grid, points: 0, joker: null, adjusted: unblocked ? activeCells(mask) : [], unblocked } };
}

/**
 * «Canvia-les totes»: les fitxes numerades del tauler, de nou (la forma, els
 * comodins, el faristol, les previsions i els comptadors no canvien).
 */
export function changeAll(source: Game): Outcome {
  if (source.finished) return { ok: false, why: 'acabada' };
  if (source.helps.canvi <= 0) return { ok: false, why: 'sense-usos' };
  const mask = shapeMask(source.shape);
  const game = clone(source);
  game.actions.push({ t: 'canvi' });
  game.helps.canvi--;
  game.helpLog.push({ help: 'canvi', move: TOTAL_MOVES - game.movesLeft + 1 });
  reshuffle(game.grid, mask, game.rack, game.aux);
  return { ok: true, result: { game, steps: [], placed: game.grid, points: 0, joker: null, adjusted: activeCells(mask), unblocked: false } };
}

/** «Cadenes ×2»: les 4 jugades vàlides següents dupliquen els punts de les cascades. */
export function boostChains(source: Game): Outcome {
  if (source.finished) return { ok: false, why: 'acabada' };
  if (source.helps.cadenes <= 0) return { ok: false, why: 'sense-usos' };
  const game = clone(source);
  game.actions.push({ t: 'cadenes' });
  game.helps.cadenes--;
  game.helpLog.push({ help: 'cadenes', move: TOTAL_MOVES - game.movesLeft + 1 });
  game.boost = CHAIN_BOOST.moves;
  return { ok: true, result: { game, steps: [], placed: game.grid, points: 0, joker: null, adjusted: [], unblocked: false } };
}

/** Compara el resultat complet de cada jugada sobre còpies de la mateixa partida.
 * En cas d'empat es manté la primera opció, també quan es reprèn la partida. */
export function suggestMove(game: Game): BoardMove | RackDrop | undefined {
  if (game.finished) return undefined;
  const mask = shapeMask(game.shape);
  let best: BoardMove | RackDrop | undefined;
  let max = -1;
  for (const move of [...boardMoves(game.grid, mask), ...rackDrops(game.grid, mask, game.rack)]) {
    // La puntuació queda fixada abans de preparar el torn següent.
    const trial = clone(game);
    const placed = 'slot' in move
      ? placeRackTile(trial, move.slot, move.at, trial.rack.tiles[move.slot]!).placed
      : swappedGrid(trial.grid, move.a, move.b);
    const points = cascade(trial, placed, mask, trial.boost > 0).reduce((sum, step) => sum + step.points, 0);
    if (points > max) {
      best = move;
      max = points;
    }
  }
  return best;
}

function useHint(source: Game): Outcome {
  if (source.finished) return { ok: false, why: 'acabada' };
  if (!source.helps.pista) return { ok: false, why: 'sense-usos' };
  const hint = suggestMove(source);
  if (!hint) return { ok: false, why: 'sense-moviments' };
  const game = clone(source);
  game.actions.push({ t: 'pista' });
  game.helps.pista--;
  game.helpLog.push({ help: 'pista', move: TOTAL_MOVES - game.movesLeft + 1 });
  return { ok: true, result: { game, hint, steps: [], placed: game.grid, points: 0, joker: null, adjusted: [], unblocked: false } };
}

/** Aplica una acció de l'historial (per reproduir una partida). */
export function applyAction(game: Game, action: Action): Outcome {
  switch (action.t) {
    case 'swap':
      return playSwap(game, action.a, action.b);
    case 'rack':
      return playRack(game, action.slot, action.at);
    case 'lliure':
      return freeSwap(game, action.a, action.b);
    case 'canvi':
      return changeAll(game);
    case 'pista':
      return useHint(game);
    case 'cadenes':
      return boostChains(game);
  }
}

/** Torna a jugar una partida des del principi amb les mateixes accions. */
export function replay(start: NewGame, actions: readonly Action[]): Game {
  let game = createGame(start);
  for (const action of actions) {
    const out = applyAction(game, action);
    if (out.ok) game = out.result.game;
  }
  return game;
}

/** La jugada en curs (1–15). */
export const moveNumber = (game: Game) => TOTAL_MOVES - game.movesLeft + 1;

/** Hi ha una combinació feta al tauler (no hauria de passar mai entre jugades). */
export const hasStandingCombos = (game: Game) => findCombos(game.grid, shapeMask(game.shape)).length > 0;

/** Fitxa a fitxa (per a les proves i el simulador): el valor que tindria esborrar unes caselles. */
export function sumOf(grid: Grid, cells: readonly Pos[]): number {
  return cells.reduce((s, p) => {
    const piece = grid[p.row]![p.col];
    return piece && piece.kind === 'tile' ? s + pieceValue(piece) : s;
  }, 0);
}
