/**
 * RemiCrack: graella de com a molt 9×9 amb fitxes del Remigi (de l'1 al 6, o
 * menys segons el nivell; quatre colors) i daus. Una màscara (`Mask`) diu
 * quines caselles són actives: els buits permanents no admeten peces i tallen
 * l'adjacència. S'intercanvien dues peces veïnes; un trio (mateix número,
 * colors diferents) o una escala (tres seguits del mateix color) fa
 * desaparèixer tota la seva fila o columna. Els daus d'aquella línia esclaten
 * i esborren la línia perpendicular que hi passa (en cadena). Regles completes:
 * `docs/REMICRACK.md`.
 *
 * Tot és pur i determinista: l'atzar surt d'un generador amb estat (`Rng`)
 * que es desa amb la partida i es pot copiar per simular jugades.
 */
import { COLORS, type TileColor } from '@remigi/core';

export const SIZE = 9;
export const MAX_NUMBER = 6;
/** Daus com a màxim alhora al tauler. */
export const MAX_DICE = 8;
/** Probabilitat que una peça nova sigui un dau. */
export const DIE_CHANCE = 0.04;
/** Daus al tauler en començar. */
export const START_DICE = 5;

export type Piece =
  | { id: string; kind: 'tile'; color: TileColor; value: number }
  | { id: string; kind: 'die'; face: number };
export type Grid = (Piece | null)[][];
/** Les caselles actives del tauler (`true`); la resta són buits permanents. */
export type Mask = boolean[][];
export interface Pos {
  row: number;
  col: number;
}

/* ---------- Atzar amb estat (mulberry32) ---------- */

export interface Rng {
  s: number;
  /** Comptador per als identificadors de les peces. */
  n: number;
}

export function createRng(seed: number): Rng {
  return { s: seed >>> 0, n: 0 };
}

export function nextRandom(rng: Rng): number {
  rng.s = (rng.s + 0x6d2b79f5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const pickInt = (rng: Rng, n: number) => Math.floor(nextRandom(rng) * n);
const newId = (rng: Rng) => `rc-${rng.s.toString(36)}-${++rng.n}`;

/** Una fitxa a l'atzar, de l'1 a `numbers` (el rang del nivell; per defecte, de l'1 al 6). */
export function randomTile(rng: Rng, numbers = MAX_NUMBER): Piece {
  return { id: newId(rng), kind: 'tile', color: COLORS[pickInt(rng, COLORS.length)]!, value: 1 + pickInt(rng, numbers) };
}

export function randomDie(rng: Rng): Piece {
  return { id: newId(rng), kind: 'die', face: 1 + pickInt(rng, MAX_NUMBER) };
}

/* ---------- Graella ---------- */

export function emptyGrid(): Grid {
  return Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => null));
}

export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => row.map((piece) => (piece ? { ...piece } : null)));
}

export const inside = ({ row, col }: Pos) => row >= 0 && row < SIZE && col >= 0 && col < SIZE;

/** El quadrat sencer de 9×9: la forma de les partides d'abans de les màscares. */
export function fullMask(): Mask {
  return Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => true));
}

/** La casella és dins del tauler i activa. Sense màscara, totes ho són. */
export const isActive = (mask: Mask | undefined, { row, col }: Pos) =>
  row >= 0 && row < SIZE && col >= 0 && col < SIZE && (mask ? mask[row]![col] === true : true);

/**
 * Els trams actius d'una línia (`r3`, `c5`): els trossos continus de caselles
 * actives, de `from` a `to` (inclosos). El raig es dibuixa només damunt d'aquests.
 */
export function activeRuns(mask: Mask | undefined, line: string): { from: number; to: number }[] {
  const index = Number(line.slice(1));
  const runs: { from: number; to: number }[] = [];
  let start = -1;
  for (let k = 0; k <= SIZE; k++) {
    const on = k < SIZE && isActive(mask, line[0] === 'r' ? { row: index, col: k } : { row: k, col: index });
    if (on && start < 0) start = k;
    if (!on && start >= 0) {
      runs.push({ from: start, to: k - 1 });
      start = -1;
    }
  }
  return runs;
}

export function countActive(mask: Mask | undefined): number {
  if (!mask) return SIZE * SIZE;
  let n = 0;
  for (const row of mask) for (const on of row) if (on) n++;
  return n;
}
export const areAdjacent = (a: Pos, b: Pos) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;

