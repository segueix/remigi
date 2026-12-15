/**
 * Remidoku: el trencaclosques de deducció amb les fitxes del Remigi.
 *
 * Un tauler amb caselles obertes i caselles fosques (separacions). Cada tira
 * de tres caselles obertes seguides o més, en fila o en columna, ha de ser una
 * combinació del Remigi:
 *
 * - **trio** (o quartet): el mateix número en colors diferents, de 3 o 4 fitxes;
 * - **escala**: el mateix color i números seguits que pugen d'esquerra a dreta
 *   o de dalt a baix.
 *
 * Totes les fitxes són mòbils. Des del faristol només entren en un buit.
 * Les pistes numèriques són fixes. Les fitxes poden tornar al faristol.
 * El generador descarta les disposicions amb més d'una solució per valor.
 */
import type { TileColor } from '@remigi/core';

/** Una fitxa del Remidoku: número i color (no hi ha comodins). */
export interface RTile {
  n: number;
  c: TileColor;
}

export type LevelId = 'normal' | 'dificil';

export interface Level {
  id: LevelId;
  name: string;
  /** Mida del tauler (quadrat). */
  size: number;
  /** Números de l'1 a `maxN`. */
  maxN: number;
  colors: readonly TileColor[];
  /** La tira més llarga (les de 5 o més només poden ser escales). */
  maxRun: number;
  /** Quina part del tauler queda oberta, més o menys. */
  density: number;
}

const FOUR: readonly TileColor[] = ['red', 'blue', 'black', 'orange'];
export const LEVELS: Record<LevelId, Level> = {
  normal: { id: 'normal', name: 'Mitjà', size: 5, maxN: 6, colors: FOUR, maxRun: 4, density: 0.6 },
  dificil: { id: 'dificil', name: 'Difícil', size: 6, maxN: 7, colors: FOUR, maxRun: 4, density: 0.58 },
};

/** Còpies de cada fitxa, com al sac del Remigi (dues baralles). */
export const COPIES = 2;

export interface Puzzle {
  size: number;
  maxN: number;
  colors: readonly TileColor[];
  /** Per casella (fila × mida + columna): oberta o fosca. */
  open: boolean[];
  /** La solució de cada casella oberta (null a les fosques). */
  solution: (RTile | null)[];
  /** Les tires de 3 o més caselles, en ordre de lectura. */
  runs: number[][];
  /** Totes les fitxes, incloses les que comencen al tauler. */
  pool: RTile[];
  /** On comença cada fitxa mòbil: casella → índex de `pool`. */
  start: Record<number, number>;
  clues: Record<number, number>;
}

/* ---------- Atzar amb llavor ---------- */

/** Llavor de 32 bits a partir d'un text (FNV-1a). */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export type Rng = () => number;

