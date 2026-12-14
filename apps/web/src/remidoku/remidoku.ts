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
 * On es creuen dues tires, la fitxa fa les dues combinacions alhora. Les
 * fitxes fixes són les pistes; les mòbils ja són al tauler però es poden
 * moure (algunes, les **trampes**, fan una combinació correcta en un lloc que
 * no és el seu); la resta són al faristol. S'acaba quan el faristol és buit i
 * totes les tires lliguen.
 *
 * Tot és pur i determinista a partir d'una llavor: el mateix repte del dia surt
 * igual a tots els aparells. Cada trencaclosques es comprova amb un resolutor
 * que només fa deduccions segures, de manera que té una sola solució i s'hi pot
 * arribar raonant, sense provar a cegues.
 */
import type { TileColor } from '@remigi/core';

/** Una fitxa del Remidoku: número i color (no hi ha comodins). */
export interface RTile {
  n: number;
  c: TileColor;
}

export type LevelId = 'aprenent' | 'facil' | 'normal' | 'dificil' | 'expert' | 'mestre';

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
  /** Deduccions encreuades (resolutor complet) o només directes. */
  deep: boolean;
  /** Fitxes mòbils ben posades i trampes (fitxes mòbils fora de lloc). */
  mobiles: number;
  traps: number;
}

const FOUR: readonly TileColor[] = ['red', 'blue', 'black', 'orange'];

export const LEVELS: Record<LevelId, Level> = {
  aprenent: { id: 'aprenent', name: 'Aprenent', size: 3, maxN: 3, colors: ['red', 'blue', 'black'], maxRun: 3, density: 1, deep: false, mobiles: 0, traps: 0 },
  facil: { id: 'facil', name: 'Fàcil', size: 4, maxN: 5, colors: FOUR, maxRun: 4, density: 0.62, deep: false, mobiles: 1, traps: 1 },
  normal: { id: 'normal', name: 'Normal', size: 5, maxN: 6, colors: FOUR, maxRun: 4, density: 0.6, deep: false, mobiles: 1, traps: 1 },
  dificil: { id: 'dificil', name: 'Difícil', size: 6, maxN: 7, colors: FOUR, maxRun: 4, density: 0.58, deep: true, mobiles: 2, traps: 2 },
  expert: { id: 'expert', name: 'Expert', size: 7, maxN: 9, colors: FOUR, maxRun: 4, density: 0.56, deep: true, mobiles: 2, traps: 3 },
  mestre: { id: 'mestre', name: 'Mestre', size: 8, maxN: 13, colors: FOUR, maxRun: 4, density: 0.55, deep: true, mobiles: 3, traps: 4 },
};

export const LEVEL_ORDER: readonly LevelId[] = ['aprenent', 'facil', 'normal', 'dificil', 'expert', 'mestre'];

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
  /** Caselles amb fitxa fixa (pista). */
  fixed: number[];
  /** Les fitxes que no són fixes, ordenades: l'índex n'és l'identificador. */
  pool: RTile[];
  /** On comença cada fitxa mòbil: casella → índex de `pool`. */
  start: Record<number, number>;
  /** Quines de les mòbils són trampes (casella on comencen). */
  traps: number[];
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
  let budget = 4000;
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

/* ---------- Resolutor per deducció ---------- */

/** Per què se sap quina fitxa va en una casella. */
export type Reason =
  /** Les tires de la casella només hi deixen una fitxa. */
  | { kind: 'cruïlla' }
  /** Aquesta fitxa només pot anar en aquesta casella. */
  | { kind: 'única'; copies: number }
  /** Hi porta una cadena de descarts més llarga. */
  | { kind: 'eliminació' };

export interface Deduction {
  cell: number;
  tile: RTile;
  reason: Reason;
}