export function countDice(grid: Grid): number {
  let n = 0;
  for (const row of grid) for (const piece of row) if (piece?.kind === 'die') n++;
  return n;
}

/** El número que compta d'una peça: el de la fitxa o la cara del dau. */
const numberOf = (piece: Piece) => (piece.kind === 'tile' ? piece.value : piece.face);

/**
 * Tres peces formen un trio: el mateix número i colors diferents. Els daus
 * compten pel número de la cara i fan de qualsevol color.
 */
export function isTrio(pieces: readonly Piece[]): boolean {
  const n = numberOf(pieces[0]!);
  if (pieces.some((p) => numberOf(p) !== n)) return false;
  const colors = pieces.flatMap((p) => (p.kind === 'tile' ? [p.color] : []));
  return new Set(colors).size === colors.length;
}

/**
 * Tres peces formen una escala: números seguits (pujant o baixant) del
 * mateix color. Els daus fan de qualsevol color amb el número de la cara.
 * No fa la volta: 5-6-1 no és escala.
 */
export function isEscala(pieces: readonly Piece[]): boolean {
  const colors = new Set(pieces.flatMap((p) => (p.kind === 'tile' ? [p.color] : [])));
  if (colors.size > 1) return false;
  const values = pieces.map(numberOf);
  const step = values[1]! - values[0]!;
  if (step !== 1 && step !== -1) return false;
  return values.every((v, i) => i === 0 || v - values[i - 1]! === step);
}

export type MatchKind = 'trio' | 'escala';

export interface Match {
  kind: MatchKind;
  /** `row`: tres en horitzontal (s'esborra la fila); `col`: en vertical. */
  dir: 'row' | 'col';
  cells: Pos[];
}

/** Totes les combinacions de tres del tauler (en files i en columnes). */
export function findMatches(grid: Grid): Match[] {
  const matches: Match[] = [];
  for (const dir of ['row', 'col'] as const) {
    for (let a = 0; a < SIZE; a++) {
      for (let b = 0; b + 2 < SIZE; b++) {
        const cells: Pos[] = [0, 1, 2].map((k) => (dir === 'row' ? { row: a, col: b + k } : { row: b + k, col: a }));
        const pieces = cells.map(({ row, col }) => grid[row]![col]);
        if (pieces.some((p) => !p)) continue;
        const list = pieces as Piece[];
        if (isEscala(list)) matches.push({ kind: 'escala', dir, cells });
        else if (isTrio(list)) matches.push({ kind: 'trio', dir, cells });
      }
    }
  }
  return matches;
}

/* ---------- Punts ---------- */

export const POINTS = {
  /** Cada peça que desapareix. */
  piece: 10,
  /** Cada línia (fila o columna) que s'esborra per un trio o una escala. */
  line: 40,
  /** Cada dau que esclata en cadena. */
  die: 60,
  /** Una escala i un trio que es toquen: la construcció en creu. */
  construction: 150,
  /** Dos daus junts: la suma de les cares per aquest valor. */
  diceSum: 20,
  /** Cada moviment que sobra en passar el nivell. */
  spareMove: 100,
} as const;

/**
 * El multiplicador d'un pas: creix amb cada pas de la reacció en cadena com
 * la successió de Fibonacci (×1, ×2, ×3, ×5, ×8, fins a ×13), i cada línia de
 * més esborrada en el mateix pas hi suma la meitat (2 línies, ×1,5; 3, ×2…).
 */
export const CHAIN_MULTIPLIERS = [1, 2, 3, 5, 8, 13] as const;

export function chainMultiplier(chain: number): number {
  return CHAIN_MULTIPLIERS[Math.min(CHAIN_MULTIPLIERS.length, Math.max(1, chain)) - 1]!;
}

export function stepMultiplier(chain: number, lines: number): number {
  return chainMultiplier(chain) * (1 + 0.5 * Math.max(0, lines - 1));
}

/**
 * La probabilitat de dau de les peces que entren després d'un pas: la normal
 * (`DIE_CHANCE`, 4 %) i, després de cada pas d'una reacció en cadena, una i
 * mitja vegades més (6 %). El límit de daus al tauler (`MAX_DICE`) no canvia:
 * així les cadenes porten més daus sense fer-se interminables.
 */
export const CHAIN_DIE_CHANCE = 0.06;

export function dieChanceAfter(chain: number): number {
  return chain >= 2 ? CHAIN_DIE_CHANCE : DIE_CHANCE;
}