/** Mulberry32: ràpid, prou bo i igual a tots els navegadors. */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(rng: Rng, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const randInt = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

/* ---------- Fitxes ---------- */

export const tileKey = (t: RTile): string => `${t.c}:${t.n}`;
export const sameTile = (a: RTile | null | undefined, b: RTile | null | undefined): boolean =>
  !!a && !!b && a.n === b.n && a.c === b.c;

const COLOR_ORDER: readonly TileColor[] = ['red', 'blue', 'black', 'orange'];
export function compareTiles(a: RTile, b: RTile): number {
  return COLOR_ORDER.indexOf(a.c) - COLOR_ORDER.indexOf(b.c) || a.n - b.n;
}

/* ---------- Tires ---------- */

/** Les tires màximes d'un tauler (horitzontals primer), amb la seva llargada. */
export function maximalRuns(open: boolean[], size: number): number[][] {
  const runs: number[][] = [];
  for (let horizontal = 1; horizontal >= 0; horizontal--) {
    for (let a = 0; a < size; a++) {
      let cur: number[] = [];
      for (let b = 0; b <= size; b++) {
        const idx = horizontal ? a * size + b : b * size + a;
        if (b < size && open[idx]) cur.push(idx);
        else {
          if (cur.length) runs.push(cur);
          cur = [];
        }
      }
    }
  }
  return runs;
}

export type RunStatus = 'ok' | 'partial' | 'error';
export type RunKind = 'trio' | 'escala';

/**
 * Com està una tira: `ok` si és plena i és una combinació, `error` si les
 * fitxes que hi ha ja no poden fer ni trio ni escala, i `partial` si encara hi
 * falten fitxes però les que hi són poden acabar fent-ne una.
 */
export function runStatus(tiles: readonly (RTile | null)[], maxN: number): RunStatus {
  const complete = tiles.every(Boolean);
  if (canBeTrio(tiles) || canBeEscala(tiles, maxN)) return complete ? 'ok' : 'partial';
  return 'error';
}

function canBeTrio(tiles: readonly (RTile | null)[]): boolean {
  if (tiles.length > 4) return false;
  const filled = tiles.filter((t): t is RTile => !!t);
  if (filled.length === 0) return true;
  const n = filled[0].n;
  const colors = new Set(filled.map((t) => t.c));
  return filled.every((t) => t.n === n) && colors.size === filled.length;
}

function canBeEscala(tiles: readonly (RTile | null)[], maxN: number): boolean {
  let start: number | null = null;
  let color: TileColor | null = null;
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    if (!t) continue;
    if (color === null) {
      color = t.c;
      start = t.n - i;
    } else if (t.c !== color || t.n - i !== start) return false;
  }
  if (start === null) return true;
  return start >= 1 && start + tiles.length - 1 <= maxN;
}

/** Quina combinació fa una tira plena i correcta. */
export function runKind(tiles: readonly RTile[]): RunKind {
  return tiles.every((t) => t.n === tiles[0].n) ? 'trio' : 'escala';
}

/* ---------- Forma del tauler ---------- */

function patternValid(open: boolean[], size: number, maxRun: number, maxSquares = Infinity): boolean {
  if (squares(open, size) > maxSquares) return false;
  return maximalRuns(open, size).every((run) => run.length === 1 || (run.length >= 3 && run.length <= maxRun));
}

/** Quants quadrats de 2×2 caselles obertes hi ha: com menys, més aspecte de mots encreuats. */
function squares(open: boolean[], size: number): number {
  let n = 0;
  for (let r = 0; r + 1 < size; r++)
    for (let c = 0; c + 1 < size; c++) {
      const i = r * size + c;
      if (open[i] && open[i + 1] && open[i + size] && open[i + size + 1]) n++;
    }
  return n;
}

/**
 * Una forma de mots encreuats: es comença per una tira i s'hi van encreuant
 * tires de 3 o més caselles fins que n'hi ha prou d'obertes. Mai no queda cap
 * tira de 2 (no seria ni combinació ni casella sola), i totes les caselles són
 * d'alguna tira de 3 o més.
 */