interface SolveState {
  /** Fitxa coneguda de cada casella (fixes i deduïdes). */
  known: (RTile | null)[];
  /** Quantes còpies de cada fitxa queden per posar. */
  left: Map<string, number>;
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

/**
 * Els candidats de cada casella buida, tira per tira: el que hi deixa cada
 * tira mirant només les fitxes que ja se saben. És el que veu el jugador.
 */
export function directCandidates(
  p: Puzzle,
  known: (RTile | null)[],
  left: Map<string, number>,
): Map<number, { perRun: Set<string>[]; all: Set<string> }> {
  const grid = gridOf(p);
  const perRunCache = grid.runs.map((run) => runOptions(run, known, left, p.colors, p.maxN, null));
  const out = new Map<number, { perRun: Set<string>[]; all: Set<string> }>();
  p.open.forEach((o, cell) => {
    if (!o || known[cell]) return;
    const perRun = grid.cellRuns[cell].map((ri) => perRunCache[ri][grid.runs[ri].indexOf(cell)]);
    let all = new Set(perRun[0]);
    for (const s of perRun.slice(1)) all = new Set([...all].filter((k) => s.has(k)));
    out.set(cell, { perRun, all });
  });
  return out;
}

const gridCache = new WeakMap<Puzzle, Grid>();
function gridOf(p: Puzzle): Grid {
  let g = gridCache.get(p);
  if (!g) {
    g = makeGrid(p.open, p.size);
    gridCache.set(p, g);
  }
  return g;
}

/**
 * Un pas de deducció a partir del que se sap: primer les directes (una casella
 * on només encaixa una fitxa, o una fitxa que només encaixa en un lloc) i, si
 * `deep`, les que surten de creuar els candidats de tot el tauler.
 */
function nextDeduction(p: Puzzle, s: SolveState, deep: boolean): Deduction | null {
  const direct = directCandidates(p, s.known, s.left);
  for (const [cell, { all }] of direct) if (all.size === 1) return { cell, tile: keyToTile([...all][0]), reason: { kind: 'cruïlla' } };
  const hidden = hiddenSingle(s, direct);
  if (hidden) return { ...hidden, reason: { kind: 'única', copies: s.left.get(tileKey(hidden.tile))! } };
  if (!deep) return null;
  const domains = propagate(p, s, new Map([...direct].map(([c, v]) => [c, v.all])));
  if (!domains) return null;
  for (const [cell, dom] of domains) if (dom.size === 1) return { cell, tile: keyToTile([...dom][0]), reason: { kind: 'eliminació' } };
  const deepHidden = hiddenSingle(s, new Map([...domains].map(([c, all]) => [c, { all }])));
  return deepHidden ? { ...deepHidden, reason: { kind: 'eliminació' } } : null;
}

function hiddenSingle(s: SolveState, cands: Map<number, { all: Set<string> }>): { cell: number; tile: RTile } | null {
  for (const [key, count] of s.left) {
    if (count <= 0) continue;
    const where = [...cands].filter(([, v]) => v.all.has(key)).map(([c]) => c);
    if (where.length === count) return { cell: where[0], tile: keyToTile(key) };
  }
  return null;
}

/** Redueix els candidats creuant tires fins que no canvien (o null si és impossible). */
function propagate(p: Puzzle, s: SolveState, start: Map<number, Set<string>>): Map<number, Set<string>> | null {
  const grid = gridOf(p);
  const domains = new Map([...start].map(([c, d]) => [c, new Set(d)]));
  let changed = true;
  let guard = 0;
  while (changed && guard++ < 50) {
    changed = false;
    for (const run of grid.runs) {
      if (run.every((c) => s.known[c])) continue;
      const opts = runOptions(run, s.known, s.left, p.colors, p.maxN, domains);
      for (let j = 0; j < run.length; j++) {
        const dom = domains.get(run[j]);
        if (!dom) continue;
        for (const k of [...dom])
          if (!opts[j].has(k)) {
            dom.delete(k);
            changed = true;
          }
        if (dom.size === 0) return null;
      }
    }
    // Una fitxa amb tantes còpies com caselles on encaixa: hi va a totes.
    for (const [key, count] of s.left) {
      if (count <= 0) continue;
      const where = [...domains].filter(([, d]) => d.has(key));
      if (where.length < count) return null;
      if (where.length === count)
        for (const [, d] of where)
          if (d.size > 1) {
            d.clear();
            d.add(key);
            changed = true;
          }
    }
  }
  return domains;
}

function initialState(p: Puzzle, known: (RTile | null)[]): SolveState {
  const left = new Map<string, number>();
  for (const t of p.pool) left.set(tileKey(t), (left.get(tileKey(t)) ?? 0) + 1);
  known.forEach((t, cell) => {
    if (t && !p.fixed.includes(cell)) left.set(tileKey(t), (left.get(tileKey(t)) ?? 0) - 1);
  });
  return { known: known.slice(), left };
}

/**
 * Resol per deducció a partir de les fitxes fixes (i de les que es donin per
 * sabudes). Retorna els passos i si ha arribat al final.
 */
export function solveByLogic(
  p: Puzzle,
  deep: boolean,
  extraKnown: Record<number, RTile> = {},
): { solved: boolean; steps: Deduction[] } {
  const known: (RTile | null)[] = p.open.map((_, c) => (p.fixed.includes(c) ? p.solution[c] : (extraKnown[c] ?? null)));
  const s = initialState(p, known);
  const steps: Deduction[] = [];
  const empty = () => p.open.some((o, c) => o && !s.known[c]);
  while (empty()) {
    const d = nextDeduction(p, s, deep);
    if (!d) return { solved: false, steps };
    s.known[d.cell] = d.tile;
    s.left.set(tileKey(d.tile), (s.left.get(tileKey(d.tile)) ?? 0) - 1);
    steps.push(d);
  }
  return { solved: true, steps };
}

/* ---------- Generador ---------- */

export interface GenerateOptions {
  /** Més o menys trampes que les del nivell (mode Mestre). */
  traps?: number;
  mobiles?: number;
}

/** Fa un trencaclosques del nivell a partir d'una llavor (sempre el mateix per a la mateixa llavor). */
export function generatePuzzle(level: Level, seed: number, options: GenerateOptions = {}): Puzzle {
  const rng = makeRng(seed);
  for (let attempt = 0; attempt < 60; attempt++) {
    const open = makePattern(rng, level);
    const grid = makeGrid(open, level.size);
    if (grid.runs.length < 2) continue;
    const solution = fillSolution(rng, grid, level);
    if (!solution || !hasVariety(grid, solution, level)) continue;
    const puzzle = carveClues(rng, level, open, solution, grid);
    if (!puzzle) continue;
    placeMobiles(rng, puzzle, options.mobiles ?? level.mobiles, options.traps ?? level.traps);
    return puzzle;
  }
  throw new Error('No s’ha pogut fer el trencaclosques.');
}

/** Que no siguin totes trios o totes escales (als taulers de 5 o més). */
function hasVariety(grid: Grid, solution: (RTile | null)[], level: Level): boolean {
  if (level.size < 5) return true;
  const kinds = grid.runs.map((run) => runKind(run.map((c) => solution[c]!)));
  const trios = kinds.filter((k) => k === 'trio').length;
  return trios >= 2 && kinds.length - trios >= 2;
}

/** Treu pistes mentre el trencaclosques es pugui continuar resolent raonant. */
function carveClues(rng: Rng, level: Level, open: boolean[], solution: (RTile | null)[], grid: Grid): Puzzle | null {
  const cells = open.map((o, i) => (o ? i : -1)).filter((i) => i >= 0);
  let fixed = new Set(cells);
  const build = (fx: Set<number>): Puzzle => {
    const pool = cells.filter((c) => !fx.has(c)).map((c) => solution[c]!).sort(compareTiles);
    const p: Puzzle = {
      size: level.size,
      maxN: level.maxN,
      colors: level.colors,
      open,
      solution,
      runs: grid.runs,
      fixed: [...fx].sort((a, b) => a - b),
      pool,
      start: {},
      traps: [],
    };
    gridCache.set(p, grid);
    return p;
  };
  // Els nivells fàcils deixen algunes pistes de més: menys feina per començar.
  const keepExtra = level.deep ? 0 : level.id === 'aprenent' ? 1 : Math.round(cells.length * 0.08);
  for (const cell of shuffle(rng, cells.slice())) {
    const next = new Set(fixed);
    next.delete(cell);
    if (solveByLogic(build(next), level.deep).solved) fixed = next;
  }
  if (keepExtra > 0) {
    const removed = shuffle(
      rng,
      cells.filter((c) => !fixed.has(c)),
    );
    for (const c of removed.slice(0, keepExtra)) fixed.add(c);
  }
  if (fixed.size === cells.length) return null;
  const puzzle = build(fixed);
  return solveByLogic(puzzle, level.deep).solved ? puzzle : null;
}

/** Fitxes que ja surten al tauler: algunes al seu lloc i algunes trampes. */
function placeMobiles(rng: Rng, p: Puzzle, mobiles: number, traps: number): void {
  const free = new Set(p.pool.map((_, i) => i));
  const empties = () => p.open.map((o, c) => (o && !p.fixed.includes(c) && p.start[c] === undefined ? c : -1)).filter((c) => c >= 0);
  const board = (): (RTile | null)[] =>
    p.open.map((_, c) => (p.fixed.includes(c) ? p.solution[c] : p.start[c] !== undefined ? p.pool[p.start[c]] : null));
  const grid = gridOf(p);
  // Mòbils al seu lloc.
  for (let m = 0; m < mobiles; m++) {
    const cells = shuffle(rng, empties());
    const cell = cells.find((c) => [...free].some((id) => sameTile(p.pool[id], p.solution[c])));
    if (cell === undefined) break;
    const id = [...free].find((i) => sameTile(p.pool[i], p.solution[cell]))!;
    p.start[cell] = id;
    free.delete(id);
  }
  // Trampes: una fitxa del faristol en una casella que no és la seva, on fa
  // una combinació correcta (o a mig fer) amb el que hi ha al voltant.
  for (let t = 0; t < traps; t++) {
    const options: { cell: number; id: number; score: number }[] = [];
    const now = board();
    for (const cell of empties()) {
      for (const id of free) {
        const tile = p.pool[id];
        if (sameTile(tile, p.solution[cell])) continue;
        now[cell] = tile;
        const statuses = grid.cellRuns[cell].map((ri) => runStatus(grid.runs[ri].map((c) => now[c]), p.maxN));
        now[cell] = null;
        if (statuses.includes('error')) continue;
        const filledNeighbours = grid.cellRuns[cell].reduce(
          (sum, ri) => sum + grid.runs[ri].filter((c) => c !== cell && now[c]).length,
          0,
        );
        if (filledNeighbours === 0) continue;
        options.push({ cell, id, score: statuses.filter((s) => s === 'ok').length * 10 + filledNeighbours + rng() });
      }
    }
    if (!options.length) break;
    options.sort((a, b) => b.score - a.score);
    const pick = options[Math.floor(rng() * Math.min(3, options.length))];
    p.start[pick.cell] = pick.id;
    p.traps.push(pick.cell);
    free.delete(pick.id);
  }
}

/* ---------- Partida ---------- */

/** On és cada fitxa del faristol: casella → índex de `pool`. */
export type Placement = Record<number, number>;

/** La fitxa que es veu a cada casella. */
export function boardTiles(p: Puzzle, placed: Placement): (RTile | null)[] {
  return p.open.map((o, c) => {
    if (!o) return null;
    if (p.fixed.includes(c)) return p.solution[c];
    const id = placed[c];
    return id === undefined ? null : p.pool[id];
  });
}

export interface BoardCheck {
  statuses: RunStatus[];
  /** Combinacions fetes (tires plenes i correctes). */
  done: number;
  solved: boolean;
  /** Per casella: en alguna tira que no lliga, o en alguna de feta. */
  errorCells: Set<number>;
  okCells: Set<number>;
}

export function checkBoard(p: Puzzle, placed: Placement): BoardCheck {
  const tiles = boardTiles(p, placed);
  const statuses = p.runs.map((run) => runStatus(run.map((c) => tiles[c]), p.maxN));
  const errorCells = new Set<number>();
  const okCells = new Set<number>();
  p.runs.forEach((run, i) => {
    for (const c of run) {
      if (statuses[i] === 'error') errorCells.add(c);
      else if (statuses[i] === 'ok') okCells.add(c);
    }
  });
  const done = statuses.filter((s) => s === 'ok').length;
  const full = p.open.every((o, c) => !o || tiles[c]);
  return { statuses, done, solved: full && done === p.runs.length, errorCells, okCells };
}

/** Les fitxes que són al faristol (no posades). */
export function rackIds(p: Puzzle, placed: Placement): number[] {
  const used = new Set(Object.values(placed));
  return p.pool.map((_, i) => i).filter((i) => !used.has(i));
}

/**
 * Mou una fitxa: del faristol (o d'una casella) a una casella. Si la casella
 * de destí és plena, les dues fitxes s'intercanvien (o la que hi era torna al
 * faristol, si la que arriba ve del faristol).
 */
export function moveTile(p: Puzzle, placed: Placement, id: number, to: number | 'rack'): Placement {
  const next: Placement = { ...placed };
  const from = Object.keys(next).map(Number).find((c) => next[c] === id);
  if (to === 'rack') {
    if (from !== undefined) delete next[from];
    return next;
  }
  if (!p.open[to] || p.fixed.includes(to) || from === to) return next;
  const there = next[to];
  if (from !== undefined) delete next[from];
  if (there !== undefined && from !== undefined) next[from] = there;
  next[to] = id;
  return next;
}

/* ---------- Pistes ---------- */

export type Hint =
  /** Una tira no lliga: s'assenyala, amb la fitxa que hi sobra (si n'hi ha cap de mal posada). */
  | { kind: 'error'; run: number; cell: number | null; tile: RTile | null }
  /** Una trampa: una fitxa que fa una combinació però va en un altre lloc. */
  | { kind: 'fora-de-lloc'; cell: number; tile: RTile }
  /** La següent deducció: la casella, la fitxa i per què. */
  | { kind: 'deduccio'; cell: number; tile: RTile; reason: Reason; perRun: RTile[][]; source?: number }
  | { kind: 'resolt' };

/**
 * La pista que toca: primer, si alguna tira no lliga; després, la següent
 * deducció a partir de les fixes i de les fitxes ben posades (si la casella
 * té una fitxa que no hi va, es diu). Mai no fa servir fitxes mal posades per
 * raonar.
 */
export function nextHint(p: Puzzle, placed: Placement): Hint {
  const check = checkBoard(p, placed);
  if (check.solved) return { kind: 'resolt' };
  const tiles = boardTiles(p, placed);
  const bad = check.statuses.findIndex((s) => s === 'error');
  if (bad >= 0) {
    const culprit = p.runs[bad].find((c) => placed[c] !== undefined && !sameTile(tiles[c], p.solution[c]));
    return { kind: 'error', run: bad, cell: culprit ?? null, tile: culprit === undefined ? null : tiles[culprit] };
  }
  const correct: Record<number, RTile> = {};
  tiles.forEach((t, c) => {
    if (t && !p.fixed.includes(c) && sameTile(t, p.solution[c])) correct[c] = t;
  });
  const known = p.open.map((_, c) => (p.fixed.includes(c) ? p.solution[c] : (correct[c] ?? null)));
  const s = initialState(p, known);
  const d = nextDeduction(p, s, true) ?? fallbackDeduction(p, known);
  // Si la casella deduïda té una fitxa que no hi va, primer es diu això.
  const there = tiles[d.cell];
  if (there && !sameTile(there, d.tile)) return { kind: 'fora-de-lloc', cell: d.cell, tile: there };
  const direct = directCandidates(p, s.known, s.left).get(d.cell);
  const perRun = (direct?.perRun ?? []).map((set) => [...set].map(keyToTile).sort(compareTiles));
  // Quan el faristol no en té cap còpia, assenyala la mòbil que cal recuperar.
  const source = rackIds(p, placed).some((i) => sameTile(p.pool[i], d.tile))
    ? undefined
    : misplacedCopy(p, placed, d.tile);
  return { kind: 'deduccio', cell: d.cell, tile: d.tile, reason: d.reason, perRun, source };
}

function fallbackDeduction(p: Puzzle, known: (RTile | null)[]): Deduction {
  const cell = p.open.findIndex((o, c) => o && !known[c]);
  return { cell, tile: p.solution[cell]!, reason: { kind: 'eliminació' } };
}

function misplacedCopy(p: Puzzle, placed: Placement, tile: RTile): number | undefined {
  return Object.keys(placed)
    .map(Number)
    .find((c) => sameTile(p.pool[placed[c]], tile) && !sameTile(p.solution[c], tile));
}

/** Posa la fitxa de la pista al seu lloc (la treu d'on sigui si cal). */
export function applyHint(p: Puzzle, placed: Placement, cell: number, tile: RTile): Placement {
  let next: Placement = { ...placed };
  if (next[cell] !== undefined && !sameTile(p.pool[next[cell]], tile)) delete next[cell];
  if (next[cell] !== undefined) return next;
  const rack = rackIds(p, next).find((i) => sameTile(p.pool[i], tile));
  if (rack !== undefined) return moveTile(p, next, rack, cell);
  // Totes les còpies són al tauler: es pren la que està mal posada.
  const wrong = misplacedCopy(p, next, tile);
  if (wrong === undefined) return next;
  const id = next[wrong];
  next = { ...next };
  delete next[wrong];
  next[cell] = id;
  return next;
}

/** Fila i columna (comptant des d'1) d'una casella. */
export function cellPos(p: Puzzle, cell: number): { row: number; col: number } {
  return { row: Math.floor(cell / p.size) + 1, col: (cell % p.size) + 1 };
}

/** Si la tira és horitzontal. */
export function isHorizontal(p: Puzzle, run: number[]): boolean {
  return run.length < 2 || run[1] - run[0] === 1;
}