/* ---------- Esborrar ---------- */

export interface ClearStep {
  /** Les caselles que desapareixen en aquest pas (per il·luminar-les). */
  removed: Pos[];
  /** Les línies esborrades (`r3`, `c5`), per dibuixar-les, en ordre: primer les de les combinacions. */
  lines: string[];
  /** Les línies que s'esborren pel raig perpendicular d'un dau (també són a `lines`). */
  dieLines: string[];
  /** El motiu: les caselles del trio o l'escala (o els dos daus junts) que fan esclatar el pas. */
  matched: Pos[];
  /** On són els daus que esclaten (cadascun esborra la seva perpendicular). */
  diceAt: Pos[];
  /** Daus que han esclatat. */
  dice: number;
  construction: boolean;
  /** Pas de la cadena (1, 2, 3…). */
  chain: number;
  /** El multiplicador dels punts d'aquest pas (`stepMultiplier`). */
  multiplier: number;
  points: number;
  /** El tauler després de treure les peces, fer-les caure i omplir els forats. */
  grid: Grid;
}

/**
 * Què desapareix amb unes combinacions: les seves línies senceres (totes les
 * caselles actives de la línia, també les de l'altra banda d'un buit: els
 * buits no tenen peces i se salten); cada dau
 * d'una línia esborrada esclata i esborra la perpendicular que hi passa (i així
 * en cadena, cada dau una vegada). Una escala i un trio que comparteixen
 * casella fan, a més, la creu: la fila i la columna, i les caselles veïnes de
 * la figura.
 */
export function clearSet(grid: Grid, matches: readonly Match[]) {
  const remove = new Set<string>();
  const lines = new Set<string>();
  const exploded = new Set<string>();
  const diceAt: Pos[] = [];
  const dieLines: string[] = [];
  const queue: { dir: 'row' | 'col'; index: number }[] = [];
  const push = (dir: 'row' | 'col', index: number, byDie = false) => {
    const key = `${dir === 'row' ? 'r' : 'c'}${index}`;
    // Cada línia compta una sola vegada, encara que hi arribin dues combinacions o un dau.
    if (lines.has(key)) return;
    lines.add(key);
    if (byDie) dieLines.push(key);
    queue.push({ dir, index });
  };
  for (const m of matches) push(m.dir, m.dir === 'row' ? m.cells[0]!.row : m.cells[0]!.col);

  // La construcció: una escala i un trio amb una casella en comú.
  let construction = false;
  const ring: Pos[] = [];
  for (const a of matches) {
    if (a.kind !== 'escala') continue;
    for (const b of matches) {
      if (b.kind !== 'trio') continue;
      if (!a.cells.some((p) => b.cells.some((q) => p.row === q.row && p.col === q.col))) continue;
      construction = true;
      const shared = a.cells.find((p) => b.cells.some((q) => p.row === q.row && p.col === q.col))!;
      push('row', shared.row);
      push('col', shared.col);
      for (const p of [...a.cells, ...b.cells]) {
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const q = { row: p.row + dr, col: p.col + dc };
          if (inside(q)) ring.push(q);
        }
      }
    }
  }

  while (queue.length) {
    const { dir, index } = queue.shift()!;
    for (let k = 0; k < SIZE; k++) {
      const pos = dir === 'row' ? { row: index, col: k } : { row: k, col: index };
      const piece = grid[pos.row]![pos.col];
      if (!piece) continue;
      remove.add(`${pos.row},${pos.col}`);
      if (piece.kind === 'die' && !exploded.has(piece.id)) {
        exploded.add(piece.id);
        diceAt.push(pos);
        // El dau esborra la perpendicular: la seva columna si era una fila, i al revés.
        if (dir === 'row') push('col', pos.col, true);
        else push('row', pos.row, true);
      }
    }
  }
  for (const p of ring) if (grid[p.row]![p.col]) remove.add(`${p.row},${p.col}`);

  const removed = [...remove].map((key) => {
    const [row, col] = key.split(',').map(Number);
    return { row: row!, col: col! };
  });
  const matched = new Map<string, Pos>();
  for (const m of matches) for (const p of m.cells) matched.set(`${p.row},${p.col}`, p);
  return { removed, lines: [...lines], dieLines, dice: exploded.size, diceAt, matched: [...matched.values()], construction };
}

/**
 * Les peces cauen cap avall per omplir els forats, dins de cada tram vertical
 * continu de caselles actives: un buit permanent les atura. Els forats queden
 * a la capçalera de cada tram, per on entren les peces noves.
 */