export function makePattern(rng: Rng, level: Level): boolean[] {
  const { size, maxRun } = level;
  if (level.density >= 1) return new Array(size * size).fill(true);
  const maxSquares = Math.max(1, size - 3);
  const target = Math.round(size * size * level.density);
  for (let attempt = 0; attempt < 200; attempt++) {
    const open = new Array<boolean>(size * size).fill(false);
    let count = 0;
    const place = (cells: number[]) => {
      for (const c of cells) if (!open[c]) count++, (open[c] = true);
    };
    const segment = (horizontal: boolean, r: number, c: number, len: number) =>
      Array.from({ length: len }, (_, k) => (horizontal ? r * size + c + k : (r + k) * size + c));
    {
      const horizontal = rng() < 0.5;
      const len = Math.min(size, randInt(rng, 3, maxRun));
      const fixedAxis = randInt(rng, 0, size - 1);
      const startAxis = randInt(rng, 0, size - len);
      place(horizontal ? segment(true, fixedAxis, startAxis, len) : segment(false, startAxis, fixedAxis, len));
    }
    for (let tries = 0; tries < 600 && count < target; tries++) {
      const opened = open.map((o, i) => (o ? i : -1)).filter((i) => i >= 0);
      const anchor = opened[Math.floor(rng() * opened.length)];
      const ar = Math.floor(anchor / size);
      const ac = anchor % size;
      const horizontal = rng() < 0.5;
      const len = Math.min(size, randInt(rng, 3, maxRun));
      const along = horizontal ? ac : ar;
      const lo = Math.max(0, along - len + 1);
      const hi = Math.min(along, size - len);
      if (lo > hi) continue;
      const from = randInt(rng, lo, hi);
      const cells = horizontal ? segment(true, ar, from, len) : segment(false, from, ac, len);
      if (cells.every((c) => open[c])) continue;
      const next = open.slice();
      for (const c of cells) next[c] = true;
      if (!patternValid(next, size, maxRun, maxSquares)) continue;
      place(cells);
    }
    if (count >= target * 0.9) return open;
  }
  throw new Error('No s’ha pogut fer la forma del tauler.');
}

/* ---------- Solució ---------- */

interface Grid {
  size: number;
  open: boolean[];
  runs: number[][];
  /** Per casella, les tires de què forma part. */
  cellRuns: number[][];
}

function makeGrid(open: boolean[], size: number): Grid {
  const runs = maximalRuns(open, size).filter((r) => r.length >= 3);
  const cellRuns: number[][] = open.map(() => []);
  runs.forEach((run, i) => run.forEach((c) => cellRuns[c].push(i)));
  return { size, open, runs, cellRuns };
}

function allTiles(level: Level): RTile[] {
  const out: RTile[] = [];
  for (const c of level.colors) for (let n = 1; n <= level.maxN; n++) out.push({ n, c });
  return out;
}

/**
 * Omple el tauler amb una solució a l'atzar (com a molt dues còpies de cada
 * fitxa). A cada pas tria la casella amb menys fitxes possibles segons les
 * seves tires, i en prova les opcions en ordre aleatori.
 */
function fillSolution(rng: Rng, grid: Grid, level: Level): (RTile | null)[] | null {
  const values: (RTile | null)[] = grid.open.map(() => null);
  const left = new Map<string, number>();
  for (const t of allTiles(level)) left.set(tileKey(t), COPIES);
  const cells = grid.open.map((o, i) => (o ? i : -1)).filter((i) => i >= 0);
  let budget = 200;
  const rec = (filled: number): boolean => {
    if (filled === cells.length) return true;
    if (--budget < 0) return false;
    const perRun = grid.runs.map((run) => runOptions(run, values, left, level.colors, level.maxN, null));
    let best = -1;
    let bestSet: Set<string> | null = null;
    for (const cell of shuffle(rng, cells.filter((c) => !values[c]))) {
      const sets = grid.cellRuns[cell].map((ri) => perRun[ri][grid.runs[ri].indexOf(cell)]);
      const set: Set<string> = sets.length
        ? new Set([...sets[0]].filter((k) => sets.every((o) => o.has(k))))
        : new Set([...left].filter(([, n]) => n > 0).map(([k]) => k));
      if (set.size === 0) return false;
      if (!bestSet || set.size < bestSet.size) {
        best = cell;
        bestSet = set;
      }
    }
    for (const key of shuffle(rng, [...bestSet!])) {
      values[best] = keyToTile(key);
      left.set(key, left.get(key)! - 1);
      if (rec(filled + 1)) return true;
      left.set(key, left.get(key)! + 1);
      values[best] = null;
    }
    return false;
  };
  return rec(0) ? values : null;
}

/**
 * Les fitxes possibles a cada posició d'una tira, mirant només les fitxes
 * conegudes i (si n'hi ha) els dominis de les caselles buides.
 */
