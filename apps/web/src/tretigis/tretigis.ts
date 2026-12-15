import { COLORS, COPIES_PER_TILE, JOKER_COUNT, type Tile, type NumberTile } from '@remigi/core';
import { isTrio as crackTrio, isEscala as crackEscala, type Piece as CrackPiece } from '../remicrack/remicrack';

/**
 * Tretigis: les fitxes del Remigi cauen d'una en una per una graella i es
 * tracta de fer **trios** (tres fitxes del mateix número i de colors
 * diferents) i **escales** (tres números seguits del mateix color, amunt o
 * avall) en línia, en horitzontal o en vertical. Quan n'hi ha, desapareixen i
 * les de dalt cauen. Les fitxes ja posades es poden moure d'una casella a la
 * del costat (dalt, baix, dreta o esquerra) intercanviant-se amb la que hi ha.
 * Com al Remigi, hi ha **comodins** (★), en la mateixa proporció que al sac
 * comptant només les fitxes que hi surten (vegeu `JOKER_CHANCE`): fan de
 * qualsevol fitxa, també es poden moure, i en quant formen part d'un trio o
 * una escala desapareixen sols amb la resta.
 *
 * Tot el que hi ha aquí són funcions pures sobre la graella: la pantalla
 * (`TretigisScreen`) s'encarrega del temps, de les tecles i del tacte.
 */

/** Amplada de la graella: les columnes on pot caure la fitxa. */
export const COLS = 6;
/** Alçada de la graella. */
export const ROWS = 10;
/**
 * El número més alt de les fitxes. Amb 4 colors i números de l'1 al 6 hi ha
 * 24 fitxes diferents: prou escales possibles (1-2-3 fins a 4-5-6) i trios
 * prou sovint per poder-los buscar, sense que cada fitxa encaixi a tot arreu.
 */
export const MAX_NUMBER = 6;
/** La columna on apareix cada fitxa nova (la del mig, arrodonint a l'esquerra). */
export const SPAWN_COL = Math.floor((COLS - 1) / 2);

export type Cell = Tile | null;
/** La graella, fila a fila de dalt a baix: `grid[fila][columna]`. */
export type Grid = Cell[][];

export interface Pos {
  row: number;
  col: number;
}

export function emptyGrid(rows = ROWS, cols = COLS): Grid {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => null));
}

export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => row.slice());
}

let nextId = 0;
/*
 * Un prefix per sessió: les fitxes d'una partida desada (vegeu `partida.ts`)
 * no comparteixen identificador amb les noves després de recarregar.
 */
const SESSION = Math.floor(Math.random() * 36 ** 4).toString(36);

/**
 * La probabilitat que la fitxa nova sigui un comodí, proporcional al sac del
 * Remigi amb les fitxes que surten al Tretigis: de l'1 al 6 en quatre colors
 * hi ha 48 fitxes (dues de cada) i 2 comodins, és a dir, 2 de cada 50 (4 %,
 * un comodí cada 25 fitxes de mitjana).
 */
export const JOKER_CHANCE = JOKER_COUNT / (COLORS.length * MAX_NUMBER * COPIES_PER_TILE + JOKER_COUNT);

/** Quantes fitxes té el sac del Tretigis: 4 colors × 6 números × 2 còpies + 2 comodins = 50. */
export const BAG_SIZE = COLORS.length * MAX_NUMBER * COPIES_PER_TILE + JOKER_COUNT;

/**
 * El sac del Tretigis: les fitxes surten d'un sac barrejat amb exactament les
 * fitxes del Remigi de l'1 al 6 (dues de cada número i color) i els dos
 * comodins; quan es buida, se n'omple un de nou. Així, a cada tanda de 50
 * fitxes cada color hi surt exactament 12 vegades i cada número 8: cap color
 * no pot quedar enrere per mala sort, com podia passar triant cada fitxa a
 * l'atzar per separat.
 */