export function applyGravity(grid: Grid, mask?: Mask): Grid {
  const next = emptyGrid();
  for (let col = 0; col < SIZE; col++) {
    for (const { from, to } of activeRuns(mask, `c${col}`)) {
      let row = to;
      for (let r = to; r >= from; r--) {
        const piece = grid[r]![col];
        if (piece) next[row--]![col] = piece;
      }
    }
  }
  return next;
}

/* ---------- Peces noves ---------- */

/**
 * Com surten les peces noves i on: l'ajuda (0–1), si es poden fer daus, el
 * rang de números de les fitxes i la forma del tauler.
 */
export interface Spawn {
  /** Probabilitat que una peça nova encaixi amb una veïna (mateix número o escala). */
  help: number;
  /** Probabilitat que surti un dau (per defecte, `DIE_CHANCE`; més alta després d'una cadena). */
  dieChance?: number;
  /** Les fitxes van de l'1 a aquest número (per defecte, 6). Els daus sempre tenen sis cares. */
  numbers?: number;
  /** Les caselles actives (per defecte, totes). */
  mask?: Mask;
}

/**
 * Una peça nova per a la casella `pos`. Amb probabilitat `help` s'assembla a
 * una veïna ja posada (el mateix número d'un altre color, o el número del
 * costat del mateix color), cosa que fa més fàcil combinar.
 */
export function spawnPiece(grid: Grid, pos: Pos, rng: Rng, spawn: Spawn): Piece {
  const numbers = spawn.numbers ?? MAX_NUMBER;
  if (nextRandom(rng) < (spawn.dieChance ?? DIE_CHANCE) && countDice(grid) < MAX_DICE) return randomDie(rng);
  if (nextRandom(rng) < spawn.help) {
    const neighbours: Piece[] = [];
    for (const [dr, dc] of [[1, 0], [0, 1], [0, -1], [2, 0]] as const) {
      const p = grid[pos.row + dr]?.[pos.col + dc];
      if (p?.kind === 'tile') neighbours.push(p);
    }
    if (neighbours.length) {
      const near = neighbours[pickInt(rng, neighbours.length)]! as Extract<Piece, { kind: 'tile' }>;
      if (nextRandom(rng) < 0.5) {
        const others = COLORS.filter((c) => c !== near.color);
        return { id: newId(rng), kind: 'tile', color: others[pickInt(rng, others.length)]!, value: near.value };
      }
      const options = [near.value - 1, near.value + 1].filter((v) => v >= 1 && v <= numbers);
      return { id: newId(rng), kind: 'tile', color: near.color, value: options[pickInt(rng, options.length)]! };
    }
  }
  return randomTile(rng, numbers);
}

/** Omple els forats de les caselles actives amb peces noves; retorna on n'han entrat. */
export function refill(grid: Grid, rng: Rng, spawn: Spawn): Pos[] {
  const added: Pos[] = [];
  // De baix a dalt, perquè l'ajuda es fixi en les peces que ja hi són.
  for (let row = SIZE - 1; row >= 0; row--) {
    for (let col = 0; col < SIZE; col++) {
      if (grid[row]![col] || !isActive(spawn.mask, { row, col })) continue;
      grid[row]![col] = spawnPiece(grid, { row, col }, rng, spawn);
      added.push({ row, col });
    }
  }
  return added;
}

/* ---------- Moviments ---------- */

/** El tauler després d'intercanviar dues peces (sense resoldre res). El dau que es mou puja una cara. */
export function swapped(grid: Grid, a: Pos, b: Pos): Grid {
  const next = cloneGrid(grid);
  const pa = next[a.row]![a.col]!;
  const pb = next[b.row]![b.col]!;
  next[a.row]![a.col] = pb;
  next[b.row]![b.col] = pa;
  for (const p of [pa, pb]) if (p.kind === 'die') p.face = (p.face % MAX_NUMBER) + 1;
  return next;
}

export type MoveKind = 'invalid' | 'match' | 'die' | 'dice';

/**
 * Què és intercanviar `a` i `b`: dues fitxes, només si fan una combinació
 * (`match`); amb un dau, sempre (`die`, gasta un moviment encara que no
 * combini); dos daus, la combinació de daus (`dice`).
 */