function runOptions(
  run: number[],
  known: (RTile | null)[],
  left: Map<string, number>,
  colors: readonly TileColor[],
  maxN: number,
  domains: Map<number, Set<string>> | null,
): Set<string>[] {
  const out = run.map(() => new Set<string>());
  const holes: number[] = [];
  const fixed: [number, string][] = [];
  for (let j = 0; j < run.length; j++) {
    const tile = known[run[j]];
    if (tile) fixed.push([j, tileKey(tile)]);
    else holes.push(j);
  }
  if (!holes.length) return out;
  const catalog = runCatalog(colors, maxN, run.length);
  // Una fitxa coneguda ja descarta la majoria de les combinacions.
  const choices = fixed.length ? catalog.bySlot[fixed[0][0]].get(fixed[0][1]) ?? [] : catalog.all;
  option: for (const keys of choices) {
    for (let i = 1; i < fixed.length; i++)
      if (keys[fixed[i][0]] !== fixed[i][1]) continue option;
    for (const j of holes) {
      if (!left.get(keys[j])) continue option;
      const allowed = domains?.get(run[j]);
      if (allowed && !allowed.has(keys[j])) continue option;
    }
    for (const j of holes) out[j].add(keys[j]);
  }
  return out;
}

interface Catalog {
  all: string[][];
  bySlot: Map<string, string[][]>[];
}

// Només es desen combinacions legals, mai candidats d'una partida. L'ordre
// d'inserció és el del generador original per conservar les llavors del diari.
const catalogs = new Map<string, Catalog>();
function runCatalog(colors: readonly TileColor[], maxN: number, len: number): Catalog {
  const key = `${colors.join(',')}/${maxN}/${len}`;
  const cached = catalogs.get(key);
  if (cached) return cached;
  const all: string[][] = [];
  for (const c of colors)
    for (let n = 1; n + len - 1 <= maxN; n++)
      all.push(Array.from({ length: len }, (_, j) => tileKey({ c, n: n + j })));
  const groups = (n: number, used: TileColor[]) => {
    if (used.length === len) {
      all.push(used.map((c) => tileKey({ c, n })));
      return;
    }
    for (const c of colors) if (!used.includes(c)) groups(n, [...used, c]);
  };
  if (len <= 4 && len <= colors.length) for (let n = 1; n <= maxN; n++) groups(n, []);
  const bySlot = Array.from({ length: len }, () => new Map<string, string[][]>());
  for (const row of all) row.forEach((value, j) => {
    const bucket = bySlot[j].get(value);
    if (bucket) bucket.push(row);
    else bySlot[j].set(value, [row]);
  });
  const result = { all, bySlot };
  catalogs.set(key, result);
  return result;
}

const keyToTile = (key: string): RTile => {
  const [c, n] = key.split(':');
  return { c: c as TileColor, n: Number(n) };
};

/** Que no siguin totes trios o totes escales (als taulers de 5 o més). */
function hasVariety(grid: Grid, solution: (RTile | null)[], level: Level): boolean {
  if (level.size < 5) return true;
  const kinds = grid.runs.map((run) => runKind(run.map((c) => solution[c]!)));
  const trios = kinds.filter((k) => k === 'trio').length;
  return trios >= 2 && kinds.length - trios >= 2;
}

/** Cerca fins a dues solucions. Les còpies idèntiques no es distingeixen.
 * Si s'esgota el pressupost també es descarta el tauler. */