export function createTileBag(random: () => number = Math.random): () => Tile {
  let bag: Tile[] = [];
  const fill = () => {
    const tiles: Tile[] = [];
    for (const color of COLORS) {
      for (let value = 1; value <= MAX_NUMBER; value++) {
        for (let copy = 0; copy < COPIES_PER_TILE; copy++) {
          nextId += 1;
          tiles.push({ id: `tretigis-${SESSION}-${nextId}`, kind: 'number', color, value });
        }
      }
    }
    for (let j = 0; j < JOKER_COUNT; j++) {
      nextId += 1;
      tiles.push({ id: `tretigis-${SESSION}-${nextId}`, kind: 'joker' });
    }
    // Fisher–Yates.
    for (let i = tiles.length - 1; i > 0; i--) {
      const k = Math.floor(random() * (i + 1));
      [tiles[i], tiles[k]] = [tiles[k]!, tiles[i]!];
    }
    bag = tiles;
  };
  return () => {
    if (bag.length === 0) fill();
    return bag.pop()!;
  };
}

/** Les boles no tenen número i s'activen al costat d'una parella compatible. */
export type ChristmasBulb = NumberTile & { bombeta: true };
export function isBulb(tile: Tile | null | undefined): tile is ChristmasBulb {
  return tile?.kind === 'number' && 'bombeta' in tile && tile.bombeta === true;
}

export const BULB_CHANCE = 0.04;
export function createFestiveTileBag(random: () => number = Math.random): () => Tile {
  const draw = createTileBag(random);
  return () => {
    if (random() >= BULB_CHANCE) return draw();
    const bulb: ChristmasBulb = {
      id: `tretigis-${SESSION}-${++nextId}`, kind: 'number',
      color: COLORS[Math.floor(random() * COLORS.length)]!, value: 0, bombeta: true,
    };
    return bulb;
  };
}

/**
 * Una fitxa a l'atzar, sense sac (la pantalla fa servir `createTileBag`): un
 * comodí amb probabilitat `JOKER_CHANCE` i, si no, un
 * dels quatre colors i un número de l'1 a `MAX_NUMBER`.
 */
export function randomTile(random: () => number = Math.random): Tile {
  nextId += 1;
  if (random() < JOKER_CHANCE) return { id: `tretigis-${SESSION}-${nextId}`, kind: 'joker' };
  const color = COLORS[Math.floor(random() * COLORS.length)]!;
  const value = 1 + Math.floor(random() * MAX_NUMBER);
  return { id: `tretigis-${SESSION}-${nextId}`, kind: 'number', color, value };
}

/**
 * Un grup en línia: totes les fitxes del mateix número i de colors
 * diferents (com a molt quatre). Els comodins fan de la fitxa que hi falta.
 */
export function canBeGroup(tiles: readonly Tile[]): boolean {
  if (tiles.length > COLORS.length || tiles.some(isBulb)) return false;
  const numbers = tiles.filter((t) => t.kind === 'number');
  if (numbers.some((t) => t.value !== numbers[0]!.value)) return false;
  return new Set(numbers.map((t) => t.color)).size === numbers.length;
}

/**
 * Una escala en línia: números seguits del mateix color, pujant o baixant,
 * dins de l'1 a `MAX_NUMBER`. Cada comodí fa del número que toca al seu lloc.
 */
export function canBeRun(tiles: readonly Tile[]): boolean {
  if (tiles.some(isBulb)) return false;
  const numbers = tiles.flatMap((t, i) => (t.kind === 'number' ? [{ t, i }] : []));
  if (numbers.some(({ t }) => t.color !== numbers[0]!.t.color)) return false;
  for (const step of [1, -1]) {
    // El número que hauria de tenir la primera casella.
    const start = numbers.length > 0 ? numbers[0]!.t.value - step * numbers[0]!.i : step === 1 ? 1 : MAX_NUMBER;
    const fits = numbers.every(({ t, i }) => t.value === start + step * i);
    const first = start;
    const last = start + step * (tiles.length - 1);
    if (fits && Math.min(first, last) >= 1 && Math.max(first, last) <= MAX_NUMBER) return true;
  }
  return false;
}

/** Tres fitxes del mateix número i de tres colors diferents (els comodins hi fan de qualsevol). */
export function isTrio(a: Tile, b: Tile, c: Tile): boolean {
  return canBeGroup([a, b, c]);
}

/** Tres números seguits del mateix color, en ordre pujant o baixant (3-4-5 o 5-4-3). */
export function isEscala(a: Tile, b: Tile, c: Tile): boolean {
  return canBeRun([a, b, c]);
}

export function isCombination(a: Tile, b: Tile, c: Tile): boolean {
  return isTrio(a, b, c) || isEscala(a, b, c);
}