export function moveKind(grid: Grid, a: Pos, b: Pos, mask?: Mask): MoveKind {
  if (!isActive(mask, a) || !isActive(mask, b) || !areAdjacent(a, b)) return 'invalid';
  const pa = grid[a.row]![a.col];
  const pb = grid[b.row]![b.col];
  if (!pa || !pb) return 'invalid';
  if (pa.kind === 'die' && pb.kind === 'die') return 'dice';
  if (findMatches(swapped(grid, a, b)).length > 0) return 'match';
  return pa.kind === 'die' || pb.kind === 'die' ? 'die' : 'invalid';
}

/** Les jugades que fan combinació (o combinen dos daus). */
export function scoringMoves(grid: Grid, mask?: Mask): [Pos, Pos][] {
  const moves: [Pos, Pos][] = [];
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      for (const b of [{ row, col: col + 1 }, { row: row + 1, col }]) {
        if (!inside(b)) continue;
        const kind = moveKind(grid, { row, col }, b, mask);
        if (kind === 'match' || kind === 'dice') moves.push([{ row, col }, b]);
      }
    }
  }
  return moves;
}

export interface MoveResult {
  /** Els passos per animar: el primer, la jugada; després, la cadena. */
  steps: ClearStep[];
  grid: Grid;
  points: number;
  /** El moviment compta (els intercanvis invàlids no). */
  used: boolean;
}

/**
 * Resol el tauler (combinacions i cadena) fins que queda quiet. En acabar,
 * si no queda cap jugada que combini, es tornen a sortejar les peces que
 * acaben d'entrar (encara no s'han vist): mai no es barreja el tauler.
 */
export function resolve(
  grid: Grid,
  rng: Rng,
  spawn: Spawn,
  firstChain = 1,
  steps: ClearStep[] = [],
  justAdded: Pos[] = [],
): Grid {
  let current = grid;
  let chain = firstChain;
  let lastAdded: Pos[] = justAdded;
  for (let guard = 0; guard < 200; guard++) {
    const matches = findMatches(current);
    if (matches.length === 0) {
      if (scoringMoves(current, spawn.mask).length > 0 || lastAdded.length === 0) return current;
      // Cap jugada: es tornen a sortejar les peces que acaben d'entrar.
      for (const p of lastAdded) current[p.row]![p.col] = null;
      for (const p of lastAdded) current[p.row]![p.col] = spawnPiece(current, p, rng, spawn);
      if (guard > 150 && countDice(current) < MAX_DICE) {
        // Últim recurs (gairebé mai): un dau nou sempre dona joc.
        const p = lastAdded[0]!;
        current[p.row]![p.col] = randomDie(rng);
      }
      continue;
    }
    const set = clearSet(current, matches);
    const base =
      set.removed.length * POINTS.piece +
      set.lines.length * POINTS.line +
      set.dice * POINTS.die +
      (set.construction ? POINTS.construction : 0);
    const next = cloneGrid(current);
    for (const p of set.removed) next[p.row]![p.col] = null;
    const fallen = applyGravity(next, spawn.mask);
    // Després d'una reacció en cadena, entren més daus que de costum.
    lastAdded = refill(fallen, rng, { ...spawn, dieChance: dieChanceAfter(chain) });
    const multiplier = stepMultiplier(chain, set.lines.length);
    steps.push({
      removed: set.removed,
      lines: set.lines,
      dieLines: set.dieLines,
      matched: set.matched,
      diceAt: set.diceAt,
      dice: set.dice,
      construction: set.construction,
      chain,
      multiplier,
      points: Math.round(base * multiplier),
      grid: cloneGrid(fallen),
    });
    current = fallen;
    chain++;
  }
  return current;
}