export function uniqueSolution(p: Puzzle): boolean {
  const values = p.open.map((): RTile | null => null);
  const left = new Map<string, number>();
  for (const tile of p.pool) left.set(tileKey(tile), (left.get(tileKey(tile)) ?? 0) + 1);
  let solutions = 0;
  let budget = 3000;
  function search(remaining: number) {
    if (--budget < 0 || solutions > 1) return;
    if (!remaining) {
      solutions++;
      return;
    }
    const candidates = new Map<number, Set<string>>();
    for (const run of p.runs) {
      if (run.every((c) => values[c])) continue;
      const options = runOptions(run, values, left, p.colors, p.maxN, candidates);
      for (let j = 0; j < run.length; j++) {
        if (values[run[j]]) continue;
        if (!options[j].size) return;
        candidates.set(run[j], options[j]);
      }
    }
    let best = -1;
    for (const [c, keys] of candidates)
      if (best < 0 || keys.size < candidates.get(best)!.size) best = c;
    if (best === -1) return;
    for (const key of candidates.get(best)!) {
      values[best] = keyToTile(key);
      left.set(key, left.get(key)! - 1);
      search(remaining - 1);
      left.set(key, left.get(key)! + 1);
      values[best] = null;
      if (solutions > 1 || budget < 0) break;
    }
  }
  search(p.pool.length);
  return solutions === 1 && budget >= 0;
}

export function adjacent(p: Puzzle, a: number, b: number): boolean {
  return !!p.open[a] && !!p.open[b] &&
    Math.abs(a % p.size - b % p.size) + Math.abs(Math.floor(a / p.size) - Math.floor(b / p.size)) === 1;
}

export function neighbours(p: Puzzle, cell: number): number[] {
  return [cell - 1, cell + 1, cell - p.size, cell + p.size].filter((c) => adjacent(p, cell, c));
}

export interface GenerateOptions {
  clues: number;
  /** Mínim de fitxes per posar: les formes més petites es descarten (el dau del tauler a l'atzar). */
  minTiles?: number;
}

/** Conserva les ubicacions de les pistes, però només revela el número. */
function assignClues(p: Puzzle, rng: Rng, { clues }: GenerateOptions) {
  const cells = p.open.flatMap((open, c) => open ? [c] : []);
  const rows = new Set<number>();
  p.clues = {};
  const a = shuffle(rng, cells.filter(c => p.open[c + p.size]))[0];
  const first = a === undefined ? [] : [a, a + p.size];
  for (const c of [...first, ...shuffle(rng, cells)]) {
    if (rows.size >= clues) break;
    const row = Math.floor(c / p.size);
    if (rows.has(row)) continue;
    rows.add(row);
    p.clues[c] = p.solution[c]!.n;
  }
}

export function generatePuzzle(level: Level, seed: number, options: GenerateOptions): Puzzle {
  const rng = makeRng(seed);
  for (let shape = 0; shape < 16; shape++) {
    const open = makePattern(rng, level);
    if (options.minTiles && open.filter(Boolean).length < options.minTiles) continue;
    const grid = makeGrid(open, level.size);
    for (let fill = 0; fill < 4; fill++) {
      const solution = fillSolution(rng, grid, level);
      if (!solution || !hasVariety(grid, solution, level)) continue;
      const pool = solution.filter((v): v is RTile => v !== null).sort(compareTiles);
      const p: Puzzle = { size: level.size, maxN: level.maxN, colors: level.colors,
        open, solution, runs: grid.runs, pool, start: {}, clues: {} };
      if (uniqueSolution(p)) { assignClues(p, rng, options); return p; }
    }
  }
  // Reserva amb solució única provada als dos formats. Es manté la barreja
  // del dia també sense xarxa.
  if (seed === 0) throw new Error('No s’ha trobat cap tauler únic.');
  const reserve = generatePuzzle(level, 0, { clues: options.clues });
  assignClues(reserve, rng, options);
  return reserve;
}

/* ---------- Partida ---------- */

/** On és cada fitxa del faristol: casella → índex de `pool`. */
export type Placement = Record<number, number>;

/** La fitxa que es veu a cada casella. */
export function boardTiles(p: Puzzle, placed: Placement): (RTile | null)[] {
  return p.open.map((o, c) => {
    if (!o) return null;
    const id = placed[c];
    return id === undefined ? null : p.pool[id];
  });
}