/**
 * Les caselles que formen part d'algun trio o escala. Es mira cada tres
 * caselles seguides de cada fila i cada columna; una línia més llarga (un
 * trio de quatre colors o una escala de quatre o més) surt sola perquè hi
 * encaixen trossos de tres que es solapen.
 */
export function findMatches(grid: Grid): Pos[] {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const marked = new Set<string>();
  const check = (cells: Pos[]) => {
    const tiles = cells.map(({ row, col }) => grid[row]?.[col] ?? null);
    const [a, b, c] = tiles;
    if (a && b && c && isCombination(a, b, c)) {
      for (const cell of cells) marked.add(`${cell.row},${cell.col}`);
    }
  };
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (col + 2 < cols) {
        check([
          { row, col },
          { row, col: col + 1 },
          { row, col: col + 2 },
        ]);
      }
      if (row + 2 < rows) {
        check([
          { row, col },
          { row: row + 1, col },
          { row: row + 2, col },
        ]);
      }
    }
  }
  return [...marked].map((key) => {
    const [row, col] = key.split(',').map(Number);
    return { row: row!, col: col! };
  });
}

/** Quatre fitxes: el mateix número en els quatre colors (el grup complet; comodins inclosos). */
export function isQuartet(tiles: readonly Tile[]): boolean {
  return tiles.length === 4 && canBeGroup(tiles);
}

/** Quatre números seguits del mateix color, pujant o baixant (comodins inclosos). */
export function isLongEscala(tiles: readonly Tile[]): boolean {
  return tiles.length === 4 && canBeRun(tiles);
}

/**
 * Quantes línies de quatre hi ha a la graella (un trio dels quatre colors o
 * una escala de quatre), en horitzontal o en vertical: cadascuna dona una
 * bonificació. Una escala de cinc compta com dues línies de quatre.
 */
export function countBonusLines(grid: Grid): number {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  let found = 0;
  const check = (cells: Cell[]) => {
    if (cells.some((cell) => !cell)) return;
    const tiles = cells as Tile[];
    if (isQuartet(tiles) || isLongEscala(tiles)) found += 1;
  };
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (col + 3 < cols) check([0, 1, 2, 3].map((d) => grid[row]![col + d]!));
      if (row + 3 < rows) check([0, 1, 2, 3].map((d) => grid[row + d]![col]!));
    }
  }
  return found;
}

/** Bonificació de cada línia de quatre, abans de multiplicar per la cadena. */
export const BONUS_LINE = 50;

export interface BulbLine {
  axis: 'row' | 'column';
  index: number;
  origin: number;
}

export function findBulbLines(grid: Grid): BulbLine[] {
  const lines = new Map<string, BulbLine>();
  // Adapta les peces al motor de RemiCrack: la bola conserva el color
  // i només substitueix el número que correspon a la seva posició.
  const adapt = (tile: Tile): CrackPiece => tile.kind === 'joker'
    ? { id: tile.id, kind: 'tile', color: COLORS[0]!, value: 1, special: 'comodi' }
    : isBulb(tile)
      ? { id: tile.id, kind: 'tile', color: tile.color, value: 1, special: 'bombeta', wildMax: MAX_NUMBER }
      : { id: tile.id, kind: 'tile', color: tile.color, value: tile.value };
  const activates = (r: number, c: number, dr: number, dc: number) => {
    for (const start of [-2, -1, 0]) {
      const tiles = [0, 1, 2].map(i => grid[r + dr * (start + i)]?.[c + dc * (start + i)]);
      if (tiles.some(t => !t)) continue;
      const pieces = (tiles as Tile[]).map(adapt);
      if (crackTrio(pieces) || crackEscala(pieces)) return true;
    }
    return false;
  };
  grid.forEach((row, r) => row.forEach((t, c) => {
    if (!isBulb(t)) return;
    if (activates(r, c, 0, 1) && !lines.has('r' + r))
      lines.set('r' + r, { axis: 'row', index: r, origin: c });
    if (activates(r, c, 1, 0) && !lines.has('c' + c))
      lines.set('c' + c, { axis: 'column', index: c, origin: r });
  }));
  return [...lines.values()];
}