/** Fa una jugada: intercanvi i tot el que en surt. */
export function playMove(grid: Grid, a: Pos, b: Pos, rng: Rng, spawn: Spawn): MoveResult {
  const kind = moveKind(grid, a, b, spawn.mask);
  if (kind === 'invalid') return { steps: [], grid, points: 0, used: false };
  const steps: ClearStep[] = [];
  let current: Grid;
  if (kind === 'dice') {
    // Dos daus junts: desapareixen i s'emporten tantes fitxes a l'atzar com sumen les cares.
    const da = grid[a.row]![a.col] as Extract<Piece, { kind: 'die' }>;
    const db = grid[b.row]![b.col] as Extract<Piece, { kind: 'die' }>;
    const total = da.face + db.face;
    const next = cloneGrid(grid);
    next[a.row]![a.col] = null;
    next[b.row]![b.col] = null;
    const tiles: Pos[] = [];
    for (let row = 0; row < SIZE; row++)
      for (let col = 0; col < SIZE; col++) if (next[row]![col]?.kind === 'tile') tiles.push({ row, col });
    const removed: Pos[] = [a, b];
    for (let k = 0; k < total && tiles.length; k++) {
      const [p] = tiles.splice(pickInt(rng, tiles.length), 1);
      next[p!.row]![p!.col] = null;
      removed.push(p!);
    }
    const fallen = applyGravity(next, spawn.mask);
    const added = refill(fallen, rng, spawn);
    const points = removed.length * POINTS.piece + total * POINTS.diceSum;
    steps.push({ removed, lines: [], dieLines: [], matched: [a, b], diceAt: [a, b], dice: 2, construction: false, chain: 1, multiplier: 1, points, grid: cloneGrid(fallen) });
    // Si no quedés cap jugada, es tornarien a sortejar les peces que acaben d'entrar.
    current = resolve(fallen, rng, spawn, 2, steps, added);
  } else {
    current = resolve(swapped(grid, a, b), rng, spawn, 1, steps);
  }
  return { steps, grid: current, points: steps.reduce((sum, s) => sum + s.points, 0), used: true };
}

/* ---------- Tauler nou ---------- */

/** Com es genera un tauler: la forma, el rang de números i els daus de l'inici. */
export interface BoardOptions {
  mask?: Mask;
  /** Les fitxes van de l'1 a aquest número (per defecte, 6). */
  numbers?: number;
  /** Jugades que puntuen, com a mínim, a l'inici. */
  minMoves?: number;
  /** Intents abans de rendir-se (llavors es llança un error i cal una forma de reserva). */
  attempts?: number;
}

/** Els daus de l'inici: 5 al quadrat sencer, i proporcionalment menys en una forma més petita (com a mínim 2). */
export function startDice(mask?: Mask): number {
  return Math.max(2, Math.round((START_DICE * countActive(mask)) / (SIZE * SIZE)));
}

/**
 * Un tauler nou a l'atzar dins de la forma: sense cap combinació feta, amb uns
 * quants daus i com a mínim `minMoves` jugades que puntuen. Cada partida (i
 * cada reintent) en genera un de nou.
 */
export function createBoard(rng: Rng, minMovesOrOptions: number | BoardOptions = 3): Grid {
  const opts = typeof minMovesOrOptions === 'number' ? { minMoves: minMovesOrOptions } : minMovesOrOptions;
  const { mask, numbers = MAX_NUMBER, minMoves = 3, attempts = 500 } = opts;
  const cells: Pos[] = [];
  for (let row = 0; row < SIZE; row++) for (let col = 0; col < SIZE; col++) if (isActive(mask, { row, col })) cells.push({ row, col });
  const diceCount = Math.min(startDice(mask), cells.length);
  for (let attempt = 0; attempt < attempts; attempt++) {
    const grid = emptyGrid();
    const dice = new Set<number>();
    while (dice.size < diceCount) dice.add(pickInt(rng, cells.length));
    cells.forEach(({ row, col }, i) => {
      for (let tries = 0; tries < 30; tries++) {
        grid[row]![col] = dice.has(i) && tries < 10 ? randomDie(rng) : randomTile(rng, numbers);
        if (!makesMatchAt(grid, row, col)) break;
      }
    });
    if (findMatches(grid).length === 0 && scoringMoves(grid, mask).length >= minMoves) return grid;
  }
  throw new Error('No s’ha pogut generar el tauler');
}

/** La peça de (row, col) tanca una combinació amb les dues de l'esquerra o de dalt. */
function makesMatchAt(grid: Grid, row: number, col: number): boolean {
  const check = (cells: (Piece | null | undefined)[]) =>
    cells.every(Boolean) && (isEscala(cells as Piece[]) || isTrio(cells as Piece[]));
  return (
    (col >= 2 && check([grid[row]![col - 2], grid[row]![col - 1], grid[row]![col]])) ||
    (row >= 2 && check([grid[row - 2]![col], grid[row - 1]![col], grid[row]![col]]))
  );
}

/** Estrelles d'un resultat: 1 en arribar a l'objectiu, 2 a 1,5 vegades, 3 al doble. */
export function starsFor(score: number, target: number): number {
  if (score < target) return 0;
  if (score >= target * 2) return 3;
  if (score >= target * 1.5) return 2;
  return 1;
}