export interface BoardCheck {
  statuses: RunStatus[];
  /** Combinacions fetes (tires plenes i correctes). */
  done: number;
  solved: boolean;
  /** Possibles conflictes locals, només amb el tauler ple. */
  errorCells: Set<number>;
}

/** Si els números ja formen una escala del mateix color, comprova'n l'ordre.
 * Altrament conserva el màxim de fitxes compatibles. En cas d'empat,
 * marca totes les alternatives (p. ex. les dues còpies d'un color repetit).
 */
function suspects(line: RTile[], maxN: number): number[] {
  const positions = line.map((_, i) => i);
  const sorted = [...line].sort((a, b) => a.n - b.n);
  if (canBeEscala(sorted, maxN)) return positions.filter(i => line[i].n !== sorted[i].n);

  // Amb tres o quatre caselles hi ha com a màxim 15 subconjunts no buits.
  let best = line.length;
  let candidates = new Set<number>();
  for (let mask = 1; mask < (1 << line.length); mask++) {
    const removed = positions.filter(i => mask & (1 << i));
    if (removed.length > best) continue;
    const rest = line.map((tile, i) => mask & (1 << i) ? null : tile);
    if (runStatus(rest, maxN) === 'error') continue;
    if (removed.length < best) {
      best = removed.length;
      candidates = new Set<number>();
    }
    removed.forEach(i => candidates.add(i));
  }
  return [...candidates];
}

export function checkBoard(p: Puzzle, placed: Placement): BoardCheck {
  const tiles = boardTiles(p, placed);
  const errorCells = new Set<number>();
  const full = p.open.every((o, c) => !o || tiles[c]) && rackIds(p, placed).length === 0;
  if (!full) return { statuses: p.runs.map(() => 'partial'), done: 0, solved: false, errorCells };

  const statuses = p.runs.map(run => {
    const line = run.map(c => tiles[c]!);
    const status = runStatus(line, p.maxN);
    if (status === 'error') {
      for (const i of suspects(line, p.maxN)) errorCells.add(run[i]);
    }
    return status;
  });
  const done = statuses.filter(s => s === 'ok').length;
  return { statuses, done, solved: done === p.runs.length, errorCells };
}

/** Les fitxes que són al faristol (no posades). */
export function rackIds(p: Puzzle, placed: Placement): number[] {
  const used = new Set(Object.values(placed));
  return p.pool.map((_, i) => i).filter((i) => !used.has(i));
}

/** També es fa servir per marcar els destins sense copiar el tauler a cada casella. */
export function canPlace(p: Puzzle, placed: Placement, id: number, from: number, to: number): boolean {
  if (!p.pool[id] || !p.open[to] || (p.clues[to] && p.pool[id].n !== p.clues[to])) return false;
  const there = placed[to];
  if (from < 0) return there === undefined;
  if (there !== undefined && sameTile(p.pool[id], p.pool[there])) return false;
  return there === undefined || !p.clues[from] || p.pool[there].n === p.clues[from];
}

export const RACK = -1;
export function moveTile(p: Puzzle, placed: Placement, id: number, to: number): Placement {
  const from = p.open.findIndex((_, c) => placed[c] === id);
  if (to === RACK && from >= 0) {
    const next = { ...placed };
    delete next[from];
    return next;
  }
  if (!canPlace(p, placed, id, from, to)) return placed;
  const there = placed[to];
  const next = { ...placed, [to]: id };
  if (from >= 0) {
    if (there === undefined) delete next[from];
    else next[from] = there;
  }
  return next;
}

/** Fila i columna (comptant des d'1) d'una casella. */
export function cellPos(p: Puzzle, cell: number): { row: number; col: number } {
  return { row: Math.floor(cell / p.size) + 1, col: (cell % p.size) + 1 };
}