/** La puntuació de les boles és la suma exacta dels números; la resta conserva les regles habituals. */
export function clearPlan(grid: Grid, chain: number) {
  const lines = findBulbLines(grid);
  const swept: Pos[] = [];
  const normalGrid = cloneGrid(grid);
  let bulbPoints = 0;
  grid.forEach((row, r) => row.forEach((t, c) => {
    if (!t || !lines.some(l => l.axis === 'row' ? l.index === r : l.index === c)) return;
    swept.push({ row: r, col: c });
    if (t.kind === 'number' && !isBulb(t)) bulbPoints += t.value;
    normalGrid[r]![c] = null;
  }));
  const ordinary = findMatches(grid).filter(({ row, col }) => normalGrid[row]![col] !== null);
  const bonus = countBonusLines(normalGrid);
  return {
    removed: [...swept, ...ordinary], swept, lines, bonus, bulbPoints,
    points: bulbPoints + stepPoints(ordinary.length, chain, bonus),
  };
}

/** Les fitxes cauen fins a tocar el fons o una altra fitxa, columna a columna. */
export function applyGravity(grid: Grid): Grid {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const next = emptyGrid(rows, cols);
  for (let col = 0; col < cols; col++) {
    let target = rows - 1;
    for (let row = rows - 1; row >= 0; row--) {
      const tile = grid[row]![col];
      if (tile) {
        next[target]![col] = tile;
        target -= 1;
      }
    }
  }
  return next;
}

export function areAdjacent(a: Pos, b: Pos): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

export function inside(grid: Grid, pos: Pos): boolean {
  return pos.row >= 0 && pos.row < grid.length && pos.col >= 0 && pos.col < (grid[0]?.length ?? 0);
}

/**
 * Mou la fitxa de `from` a la casella del costat `to`, intercanviant-la amb
 * la que hi hagi; si `to` és buida, la fitxa hi passa i després cau. Torna la
 * graella nova (amb la gravetat aplicada) o `null` si el moviment no es pot
 * fer: caselles que no són veïnes, fora de la graella o sense fitxa a `from`.
 */
export function swapTiles(grid: Grid, from: Pos, to: Pos): Grid | null {
  if (!inside(grid, from) || !inside(grid, to) || !areAdjacent(from, to)) return null;
  if (!grid[from.row]![from.col]) return null;
  const next = cloneGrid(grid);
  const moving = next[from.row]![from.col]!;
  next[from.row]![from.col] = next[to.row]![to.col]!;
  next[to.row]![to.col] = moving;
  return applyGravity(next);
}

/**
 * Com `swapTiles`, però només si el moviment canvia alguna cosa: pujar una
 * fitxa a una casella buida no serveix de res (hi tornaria a caure), i
 * aquesta casella no s'ha d'oferir com a destí.
 */
export function usefulSwap(grid: Grid, from: Pos, to: Pos): Grid | null {
  const next = swapTiles(grid, from, to);
  if (!next) return null;
  for (let row = 0; row < grid.length; row++) {
    for (let col = 0; col < grid[row]!.length; col++) {
      if (grid[row]![col]?.id !== next[row]![col]?.id) return next;
    }
  }
  return null;
}

/** On és la fitxa amb aquest identificador, o `null` si ja no hi és. */
export function findTile(grid: Grid, id: string): Pos | null {
  for (let row = 0; row < grid.length; row++) {
    for (let col = 0; col < grid[row]!.length; col++) {
      if (grid[row]![col]?.id === id) return { row, col };
    }
  }
  return null;
}

/** La fila on s'aturaria una fitxa que cau per aquesta columna des de `fromRow`. */
export function landingRow(grid: Grid, col: number, fromRow = 0): number {
  let row = fromRow;
  while (row + 1 < grid.length && !grid[row + 1]![col]) row += 1;
  return row;
}

/** Un pas de la cadena: quines fitxes desapareixen i com queda la graella després de caure. */
export interface ClearStep {
  removed: Pos[];
  grid: Grid;
  /** Punts d'aquest pas: 10 per fitxa i 50 per línia de quatre, multiplicat per la posició a la cadena. */
  points: number;
  /** Línies de quatre d'aquest pas (trio dels quatre colors o escala de quatre). */
  bonus: number;
}

/** Punts d'un pas de la cadena (el primer és el pas 1). */
export function stepPoints(removed: number, chain: number, bonusLines = 0): number {
  return (removed * 10 + bonusLines * BONUS_LINE) * chain;
}

/**
 * Treu les combinacions, fa caure les fitxes i torna a mirar, fins que no en
 * queda cap: cada volta és un pas de la cadena i val el doble, el triple...
 */
export function resolveAll(grid: Grid): ClearStep[] {
  const steps: ClearStep[] = [];
  let current = grid;
  for (;;) {
    const { removed, bonus, points } = clearPlan(current, steps.length + 1);
    if (removed.length === 0) return steps;
    const cleared = cloneGrid(current);
    for (const { row, col } of removed) cleared[row]![col] = null;
    current = applyGravity(cleared);
    steps.push({ removed, grid: current, bonus, points });
  }
}

/** El nivell que es mostra: un de nou cada 15 fitxes eliminades (el ritme, però, canvia a cada fitxa). */
export function levelFor(cleared: number): number {
  return 1 + Math.floor(cleared / 15);
}

/*
 * El ritme: cada quant baixa una fila la fitxa que cau. Es decideix amb dues
 * coses, i es recalcula a cada pas (no a salts de nivell):
 *
 * 1. El progrés: les fitxes que has eliminat. Només t'accelera el que
 *    aconsegueixes; col·locar fitxes sense fer combinacions no fa anar més de
 *    pressa. L'interval s'acosta al mínim en corba (exponencial): al principi
 *    cada fitxa eliminada es nota una mica, i com més ràpid va, menys
 *    s'accelera, de manera que mai hi ha un salt brusc.
 * 2. L'alçada de la pila: si la columna més alta passa de la meitat de la
 *    graella, el joc dona aire i alenteix fins a un 60 % quan és plena. Així
 *    un mal moment es pot redreçar, i quan la graella es buida torna el ritme
 *    que t'has guanyat.
 */

/** L'interval de sortida (ms per fila). */
export const START_INTERVAL = 1000;
/** L'interval més ràpid, al qual s'acosta sense arribar-hi del tot. */
export const MIN_INTERVAL = 300;
/** Fitxes eliminades perquè el que falta fins al mínim es redueixi a un terç (1/e). */
export const PROGRESS_SCALE = 90;

/** Quantes files ocupa la columna més alta (0, buida; `ROWS`, plena). */
export function stackHeight(grid: Grid): number {
  for (let row = 0; row < grid.length; row++) {
    if (grid[row]!.some((cell) => cell !== null)) return grid.length - row;
  }
  return 0;
}

/** El fre per pressió: 1 fins a mitja graella, i fins a 1,6 quan és plena. */
export function pressureFactor(height: number, rows = ROWS): number {
  const half = rows / 2;
  if (height <= half) return 1;
  return 1 + (0.6 * Math.min(height - half, half)) / half;
}

/** Cada quant baixa una fila la fitxa que cau, en mil·lisegons. */
export function fallInterval(cleared: number, height = 0, rows = ROWS): number {
  const progress = MIN_INTERVAL + (START_INTERVAL - MIN_INTERVAL) * Math.exp(-Math.max(0, cleared) / PROGRESS_SCALE);
  return Math.round(progress * pressureFactor(height, rows));
}

/*
 * Deixar anar fitxes de cop (▼, espai o ↑): cada clic és una fitxa, en ordre.
 * Un clic deixa anar només la que cau ara, encara que es mantingui premut o
 * la tecla es repeteixi. Clics seguits (doble, triple...) deixen anar també
 * les següents, una per clic, a mesura que van sortint.
 */

/** Temps màxim entre dos clics perquè comptin com una sola ràfega (doble clic). */
export const BURST_MS = 400;
/** Si la fitxa següent triga més que això a sortir, els clics pendents es descarten. */
export const BURST_EXPIRE_MS = 2500;

export interface DropBurst {
  /** Fitxes que falta deixar anar d'aquesta ràfega. */
  pending: number;
  /** Quan va ser l'últim clic (ms). */
  last: number;
}

export const NO_BURST: DropBurst = { pending: 0, last: -Infinity };

/** Un clic més: si és prou a prop de l'anterior, una fitxa més a la ràfega; si no, una ràfega nova d'una. */
export function addDropClick(burst: DropBurst, now: number): DropBurst {
  const sameBurst = now - burst.last <= BURST_MS;
  return { pending: sameBurst ? burst.pending + 1 : 1, last: now };
}

/** Si encara cal deixar anar la fitxa que acaba de sortir. */
export function burstStillValid(burst: DropBurst, now: number): boolean {
  return burst.pending > 0 && now - burst.last <= BURST_EXPIRE_MS;
}
