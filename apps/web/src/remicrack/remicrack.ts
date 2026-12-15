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
import { FESTA, type FestaId } from './festes';

export const SIZE = 9;
export const MAX_NUMBER = 6;
/** Daus com a màxim alhora al tauler. */
export const MAX_DICE = 8;
/** Probabilitat que una peça nova sigui un dau. */
export const DIE_CHANCE = 0.04;
/** Daus al tauler en començar. */
export const START_DICE = 5;

/**
 * Els elements especials que porten les fitxes (`elements.ts`): comodins i
 * peces que ajuden quan participen en un trio o una escala, i la clepsidra,
 * el camaleó i el compte enrere.
 */
export type Special =
  | 'comodi'
  | 'bomba'
  | 'fletxaH'
  | 'fletxaV'
  | 'llamp'
  | 'numero'
  | 'pinzell'
  | 'remoli'
  | 'doble'
  | 'clepsidra'
  | 'camaleo'
  | 'compte'
  | 'bombeta'
  | 'llufa'
  | 'confeti'
  | 'pala'
  | 'festa';

/** Les peces de temporada que fan de qualsevol número del seu color i esclaten: la bombeta (desembre), la llufa (gener) i el confeti (febrer). */
export type BulbKind = 'bombeta' | 'llufa' | 'confeti';
/** Les peces de temporada que, si les toca un raig, fan esclatar tot el tauler: l'estrella (desembre), el tortell (gener) i el cor (febrer). */
export type StarKind = 'estrella' | 'tortell' | 'cor';

export interface TilePiece {
  /** Límit de números que pot representar una peça de temporada. */
  wildMax?: number;
  id: string;
  kind: 'tile';
  color: TileColor;
  value: number;
  special?: Special;
  /** El compte enrere (moviments que queden) de la fitxa `compte`. */
  count?: number;
  /** Gel (combina però no es mou) o cadena (no es mou ni cau). */
  guard?: 'gel' | 'cadena';
  /** Tapada: no es veu el color ni el número fins que hi ha una combinació al costat. */
  hidden?: boolean;
  /** La fitxa de festa (`special: 'festa'`): quina festa és (`festes.ts`). */
  festa?: FestaId;
}

export interface DiePiece {
  id: string;
  kind: 'die';
  face: number;
  /**
   * Quantes cares té: les del rang de números del tauler (de l'1 a `faces`),
   * de manera que sempre pot combinar amb les fitxes. Sense, 6 (`MAX_NUMBER`).
   */
  faces?: number;
  /** El dau trucat esborra sempre la fila i la columna, en creu. */
  trucat?: boolean;
}

/**
 * Peces que no combinen: el bloc gris (fix), la caixa (cau), la molsa (fixa,
 * s'escampa), l'ou i el cofre (es trenquen a cops), el gerro i la clau (cal
 * fer-los baixar), el cadenat (fix; l'obre la clau) i l'estrella de Nadal
 * o el tortell de Reis, al gener (cauen; si els toca un raig, esclata tot el
 * tauler). La neu i el glaç tapen
 * una fitxa (`under`): no es mouen ni cauen i, quan es trenquen (un cop la
 * neu, dos el glaç), la fitxa de sota queda al seu lloc.
 */
export type ObstacleKind = 'bloc' | 'caixa' | 'molsa' | 'ou' | 'cofre' | 'gerro' | 'clau' | 'cadenat' | 'estrella' | 'tortell' | 'cor' | CoverKind | 'ninot';

export interface ObstaclePiece {
  id: string;
  kind: ObstacleKind;
  /** Els cops que queden (caixa, ou, cofre, glaç). */
  hp?: number;
  /** La fitxa tapada per la neu o el glaç. */
  under?: TilePiece;
  /** El ninot de neu: els moviments que han passat des de la darrera bola de neu (0–2). */
  n?: number;
}

/** Els cops que calen per fondre el ninot de neu, i cada quants moviments tira una bola de neu. */
export const SNOWMAN_HP = 2;
export const SNOWMAN_EVERY = 3;

/**
 * Les capes del clima de cada mes, que tapen una fitxa (`under`) i fan de
 * terra: la neu i el glaç (hivern), el bassal (pluja), la boira, la sorra
 * (estiu) i les fulles (tardor). Els cops que calen per trencar-les.
 */
export const COVER_HP = { neu: 1, glac: 2, bassal: 1, boira: 1, sorra: 2, fulles: 1 } as const;
export type CoverKind = keyof typeof COVER_HP;
export const COVER_KINDS = Object.keys(COVER_HP) as CoverKind[];
/** És una capa del clima (neu, glaç, bassal, boira, sorra o fulles)? */
export const isCover = (kind: string | undefined): kind is CoverKind => kind !== undefined && kind in COVER_HP;

/** Una capa del clima sobre una fitxa. */
export function coverPiece(kind: CoverKind, under: TilePiece, id: string): ObstaclePiece {
  return { id, kind, hp: COVER_HP[kind], under };
}

export type Piece = TilePiece | DiePiece | ObstaclePiece;
export type Grid = (Piece | null)[][];
/** Les caselles actives del tauler (`true`); la resta són buits permanents. */
export type Mask = boolean[][];
export interface Pos {
  row: number;
  col: number;
}

/**
 * Caselles especials, sota les peces: daurada (punts ×2), bruta (es neteja
 * esborrant-hi una peça), mirall (desvia el raig), portal (dues caselles
 * veïnes a distància), cinta (la fila es desplaça), font (cada 4 moviments hi
 * surt un dau) i teranyina (la peça que hi és no es mou ni cau).
 */
export type CellKind = 'daurada' | 'bruta' | 'mirall' | 'portal' | 'cinta' | 'font' | 'teranyina';
export interface Cell {
  kind: CellKind;
  /** El comptador de moviments de la font. */
  n?: number;
}
export type Cells = (Cell | null)[][];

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
export function randomTile(rng: Rng, numbers = MAX_NUMBER): TilePiece {
  return { id: newId(rng), kind: 'tile', color: COLORS[pickInt(rng, COLORS.length)]!, value: 1 + pickInt(rng, numbers) };
}

/** Un dau a l'atzar amb tantes cares com números té el tauler (`numbers`, de l'1 al 6). */
export function randomDie(rng: Rng, numbers = MAX_NUMBER): DiePiece {
  return dieWith(rng, 1 + pickInt(rng, numbers), numbers);
}

/** Un dau amb la cara `face`, de `numbers` cares. */
export function dieWith(rng: Rng, face: number, numbers = MAX_NUMBER): DiePiece {
  const die: DiePiece = { id: newId(rng), kind: 'die', face };
  if (numbers < MAX_NUMBER) die.faces = numbers;
  return die;
}

/** Quantes cares té un dau (els desats d'abans no ho diuen: 6). */
export const facesOf = (die: DiePiece): number => die.faces ?? MAX_NUMBER;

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

/* ---------- Caselles i propietats de les peces ---------- */

export function emptyCells(): Cells {
  return Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => null));
}

export function cloneCells(cells: Cells): Cells {
  return cells.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

const cellOf = (cells: Cells | undefined, { row, col }: Pos) => cells?.[row]?.[col] ?? null;

/** Les peces que poden fer trios i escales: les fitxes i els daus. */
export const isMatchable = (p: Piece | null | undefined): p is TilePiece | DiePiece => p?.kind === 'tile' || p?.kind === 'die';

/** La peça no cau ni es mou: bloc, molsa, cadenat, fitxa encadenada o peça enganxada a una teranyina. */
export function isFixed(p: Piece | null | undefined, cell?: Cell | null): boolean {
  if (!p) return false;
  if (p.kind === 'bloc' || p.kind === 'molsa' || p.kind === 'cadenat' || isCover(p.kind) || p.kind === 'ninot') return true;
  if (p.kind === 'tile' && p.guard === 'cadena') return true;
  return cell?.kind === 'teranyina';
}

/** La peça es pot intercanviar: fitxes (sense gel ni cadena), daus, gerros i claus. */
export function canSwap(p: Piece | null | undefined, cell?: Cell | null): boolean {
  if (!p || isFixed(p, cell)) return false;
  if (p.kind === 'tile') return p.guard !== 'gel';
  return p.kind === 'die' || p.kind === 'gerro' || p.kind === 'clau';
}

/** Les peces que no són fitxes ni daus (els obstacles i els objectius). */
export function countKind(grid: Grid, kind: Piece['kind']): number {
  let n = 0;
  for (const row of grid) for (const piece of row) if (piece?.kind === kind) n++;
  return n;
}

/** Peces amb alguna cosa especial (per limitar quantes n'entren). */
export function countElements(grid: Grid): number {
  let n = 0;
  for (const row of grid)
    for (const p of row) {
      if (!p) continue;
      if (p.kind === 'tile' ? p.special || p.guard || p.hidden : p.kind === 'die' ? p.trucat : true) n++;
    }
  return n;
}

const isWild = (p: Piece) => p.kind === 'tile' && p.special === 'comodi';
/** La bombeta de l'arbre (o la llufa dels Innocents, al gener): fa de qualsevol número, però només del seu color. */
export const isBulb = (p: Piece | null | undefined): boolean => p?.kind === 'tile' && (p.special === 'bombeta' || p.special === 'llufa' || p.special === 'confeti');
/** L'estrella de Nadal o el tortell de Reis: si la toca un raig, esclata tot el tauler. */
export const isStar = (p: Piece | null | undefined): boolean => p?.kind === 'estrella' || p?.kind === 'tortell' || p?.kind === 'cor';
/** Fa de qualsevol número (comodí o bombeta): no té un número propi que compti. */
const anyNumber = (p: Piece) => isWild(p) || isBulb(p);

/** El número que compta d'una peça: el de la fitxa o la cara del dau (el comodí i la bombeta, cap). */
const numberOf = (piece: Piece): number | null =>
  piece.kind === 'tile' ? (anyNumber(piece) ? null : piece.value) : piece.kind === 'die' ? piece.face : null;

/** El color d'una peça (els daus i els comodins fan de qualsevol color). */
const colorOf = (piece: Piece): TileColor | null => (piece.kind === 'tile' && !isWild(piece) ? piece.color : null);

/**
 * Tres peces formen un trio: el mateix número i colors diferents. Els daus
 * compten pel número de la cara i fan de qualsevol color; el comodí fa de
 * qualsevol color i de qualsevol número; la bombeta, de qualsevol número del
 * seu color.
 */
export function isTrio(pieces: readonly Piece[]): boolean {
  if (!pieces.every((p) => isMatchable(p))) return false;
  const numbers = pieces.map(numberOf).filter((n): n is number => n !== null);
  if (numbers.some((n) => n !== numbers[0])) return false;
  if (numbers.length && pieces.some(p => p.kind === 'tile' && isBulb(p) && numbers[0]! > (p.wildMax ?? MAX_NUMBER))) return false;
  const colors = pieces.map(colorOf).filter((c): c is TileColor => c !== null);
  return new Set(colors).size === colors.length;
}

/**
 * Tres peces formen una escala: números seguits (pujant o baixant) del
 * mateix color. Els daus fan de qualsevol color amb el número de la cara; el
 * comodí, de qualsevol color i del número que falti; la bombeta, del número
 * que falti del seu color. No fa la volta: 5-6-1 no és escala.
 */
export function isEscala(pieces: readonly Piece[]): boolean {
  if (!pieces.every((p) => isMatchable(p))) return false;
  const colors = new Set(pieces.map(colorOf).filter((c) => c !== null));
  if (colors.size > 1) return false;
  const values = pieces.map(numberOf);
  const first = values.findIndex((v) => v !== null);
  return [1, -1].some((step) => {
    const bases = first < 0 ? Array.from({ length: MAX_NUMBER }, (_, i) => i + 1) : [values[first]! - step * first];
    return bases.some(base => values.every((v, i) => {
      const want = base + step * i;
      const p = pieces[i]!;
      const max = p.kind === 'tile' && isBulb(p) ? (p.wildMax ?? MAX_NUMBER) : MAX_NUMBER;
      return want >= 1 && want <= max && (v === null || v === want);
    }));
  });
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
        if (pieces.some((p) => !isMatchable(p))) continue;
        const list = pieces as Piece[];
        if (isEscala(list)) matches.push({ kind: 'escala', dir, cells });
        else if (isTrio(list)) matches.push({ kind: 'trio', dir, cells });
      }
    }
  }
  return matches;
}

/**
 * Quantes jugades del Remigi hi ha entre unes combinacions: les finestres de
 * tres que es trepitgen (una escala de quatre en té dues) són la mateixa
 * jugada; a la mateixa línia, una que comença tres caselles més enllà, una
 * altra.
 */
export function countMelds(matches: readonly Match[]): { trio: number; escala: number } {
  const out = { trio: 0, escala: 0 };
  const groups = new Map<string, number[]>();
  for (const m of matches) {
    const first = m.cells[0]!;
    const k = `${m.kind}:${m.dir}:${m.dir === 'row' ? first.row : first.col}`;
    groups.set(k, [...(groups.get(k) ?? []), m.dir === 'row' ? first.col : first.row]);
  }
  for (const [k, starts] of groups) {
    const kind = k.split(':')[0] as MatchKind;
    let last = -Infinity;
    for (const start of starts.sort((a, b) => a - b)) {
      if (start > last + 2) out[kind]++;
      last = start;
    }
  }
  return out;
}

/* ---------- Punts ---------- */

/**
 * La versió de les regles de puntuació i del generador de peces: es desa a
 * l'historial de partides (`historial.ts`) per saber amb quines regles es va
 * jugar cada partida. Canvia-la quan canviïn els punts, els multiplicadors,
 * les estrelles o com entren les peces.
 */
export const RULES_VERSION = '2026-12-13.1';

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
  /**
   * L'estrella de Nadal: la suma dels valors de les fitxes que esborra, per aquest valor (uns 8.000 punts
   * amb el tauler ple, de l'1 al 4: es nota. Abans, ×5: uns 900, gairebé res al costat de l'objectiu).
   */
  starValue: 50,
  /** La fitxa de festa, quan fa el seu efecte. */
  festa: 300,
  /** Cada obstacle que treu la pala de neu. */
  pala: 40,
  /** Cada fitxa que penja una llufa dels Innocents (les del seu color de la seva fila i la seva columna). */
  llufa: 75,
  /** Les fitxes ×2 que deixa el cor de Sant Valentí, després d'esclatar. */
  cors: 2,
  /** Els comodins (els tres Reis) que deixa el tortell de Reis al tauler, després d'esclatar. */
  reis: 3,
  /** Cada moviment que sobra en passar el nivell. */
  spareMove: 100,
  /** Cada rajola bruta que es neteja. */
  clean: 100,
  /** Cada gerro que arriba a baix. */
  vase: 500,
  /** Cada cadenat que obre la clau. */
  lock: 100,
} as const;

/** Moviments que dona la clepsidra i que es perden si el compte enrere arriba a zero. */
export const HOURGLASS_MOVES = 2;
export const COUNTDOWN_PENALTY = 3;

/**
 * El multiplicador d'un pas. Compta sobretot el que es tria: la jugada que fa
 * el jugador, si esborra diverses línies alhora (dues combinacions d'un cop,
 * una creu, un dau que travessa), multiplica ×2 amb dues línies, ×3,5 amb
 * tres, ×5 amb quatre i 1,5 més per cada una de més (`lineMultiplier`). Els
 * passos de la reacció en cadena, que depenen de les peces que cauen, només
 * multipliquen per la cadena: ×1,5, ×2, ×2,5 i, com a molt, ×3 (abans, com
 * Fibonacci fins a ×13 i també per les línies: la sort pesava molt més que
 * la jugada).
 */
export const CHAIN_MULTIPLIERS = [1, 1.5, 2, 2.5, 3] as const;
export const LINE_MULTIPLIERS = [1, 2, 3.5, 5] as const;

export function chainMultiplier(chain: number): number {
  return CHAIN_MULTIPLIERS[Math.min(CHAIN_MULTIPLIERS.length, Math.max(1, chain)) - 1]!;
}

export function lineMultiplier(lines: number): number {
  const n = Math.max(1, lines);
  if (n <= LINE_MULTIPLIERS.length) return LINE_MULTIPLIERS[n - 1]!;
  return LINE_MULTIPLIERS[LINE_MULTIPLIERS.length - 1]! + 1.5 * (n - LINE_MULTIPLIERS.length);
}

export function stepMultiplier(chain: number, lines: number): number {
  return chain <= 1 ? lineMultiplier(lines) : chainMultiplier(chain);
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

/** Què és un pas: una combinació (i la seva cadena), dos daus junts, un gerro o una clau que arriben a baix, o el que passa en acabar el moviment. */
export type StepKind = 'match' | 'dice' | 'collect' | 'event';

/**
 * Un element que s'activa en un pas, perquè soni (`so.ts`): cada un dels 30
 * elements en té com a mínim un, i alguns dos (l'ou que es clivella o que
 * s'obre, el compte enrere que fa tic o que esclata…).
 */
export type ElementEvent =
  | 'comodi'
  | 'bomba'
  | 'fletxa'
  | 'llamp'
  | 'numero'
  | 'pinzell'
  | 'remoli'
  | 'doble'
  | 'trucat'
  | 'mirall'
  | 'gel'
  | 'cadena'
  | 'caixa'
  | 'caixa2'
  | 'ou'
  | 'ou-obert'
  | 'cofre'
  | 'cofre-obert'
  | 'bloc'
  | 'molsa'
  | 'molsa-creix'
  | 'teranyina'
  | 'tapada'
  | 'clepsidra'
  | 'bruta'
  | 'daurada'
  | 'gerro'
  | 'clau'
  | 'compte'
  | 'compte-esclata'
  | 'camaleo'
  | 'cinta'
  | 'font'
  | 'portal'
  | 'bombeta'
  | 'estrella'
  | 'llufa'
  | 'tortell'
  | 'confeti'
  | 'cor'
  | 'martell'
  | CoverKind
  | 'ninot'
  | 'ninot-fos'
  | 'ninot-tira'
  | 'pala'
  | 'festa';

export interface ClearStep {
  /** Cops que canvien una protecció o un obstacle sense retirar la peça. Només per a l'animació. */
  impacts?: Pos[];
  kind?: StepKind;
  /** Les caselles que desapareixen en aquest pas (per il·luminar-les). */
  removed: Pos[];
  /** Les línies esborrades (`r3`, `c5`), per dibuixar-les, en ordre: primer les de les combinacions. */
  lines: string[];
  /** Les línies que s'esborren pel raig perpendicular d'un dau o d'un mirall (també són a `lines`). */
  dieLines: string[];
  /** El motiu: les caselles del trio o l'escala (o els dos daus junts) que fan esclatar el pas. */
  matched: Pos[];
  /** On són els daus que esclaten i els miralls que desvien el raig (cadascun esborra la seva perpendicular). */
  diceAt: Pos[];
  /** Daus que han esclatat. */
  dice: number;
  construction: boolean;
  /** Pas de la cadena (1, 2, 3…). */
  chain: number;
  /**
   * Les jugades del Remigi que ha fet el pas: trios (grups) i escales. Cada
   * jugada compta una vegada encara que faci més de tres fitxes (un grup de
   * quatre colors o una escala llarga); dues de separades a la mateixa línia,
   * dues. Per als objectius dels nivells (`objectius.ts`).
   */
  melds?: { trio: number; escala: number };
  /** El multiplicador dels punts d'aquest pas (`stepMultiplier`, per les caselles daurades i les fitxes ×2). */
  multiplier: number;
  points: number;
  /** Moviments que es guanyen (clepsidra) o es perden (compte enrere) en aquest pas. */
  moves?: number;
  /** El que ha passat, per al rètol: «Gerro a baix!», «La cinta avança»… */
  label?: string;
  /** Els elements que s'activen en aquest pas (cada un sona d'una manera). */
  events?: ElementEvent[];
  /** On era l'estrella de Nadal (o el tortell de Reis) que ha fet esclatar tot el tauler. */
  star?: Pos;
  /** Quina era: l'estrella o el tortell. */
  starKind?: StarKind;
  /**
   * Les bombetes que esclaten (cadascuna trenca les peces del voltant) i les llufes que s'enganxen
   * (cadascuna penja les fitxes del seu color de la seva fila i la seva columna: `hooks`), amb el seu color.
   */
  bulbs?: Burst[];
  /** On han quedat els comodins (els tres Reis) que deixa el tortell. */
  reis?: Pos[];
  /** On han quedat les fitxes ×2 que deixa el cor de Sant Valentí. */
  cors?: Pos[];
  /** La fitxa de festa que ha fet el seu efecte en aquest pas. */
  festa?: FestaId;
  /** El tauler després de treure les peces, fer-les caure i omplir els forats. */
  grid: Grid;
  /** Les caselles especials després del pas. */
  cells?: Cells;
}

/** Una bombeta que esclata o una llufa que s'enganxa (amb les fitxes que penja). */
export interface Burst {
  pos: Pos;
  color: TileColor;
  kind?: 'llufa' | 'confeti';
  hooks?: Pos[];
}

const DIAGONALS = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;
const AROUND = [-1, 0, 1].flatMap((dr) => [-1, 0, 1].map((dc) => [dr, dc] as const));
const NEXT_TO = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** El so de cada fitxa especial quan forma part del motiu. */
const SPECIAL_EVENT: Partial<Record<Special, ElementEvent>> = {
  comodi: 'comodi',
  bomba: 'bomba',
  fletxaH: 'fletxa',
  fletxaV: 'fletxa',
  llamp: 'llamp',
  numero: 'numero',
  pinzell: 'pinzell',
  remoli: 'remoli',
  doble: 'doble',
  bombeta: 'bombeta',
  llufa: 'llufa',
  confeti: 'confeti',
  pala: 'pala',
  festa: 'festa',
};

/**
 * Què desapareix amb unes combinacions: les seves línies senceres (totes les
 * caselles actives de la línia, també les de l'altra banda d'un buit: els
 * buits no tenen peces i se salten); cada dau d'una línia esborrada esclata i
 * esborra la perpendicular que hi passa (i així en cadena, cada dau una
 * vegada); un mirall desvia el raig cap a la perpendicular. Una escala i un
 * trio que comparteixen casella fan, a més, la creu: la fila i la columna, i
 * les caselles veïnes de la figura. Les fitxes especials del motiu hi afegeixen
 * el seu efecte (fletxa, bomba, diagonals del comodí, llamp, número).
 *
 * `removed`: les caselles tocades de ple (les peces protegides només perden
 * la protecció); `weak`: les veïnes del motiu (trenquen caixes, molsa, ous i
 * cofres, destapen fitxes i obren cadenes).
 */
export function clearSet(grid: Grid, matches: readonly Match[], cells?: Cells) {
  const remove = new Set<string>();
  const lines = new Set<string>();
  const exploded = new Set<string>();
  const mirrored = new Set<string>();
  const diceAt: Pos[] = [];
  const dieLines: string[] = [];
  const events = new Set<ElementEvent>();
  /** L'estrella de Nadal que toca un raig (fa esclatar tot el tauler). */
  let star: Pos | null = null;
  let starKind: StarKind | null = null;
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

  const matched = new Map<string, Pos>();
  for (const m of matches) for (const p of m.cells) matched.set(`${p.row},${p.col}`, p);
  const specials: { pos: Pos; piece: TilePiece }[] = [];
  for (const p of matched.values()) {
    const piece = grid[p.row]![p.col];
    if (piece?.kind === 'tile' && piece.special) specials.push({ pos: p, piece });
  }
  for (const { piece } of specials) {
    const event = SPECIAL_EVENT[piece.special!];
    if (event) events.add(event);
  }
  // La fletxa del motiu esborra la seva fila o columna.
  for (const { pos, piece } of specials) {
    if (piece.special === 'fletxaH') push('row', pos.row);
    if (piece.special === 'fletxaV') push('col', pos.col);
  }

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
        for (const [dr, dc] of NEXT_TO) {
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
      const at = `${pos.row},${pos.col}`;
      // El mirall desvia el raig: també s'esborra la perpendicular que hi passa.
      if (cellOf(cells, pos)?.kind === 'mirall' && !mirrored.has(at)) {
        mirrored.add(at);
        events.add('mirall');
        diceAt.push(pos);
        if (dir === 'row') push('col', pos.col, true);
        else push('row', pos.row, true);
      }
      const piece = grid[pos.row]![pos.col];
      if (!piece) continue;
      remove.add(at);
      if (isStar(piece) && !star) {
        star = pos;
        starKind = piece.kind as StarKind;
        events.add(starKind);
      }
      if (piece.kind === 'die' && !exploded.has(piece.id)) {
        exploded.add(piece.id);
        if (piece.trucat) events.add('trucat');
        diceAt.push(pos);
        // El dau esborra la perpendicular: la seva columna si era una fila, i al revés. El trucat, les dues.
        if (dir === 'row' || piece.trucat) push('col', pos.col, true);
        if (dir === 'col' || piece.trucat) push('row', pos.row, true);
      }
    }
  }
  const hit = (p: Pos) => {
    if (!inside(p)) return;
    const piece = grid[p.row]![p.col];
    // L'estrella de Nadal només la desperta un raig de fila o columna.
    if (piece && (!isStar(piece) || star)) remove.add(`${p.row},${p.col}`);
  };
  for (const p of ring) hit(p);

  // Els efectes de les fitxes especials del motiu.
  const shovelWeak: Pos[] = [];
  let shoveled = 0;
  const festes: FestaId[] = [];
  for (const { pos, piece } of specials) {
    if (piece.special === 'comodi') {
      for (const [dr, dc] of DIAGONALS)
        for (let k = 1; k < SIZE; k++) hit({ row: pos.row + dr * k, col: pos.col + dc * k });
    } else if (piece.special === 'bomba') {
      for (const [dr, dc] of AROUND) hit({ row: pos.row + dr, col: pos.col + dc });
    } else if (piece.special === 'pala') {
      // La pala de neu: a la seva fila i la seva columna, treu la neu, el glaç, les caixes, la molsa, el gel, les
      // cadenes i el ninot (un cop a cadascun; les fitxes normals no es toquen) i destapa les fitxes tapades.
      for (let k = 0; k < SIZE; k++)
        for (const q of [{ row: pos.row, col: k }, { row: k, col: pos.col }]) {
          const p = grid[q.row]![q.col];
          if (!p || (q.row === pos.row && q.col === pos.col)) continue;
          if (p.kind === 'tile' && p.hidden) shovelWeak.push(q);
          else if ((p.kind === 'tile' && p.guard) || (p.kind !== 'tile' && p.kind !== 'die' && !isStar(p) && p.kind !== 'gerro' && p.kind !== 'clau' && p.kind !== 'cadenat')) {
            if (!remove.has(`${q.row},${q.col}`)) shoveled++;
            hit(q);
          }
        }
    } else if (piece.special === 'festa' && piece.festa) {
      const effect = FESTA[piece.festa].effect;
      festes.push(piece.festa);
      if (effect.kind === 'creu')
        for (let k = 0; k < SIZE; k++) {
          hit({ row: pos.row, col: k });
          hit({ row: k, col: pos.col });
        }
      else if (effect.kind === 'esclat')
        for (let dr = -effect.r; dr <= effect.r; dr++) for (let dc = -effect.r; dc <= effect.r; dc++) hit({ row: pos.row + dr, col: pos.col + dc });
      else if (effect.kind === 'color')
        for (let row = 0; row < SIZE; row++)
          for (let col = 0; col < SIZE; col++) {
            const q = grid[row]![col];
            if (q?.kind === 'tile' && !isWild(q) && q.color === piece.color) hit({ row, col });
          }
      else {
        // Les campanades: `n` fitxes a l'atzar (reproduïble: a partir de l'identificador de la fitxa).
        const tiles: Pos[] = [];
        for (let row = 0; row < SIZE; row++)
          for (let col = 0; col < SIZE; col++) {
            const q = grid[row]![col];
            if (q?.kind === 'tile' && !remove.has(`${row},${col}`)) tiles.push({ row, col });
          }
        let h = 2166136261;
        for (const ch of piece.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
        for (let k = 0; k < effect.n && tiles.length; k++) {
          h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0;
          const [q] = tiles.splice(h % tiles.length, 1);
          hit(q!);
        }
      }
    } else if (piece.special === 'llamp' || piece.special === 'numero') {
      for (let row = 0; row < SIZE; row++)
        for (let col = 0; col < SIZE; col++) {
          const q = grid[row]![col];
          if (q?.kind !== 'tile' || isWild(q)) continue;
          if (piece.special === 'llamp' ? q.color === piece.color : !isBulb(q) && q.value === piece.value) hit({ row, col });
        }
    }
  }

  // L'estrella de Nadal tocada per un raig: esclata tot el tauler.
  if (star)
    for (let row = 0; row < SIZE; row++) for (let col = 0; col < SIZE; col++) hit({ row, col });

  // La bombeta que s'esborra (en un trio, en una escala o tocada per un raig)
  // esclata i trenca totes les peces del voltant; les bombetes veïnes
  // esclaten també, en cadena. Amb gel o cadena, només perd la protecció.
  // La llufa dels Innocents, en canvi, s'enganxa a l'esquena de totes les
  // fitxes del seu color de la seva fila i la seva columna, que se'n van amb
  // ella (i les llufes penjades fan el mateix, en cadena).
  const bulbs: Burst[] = [];
  const burst = new Set<string>();
  for (let grew = true; grew; ) {
    grew = false;
    for (const key of [...remove]) {
      if (burst.has(key)) continue;
      const [row, col] = key.split(',').map(Number) as [number, number];
      const piece = grid[row]![col];
      if (piece?.kind !== 'tile' || !isBulb(piece) || piece.guard) continue;
      burst.add(key);
      const kind = piece.special as BulbKind;
      events.add(kind);
      grew = true;
      if (kind === 'bombeta') {
        bulbs.push({ pos: { row, col }, color: piece.color });
        for (const [dr, dc] of AROUND) hit({ row: row + dr, col: col + dc });
        continue;
      }
      // La llufa, a la fila i la columna; el confeti de Carnestoltes, a les dues diagonals.
      const lines: Pos[] = [];
      for (let k = -SIZE; k <= SIZE; k++) {
        if (kind === 'llufa') {
          if (k >= 0 && k < SIZE) lines.push({ row, col: k }, { row: k, col });
        } else lines.push({ row: row + k, col: col + k }, { row: row + k, col: col - k });
      }
      const hooks: Pos[] = [];
      for (const q of lines) {
          if (!inside(q) || (q.row === row && q.col === col)) continue;
          if (hooks.some((h) => h.row === q.row && h.col === q.col)) continue;
          const other = grid[q.row]![q.col];
          if (other?.kind !== 'tile' || other.color !== piece.color || isWild(other) || other.hidden) continue;
          if (remove.has(`${q.row},${q.col}`)) continue;
          hooks.push(q);
          hit(q);
        }
      bulbs.push({ pos: { row, col }, color: piece.color, kind: kind as 'llufa' | 'confeti', hooks });
    }
  }

  const weak = new Set<string>(shovelWeak.map((p) => `${p.row},${p.col}`));
  for (const p of matched.values())
    for (const [dr, dc] of NEXT_TO) {
      const q = { row: p.row + dr, col: p.col + dc };
      const at = `${q.row},${q.col}`;
      if (inside(q) && grid[q.row]![q.col] && !remove.has(at)) weak.add(at);
    }

  const toPos = (key: string) => {
    const [row, col] = key.split(',').map(Number);
    return { row: row!, col: col! };
  };
  return {
    removed: [...remove].map(toPos),
    weak: [...weak].map(toPos),
    lines: [...lines],
    dieLines,
    dice: exploded.size,
    diceAt,
    matched: [...matched.values()],
    specials,
    construction,
    star: star as Pos | null,
    starKind: starKind as StarKind | null,
    bulbs,
    hooks: bulbs.reduce((n, b) => n + (b.hooks?.length ?? 0), 0),
    shoveled,
    festes,
    events: [...events],
  };
}

/** El que fa un pas sobre el tauler: el que realment desapareix, els punts de més i els moviments. */
interface HitResult {
  impacts: Pos[];
  grid: Grid;
  removed: Pos[];
  bonus: number;
  moves: number;
  /** S'ha tocat alguna molsa (llavors no s'escampa). */
  moss: boolean;
  events: Set<ElementEvent>;
}

/**
 * Aplica els cops d'un pas. De ple (`strong`): les fitxes i els daus
 * desapareixen (si tenen gel o cadena, només perden la protecció), el bloc i
 * la molsa també; la caixa, l'ou i el cofre perden un cop; el gerro, la clau i
 * el cadenat no es toquen. Al costat del motiu (`weak`): les caixes, els ous i
 * els cofres perden un cop, la molsa desapareix, les fitxes tapades es destapen
 * i les cadenes s'obren.
 */
function applyHits(grid: Grid, cells: Cells | undefined, strong: Pos[], weak: Pos[], rng: Rng, numbers: number, smash = false): HitResult {
  const next = cloneGrid(grid);
  const removed: Pos[] = [];
  let bonus = 0;
  let moves = 0;
  let moss = false;
  const events = new Set<ElementEvent>();
  const impacts: Pos[] = [];
  const gone = new Set<string>();
  const removeAt = (p: Pos) => {
    const piece = next[p.row]![p.col];
    if (!piece) return;
    if (piece.kind === 'molsa') {
      moss = true;
      events.add('molsa');
    }
    if (piece.kind === 'bloc') events.add('bloc');
    if (piece.kind === 'caixa') events.add('caixa');
    if (piece.kind === 'tile' && piece.special === 'clepsidra') {
      moves += HOURGLASS_MOVES;
      events.add('clepsidra');
    }
    next[p.row]![p.col] = null;
    removed.push(p);
    gone.add(`${p.row},${p.col}`);
    const cell = cellOf(cells, p);
    if (cell?.kind === 'teranyina') {
      cells![p.row]![p.col] = null;
      events.add('teranyina');
    }
    if (cell?.kind === 'bruta') {
      cells![p.row]![p.col] = null;
      bonus += POINTS.clean;
      events.add('bruta');
    }
  };
  const opened: Pos[] = [];
  /** Les capes del clima (neu, glaç, bassal…) perden un cop; quan no en queden, la fitxa de sota queda destapada. */
  const crack = (p: Pos, piece: ObstaclePiece) => {
    impacts.push(p);
    events.add(piece.kind as CoverKind);
    const hp = (piece.hp ?? 1) - 1;
    if (hp > 0) next[p.row]![p.col] = { ...piece, hp };
    else next[p.row]![p.col] = piece.under ?? randomTile(rng, numbers);
    gone.add(`${p.row},${p.col}`);
  };
  const damage = (p: Pos, piece: ObstaclePiece) => {
    const hp = (piece.hp ?? 1) - 1;
    if (hp > 0) {
      impacts.push(p);
      next[p.row]![p.col] = { ...piece, hp };
      events.add(piece.kind === 'caixa' ? 'caixa2' : piece.kind === 'ou' ? 'ou' : piece.kind === 'ninot' ? 'ninot' : 'cofre');
      return;
    }
    if (piece.kind === 'ninot') {
      events.add('ninot-fos');
      removeAt(p);
      return;
    }
    if (piece.kind === 'ou' || piece.kind === 'cofre') events.add(`${piece.kind}-obert`);
    if (piece.kind === 'caixa') removeAt(p);
    else if (piece.kind === 'ou' || piece.kind === 'cofre') {
      impacts.push(p);
      // L'ou es trenca i en surt un comodí; el cofre, un comodí i dos daus.
      next[p.row]![p.col] = { ...randomTile(rng, numbers), special: 'comodi' };
      if (piece.kind === 'cofre') opened.push(p);
    }
  };
  for (const p of strong) {
    const piece = next[p.row]![p.col];
    if (!piece) continue;
    if (isStar(piece)) removeAt(p);
    else if (smash && (piece.kind === 'tile' || piece.kind === 'caixa' || isCover(piece.kind) || piece.kind === 'ninot')) removeAt(p);
    else if (isCover(piece.kind)) crack(p, piece as ObstaclePiece);
    else if (piece.kind === 'tile' && piece.guard) {
      impacts.push(p);
      events.add(piece.guard);
      const { guard: _guard, ...rest } = piece;
      next[p.row]![p.col] = rest;
    } else if (piece.kind === 'tile' || piece.kind === 'die' || piece.kind === 'bloc' || piece.kind === 'molsa') removeAt(p);
    else if (piece.kind === 'caixa' || piece.kind === 'ou' || piece.kind === 'cofre' || piece.kind === 'ninot') damage(p, piece);
  }
  for (const p of weak) {
    const piece = next[p.row]![p.col];
    if (!piece || gone.has(`${p.row},${p.col}`)) continue;
    if (piece.kind === 'tile') {
      if (piece.hidden || piece.guard === 'cadena') {
        impacts.push(p);
        events.add(piece.hidden ? 'tapada' : 'cadena');
        const copy: TilePiece = { ...piece };
        delete copy.hidden;
        if (copy.guard === 'cadena') delete copy.guard;
        next[p.row]![p.col] = copy;
      }
    } else if (piece.kind === 'molsa') removeAt(p);
    else if (isCover(piece.kind)) crack(p, piece as ObstaclePiece);
    else if (piece.kind === 'caixa' || piece.kind === 'ou' || piece.kind === 'cofre' || piece.kind === 'ninot') damage(p, piece);
  }
  for (const p of opened) {
    const tiles: Pos[] = [];
    for (let row = 0; row < SIZE; row++)
      for (let col = 0; col < SIZE; col++) {
        const q = next[row]![col];
        if (q?.kind === 'tile' && !q.special && !q.guard && !q.hidden && !(row === p.row && col === p.col)) tiles.push({ row, col });
      }
    for (let k = 0; k < 2 && tiles.length; k++) {
      const [t] = tiles.splice(pickInt(rng, tiles.length), 1);
      next[t!.row]![t!.col] = randomDie(rng, numbers);
    }
  }
  return { grid: next, removed, impacts, bonus, moves, moss, events };
}

/** Els efectes de després d'esborrar: el pinzell pinta les veïnes del seu color i el remolí barreja el 3×3 (les bombetes no canvien de color). */
function afterEffects(grid: Grid, cells: Cells | undefined, specials: { pos: Pos; piece: TilePiece }[], rng: Rng) {
  for (const { pos, piece } of specials) {
    if (piece.special === 'pinzell') {
      for (const [dr, dc] of NEXT_TO) {
        const q = grid[pos.row + dr]?.[pos.col + dc];
        if (q?.kind === 'tile' && !isWild(q) && !isBulb(q)) q.color = piece.color;
      }
    } else if (piece.special === 'remoli') {
      const spots: Pos[] = [];
      for (const [dr, dc] of AROUND) {
        const q = { row: pos.row + dr, col: pos.col + dc };
        if (inside(q) && canSwap(grid[q.row]![q.col], cellOf(cells, q))) spots.push(q);
      }
      const pieces = spots.map((q) => grid[q.row]![q.col]!);
      for (let i = pieces.length - 1; i > 0; i--) {
        const j = pickInt(rng, i + 1);
        [pieces[i], pieces[j]] = [pieces[j]!, pieces[i]!];
      }
      spots.forEach((q, i) => (grid[q.row]![q.col] = pieces[i]!));
    }
  }
}

/**
 * Les peces cauen cap avall per omplir els forats, dins de cada tram vertical
 * continu de caselles actives: un buit permanent les atura, i també una peça
 * fixa (bloc, molsa, cadenat, cadena, teranyina). Els forats queden a la
 * capçalera de cada tram, per on entren les peces noves.
 */
export function applyGravity(grid: Grid, mask?: Mask, cells?: Cells): Grid {
  const next = emptyGrid();
  for (let col = 0; col < SIZE; col++) {
    for (const { from, to } of activeRuns(mask, `c${col}`)) {
      let row = to;
      for (let r = to; r >= from; r--) {
        const piece = grid[r]![col];
        if (isFixed(piece, cellOf(cells, { row: r, col }))) {
          // Una peça fixa no cau i fa de terra de les de sobre.
          next[r]![col] = piece;
          row = r - 1;
          continue;
        }
        if (piece) next[row--]![col] = piece;
      }
    }
  }
  return next;
}

/* ---------- Peces noves ---------- */

/** El que pot entrar per dalt durant la partida, a part de les fitxes i els daus. */
export type SpawnKind = Special | 'trucat' | 'caixa' | 'ou' | 'tapada' | 'gel';

/** El número que porta una bombeta o una llufa (no compta: fa de qualsevol). */
export const BULB_VALUE = 1;

/**
 * Com surten les peces noves i on: l'ajuda (0–1), si es poden fer daus, el
 * rang de números de les fitxes i la forma del tauler.
 */
export interface Spawn {
  /** Probabilitat que una peça nova encaixi amb una veïna (mateix número o escala). */
  help: number;
  /** Probabilitat que surti un dau (per defecte, `DIE_CHANCE`; més alta després d'una cadena). */
  dieChance?: number;
  /** Fracció de combinacions espontànies que es conserven abans del segon sorteig. */
  keepCascade?: number;
  /** Les fitxes van de l'1 a aquest número (per defecte, 6). Els daus tenen tantes cares com números. */
  numbers?: number;
  /** Les caselles actives (per defecte, totes). */
  mask?: Mask;
  /** Les caselles especials del tauler (es copien: el resultat les torna canviades). */
  cells?: Cells;
  /** Probabilitat que una peça nova porti cada element del nivell. */
  extras?: Partial<Record<SpawnKind, number>>;
  /** Per Nadal (o al gener): les peces que serien daus surten com a bombetes de l'arbre (o llufes; `true`, bombetes). */
  bulbs?: boolean | BulbKind;
  /**
   * Si les peces noves es tornen a sortejar perquè quedin jugades i alguna de
   * doble (`improveFresh`). Per defecte, sí; el cofre del camí, no.
   */
  rich?: boolean;
  /** «Cadenes potenciades» (`CHAIN_HELP_BOOST`): quant més valen els passos de la reacció en cadena (1: el doble). La jugada del jugador no canvia. */
  chainBoost?: number;
}

/** Les bombetes (i les llufes) del tauler. */
export function countBulbs(grid: Grid): number {
  let n = 0;
  for (const row of grid) for (const p of row) if (isBulb(p)) n++;
  return n;
}

/** Quina peça de temporada fa de dau: `true` vol dir bombeta. */
export const bulbKindOf = (bulbs: boolean | BulbKind | undefined): BulbKind | null => (bulbs === true ? 'bombeta' : bulbs || null);

/** Elements especials al tauler, com a molt, perquè no l'omplin. */
export const MAX_ELEMENTS = 14;
const COUNTDOWN_START = 9;

/** Una peça nova amb un element (la fitxa especial, el dau trucat, la caixa…). */
export function elementPiece(kind: SpawnKind, rng: Rng, numbers: number): Piece {
  if (kind === 'trucat') return { ...randomDie(rng, numbers), trucat: true };
  if (kind === 'caixa') return { id: newId(rng), kind: 'caixa', hp: 1 };
  if (kind === 'ou') return { id: newId(rng), kind: 'ou', hp: 2 };
  const tile = randomTile(rng, numbers);
  if (kind === 'tapada') return { ...tile, hidden: true };
  if (kind === 'gel') return { ...tile, guard: 'gel' };
  if (kind === 'compte') return { ...tile, special: 'compte', count: COUNTDOWN_START };
  if (kind === 'bombeta' || kind === 'llufa' || kind === 'confeti') return { ...tile, value: BULB_VALUE, special: kind, wildMax: numbers };
  return { ...tile, special: kind };
}

/**
 * Una peça nova per a la casella `pos`. Amb probabilitat `help` s'assembla a
 * una veïna ja posada (el mateix número d'un altre color, o el número del
 * costat del mateix color), cosa que fa més fàcil combinar.
 */
/** Hi ha alguna clepsidra al tauler? */
function hasHourglass(grid: Grid): boolean {
  return grid.some((row) => row.some((p) => p?.kind === 'tile' && p.special === 'clepsidra'));
}

/** `out.helped`: si la peça l'ha triat l'ajuda (encaixa amb una veïna a propòsit). */
export function spawnPiece(grid: Grid, pos: Pos, rng: Rng, spawn: Spawn, out?: { helped: boolean }): Piece {
  const numbers = spawn.numbers ?? MAX_NUMBER;
  if (nextRandom(rng) < (spawn.dieChance ?? DIE_CHANCE)) {
    if (!spawn.bulbs && countDice(grid) < MAX_DICE) return randomDie(rng, numbers);
    if (spawn.bulbs && countBulbs(grid) < MAX_DICE) return elementPiece(bulbKindOf(spawn.bulbs)!, rng, numbers);
  }
  if (spawn.extras) {
    const r = nextRandom(rng);
    if (countElements(grid) < MAX_ELEMENTS) {
      let acc = 0;
      for (const [kind, chance] of Object.entries(spawn.extras) as [SpawnKind, number][]) {
        acc += chance;
        // Una sola clepsidra al tauler alhora: amb moltes, la partida guanyava més moviments dels que gastava.
        if (r < acc && !(kind === 'clepsidra' && hasHourglass(grid))) return elementPiece(kind, rng, numbers);
        if (r < acc) break;
      }
    }
  }
  if (nextRandom(rng) < spawn.help) {
    const neighbours: TilePiece[] = [];
    for (const [dr, dc] of [[1, 0], [0, 1], [0, -1], [2, 0]] as const) {
      const p = grid[pos.row + dr]?.[pos.col + dc];
      if (p?.kind === 'tile' && !anyNumber(p)) neighbours.push(p);
    }
    if (neighbours.length) {
      const near = neighbours[pickInt(rng, neighbours.length)]!;
      if (out) out.helped = true;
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

/**
 * Quantes vegades es torna a sortejar una fitxa nova que faria combinació en
 * entrar. Amb una, encara hi ha cascades (1,45 passos per jugada) però el
 * jugador que tria bé fa unes 2 vegades els punts del que juga a l'atzar (sense,
 * amb l'1–3, 1,17: les cascades ho decidien tot).
 */
export const CALM_TRIES = 1;

// Només als nivells jugables. El calibratge base continua mesurant sense
// aquest ajut perquè no el compensi automàticament apujant els llindars.
export const cascadeShare = (numbers: number) => numbers >= 6 ? 0.5 : numbers === 5 ? 0.35 : numbers === 4 ? 0.2 : 0;

/** La peça `piece`, posada a `pos`, faria un trio o una escala (en fila o en columna)? */
function makesLineAt(grid: Grid, pos: Pos, piece: Piece): boolean {
  const old = grid[pos.row]![pos.col];
  grid[pos.row]![pos.col] = piece;
  let hit = false;
  for (const [dr, dc] of [[0, 1], [1, 0]] as const) {
    for (let start = -2; start <= 0 && !hit; start++) {
      const pieces: Piece[] = [];
      for (let k = 0; k < 3; k++) {
        const r = pos.row + dr * (start + k);
        const c = pos.col + dc * (start + k);
        const q = r >= 0 && r < SIZE && c >= 0 && c < SIZE ? grid[r]![c] : null;
        if (!isMatchable(q)) break;
        pieces.push(q!);
      }
      if (pieces.length === 3 && (isEscala(pieces) || isTrio(pieces))) hit = true;
    }
  }
  grid[pos.row]![pos.col] = old;
  return hit;
}

/** Omple els forats de les caselles actives amb peces noves; retorna on n'han entrat. */
export function refill(grid: Grid, rng: Rng, spawn: Spawn): Pos[] {
  const added: Pos[] = [];
  // De baix a dalt, perquè l'ajuda es fixi en les peces que ja hi són.
  for (let row = SIZE - 1; row >= 0; row--) {
    for (let col = 0; col < SIZE; col++) {
      if (grid[row]![col] || !isActive(spawn.mask, { row, col })) continue;
      const pos = { row, col };
      const drawn = { helped: false };
      let piece = spawnPiece(grid, pos, rng, spawn, drawn);
      // Les fitxes noves, si poden, no fan combinació en entrar: amb l'1–3, les cascades de peces noves
      // no s'acabaven i la sort pesava més que la jugada triada. Les de l'ajuda es queden com són.
      for (let t = 0; t < CALM_TRIES && !drawn.helped && isPlainPiece(piece) && makesLineAt(grid, pos, piece); t++) {
        if (spawn.keepCascade && nextRandom(rng) < spawn.keepCascade) break;
        piece = spawnPiece(grid, pos, rng, { ...spawn, extras: undefined, dieChance: 0 });
      }
      grid[row]![col] = piece;
      added.push(pos);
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
  for (const p of [pa, pb]) if (p.kind === 'die') p.face = (p.face % facesOf(p)) + 1;
  return next;
}

export type MoveKind = 'invalid' | 'match' | 'die' | 'dice';

/** Les dues caselles són veïnes: al costat, o els dos portals. */
export function linked(a: Pos, b: Pos, cells?: Cells): boolean {
  if (areAdjacent(a, b)) return true;
  return cellOf(cells, a)?.kind === 'portal' && cellOf(cells, b)?.kind === 'portal' && (a.row !== b.row || a.col !== b.col);
}

/**
 * Què és intercanviar `a` i `b`: dues fitxes, només si fan una combinació
 * (`match`); amb un dau, sempre (`die`, gasta un moviment encara que no
 * combini); dos daus, la combinació de daus (`dice`). Les peces fixes, les
 * fitxes amb gel, els obstacles i els buits no es poden moure.
 */
export function moveKind(grid: Grid, a: Pos, b: Pos, mask?: Mask, cells?: Cells): MoveKind {
  if (!isActive(mask, a) || !isActive(mask, b) || !linked(a, b, cells)) return 'invalid';
  const pa = grid[a.row]![a.col];
  const pb = grid[b.row]![b.col];
  if (!canSwap(pa, cellOf(cells, a)) || !canSwap(pb, cellOf(cells, b))) return 'invalid';
  if (pa!.kind === 'die' && pb!.kind === 'die') return 'dice';
  if (findMatches(swapped(grid, a, b)).length > 0) return 'match';
  return pa!.kind === 'die' || pb!.kind === 'die' ? 'die' : 'invalid';
}

/**
 * Quantes combinacions fa una jugada d'entrada: les línies diferents (files o
 * columnes) on queda un trio o una escala en intercanviar `a` i `b`. Una
 * jugada «doble» en fa dues o més: les dues fitxes combinen cadascuna pel seu
 * costat, o fan una creu. (Sense comptar els daus ni la cadena, que no es
 * veuen fins després.)
 */
export function comboLines(grid: Grid, a: Pos, b: Pos): number {
  const lines = new Set<string>();
  for (const m of findMatches(swapped(grid, a, b))) lines.add(m.dir === 'row' ? `r${m.cells[0]!.row}` : `c${m.cells[0]!.col}`);
  return lines.size;
}

/** Hi ha trio o escala a la fila (`row`) o columna (`col`) `i`? Mira només aquesta línia. */
function lineHasMatch(grid: Grid, dir: 'row' | 'col', i: number): boolean {
  for (let b = 0; b + 2 < SIZE; b++) {
    const pieces: Piece[] = [];
    for (let k = 0; k < 3; k++) {
      const piece = dir === 'row' ? grid[i]![b + k] : grid[b + k]![i];
      if (!isMatchable(piece)) break;
      pieces.push(piece!);
    }
    if (pieces.length === 3 && (isEscala(pieces) || isTrio(pieces))) return true;
  }
  return false;
}

/**
 * Com `comboLines`, però de pressa i només per a un tauler sense
 * combinacions: intercanvia al mateix tauler, mira les línies de `a` i `b`
 * i ho desfà.
 */
function quickLines(grid: Grid, a: Pos, b: Pos): number {
  const pa = grid[a.row]![a.col]!;
  const pb = grid[b.row]![b.col]!;
  const turned = (p: Piece): Piece => (p.kind === 'die' ? { ...p, face: (p.face % facesOf(p)) + 1 } : p);
  grid[a.row]![a.col] = turned(pb);
  grid[b.row]![b.col] = turned(pa);
  let n = 0;
  const rows = a.row === b.row ? [a.row] : [a.row, b.row];
  const cols = a.col === b.col ? [a.col] : [a.col, b.col];
  for (const r of rows) if (lineHasMatch(grid, 'row', r)) n++;
  for (const c of cols) if (lineHasMatch(grid, 'col', c)) n++;
  grid[a.row]![a.col] = pa;
  grid[b.row]![b.col] = pb;
  return n;
}

/**
 * Una fitxa normal i visible: sense res d'especial (comodí, bombeta, clepsidra…),
 * ni tapada, ni protegida. Els daus, la neu i el glaç no ho són.
 */
export function isPlainTile(p: Piece | null | undefined): p is TilePiece {
  return p?.kind === 'tile' && !p.special && !p.hidden && !p.guard;
}

/** Hi ha, a la fila o la columna de `pos`, un trio o una escala que inclou `pos` i és tot de fitxes normals? */
function plainLineAt(grid: Grid, pos: Pos): boolean {
  for (const [dr, dc] of [[0, 1], [1, 0]] as const) {
    for (let start = -2; start <= 0; start++) {
      const pieces: Piece[] = [];
      for (let k = 0; k < 3; k++) {
        const r = pos.row + dr * (start + k);
        const c = pos.col + dc * (start + k);
        const q = r >= 0 && r < SIZE && c >= 0 && c < SIZE ? grid[r]![c] : null;
        if (!isPlainTile(q)) break;
        pieces.push(q);
      }
      if (pieces.length === 3 && (isEscala(pieces) || isTrio(pieces))) return true;
    }
  }
  return false;
}

/**
 * Una jugada senzilla (la que ha de saber veure qualsevol): l'intercanvi de
 * dues fitxes veïnes (no pels portals), normals i visibles, que fa un trio o
 * una escala de fitxes normals. Les dels daus, els comodins, les bombetes o
 * els portals són «especials». `grid` no ha de tenir combinacions fetes.
 */
function quickSimple(grid: Grid, a: Pos, b: Pos): boolean {
  const pa = grid[a.row]![a.col];
  const pb = grid[b.row]![b.col];
  if (!areAdjacent(a, b) || !isPlainTile(pa) || !isPlainTile(pb)) return false;
  grid[a.row]![a.col] = pb;
  grid[b.row]![b.col] = pa;
  const ok = plainLineAt(grid, a) || plainLineAt(grid, b);
  grid[a.row]![a.col] = pa;
  grid[b.row]![b.col] = pb;
  return ok;
}

/** Les jugades senzilles són en zones diferents del tauler: n'hi ha dues a 3 caselles o més l'una de l'altra. */
export function spreadOut(moves: readonly (readonly [Pos, Pos])[]): boolean {
  for (let i = 0; i < moves.length; i++)
    for (let j = i + 1; j < moves.length; j++) {
      const a = moves[i]![0];
      const b = moves[j]![0];
      if (Math.max(Math.abs(a.row - b.row), Math.abs(a.col - b.col)) >= 3) return true;
    }
  return false;
}

/** Les jugades d'un tauler: totes, quantes són dobles, quantes senzilles i si les senzilles són en zones diferents. */
export interface BoardStats {
  moves: number;
  doubles: number;
  simple: number;
  spread: boolean;
}

/** Les jugades del tauler i quantes en són de dobles (dues combinacions o més d'un cop) i de senzilles. */
export function moveStats(grid: Grid, mask?: Mask, cells?: Cells): BoardStats {
  if (findMatches(grid).length) {
    const c = classifyMoves(grid, mask, cells);
    return { moves: c.all.length, doubles: c.doubles.length, simple: c.simple.length, spread: spreadOut(c.simple) };
  }
  let moves = 0;
  let doubles = 0;
  const simple: [Pos, Pos][] = [];
  const count = (a: Pos, b: Pos) => {
    if (!isActive(mask, a) || !isActive(mask, b) || !linked(a, b, cells)) return;
    const pa = grid[a.row]![a.col];
    const pb = grid[b.row]![b.col];
    if (!canSwap(pa, cellOf(cells, a)) || !canSwap(pb, cellOf(cells, b))) return;
    if (pa!.kind === 'die' && pb!.kind === 'die') {
      moves++;
      return;
    }
    const n = quickLines(grid, a, b);
    if (n > 0) moves++;
    if (n >= 2) doubles++;
    if (n > 0 && quickSimple(grid, a, b)) simple.push([a, b]);
  };
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++) {
      if (col + 1 < SIZE) count({ row, col }, { row, col: col + 1 });
      if (row + 1 < SIZE) count({ row, col }, { row: row + 1, col });
    }
  const [p, q] = portals(cells);
  if (p && q && !areAdjacent(p, q)) count(p, q);
  return { moves, doubles, simple: simple.length, spread: spreadOut(simple) };
}

/** Les jugades del tauler, per tipus: totes, les senzilles, les especials (daus, comodins, portals…) i les dobles. */
export interface MoveClasses {
  all: [Pos, Pos][];
  simple: [Pos, Pos][];
  special: [Pos, Pos][];
  doubles: [Pos, Pos][];
}

/** Classifica les jugades que puntuen (`scoringMoves`): senzilles o especials, i les dobles (dues línies o més). */
export function classifyMoves(grid: Grid, mask?: Mask, cells?: Cells): MoveClasses {
  const all = scoringMoves(grid, mask, cells);
  const out: MoveClasses = { all, simple: [], special: [], doubles: [] };
  for (const move of all) {
    const [a, b] = move;
    const pa = grid[a.row]![a.col];
    const pb = grid[b.row]![b.col];
    let simple = false;
    if (areAdjacent(a, b) && isPlainTile(pa) && isPlainTile(pb)) {
      const after = swapped(grid, a, b);
      simple = plainLineAt(after, a) || plainLineAt(after, b);
    }
    (simple ? out.simple : out.special).push(move);
    if (moveKind(grid, a, b, mask, cells) === 'match' && comboLines(grid, a, b) >= 2) out.doubles.push(move);
  }
  return out;
}

/**
 * La jugada més fàcil d'entendre (la de la pista automàtica): una de senzilla,
 * si n'hi ha; si no, una combinació entre veïnes, dos daus junts i, al final,
 * pels portals. No busca la que fa més punts.
 */
export function easyMove(grid: Grid, mask?: Mask, cells?: Cells): [Pos, Pos] | null {
  const c = classifyMoves(grid, mask, cells);
  const middle = (list: [Pos, Pos][]) => list[Math.floor(list.length / 2)] ?? null;
  if (c.simple.length) {
    // Les d'una sola línia, abans que les dobles: s'entenen millor.
    const single = c.simple.filter((m) => !c.doubles.includes(m));
    return middle(single.length ? single : c.simple);
  }
  const near = c.all.filter(([a, b]) => areAdjacent(a, b));
  return middle(near.filter(([a, b]) => moveKind(grid, a, b, mask, cells) === 'match')) ?? middle(near) ?? middle(c.all);
}

/** El que farà directament un intercanvi (sense les cascades, que encara no es coneixen). */
export interface SwapPreview {
  /** Les caselles del trio o l'escala (el motiu). */
  matched: Pos[];
  /** Les línies que s'esborren d'entrada (també les dels daus que hi esclaten). */
  lines: number;
  /** El multiplicador del primer pas, el mateix que farà servir el motor. */
  multiplier: number;
}

/** El primer pas d'un intercanvi que combina, tal com el calcularà el motor (`resolve`); null si no combina. */
export function previewSwap(grid: Grid, a: Pos, b: Pos, mask?: Mask, cells?: Cells): SwapPreview | null {
  if (moveKind(grid, a, b, mask, cells) !== 'match') return null;
  const after = swapped(grid, a, b);
  const set = clearSet(after, findMatches(after), cells);
  let factor = 1;
  if (set.matched.some((p) => cellOf(cells, p)?.kind === 'daurada')) factor *= 2;
  if (set.specials.some((sp) => sp.piece.special === 'doble')) factor *= 2;
  return { matched: set.matched, lines: set.lines.length, multiplier: stepMultiplier(1, set.lines.length) * factor };
}

/** Els dos portals del tauler, si n'hi ha. */
function portals(cells?: Cells): Pos[] {
  const found: Pos[] = [];
  if (!cells) return found;
  for (let row = 0; row < SIZE; row++) for (let col = 0; col < SIZE; col++) if (cells[row]![col]?.kind === 'portal') found.push({ row, col });
  return found;
}

/** Les jugades que fan combinació (o combinen dos daus). */
export function scoringMoves(grid: Grid, mask?: Mask, cells?: Cells): [Pos, Pos][] {
  const moves: [Pos, Pos][] = [];
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      for (const b of [{ row, col: col + 1 }, { row: row + 1, col }]) {
        if (!inside(b)) continue;
        const kind = moveKind(grid, { row, col }, b, mask, cells);
        if (kind === 'match' || kind === 'dice') moves.push([{ row, col }, b]);
      }
    }
  }
  const [p, q] = portals(cells);
  if (p && q && !areAdjacent(p, q)) {
    const kind = moveKind(grid, p, q, mask, cells);
    if (kind === 'match' || kind === 'dice') moves.push([p, q]);
  }
  return moves;
}

export interface MoveResult {
  /** Els passos per animar: el primer, la jugada; després, la cadena. */
  steps: ClearStep[];
  grid: Grid;
  /** Les caselles especials en acabar (les brutes netejades, les teranyines trencades, la font…). */
  cells?: Cells;
  points: number;
  /** Moviments que es guanyen o es perden (clepsidra, compte enrere). */
  moves: number;
  /** El moviment compta (els intercanvis invàlids no). */
  used: boolean;
}

/** Els gerros i les claus que han arribat a baix de tot del seu tram (sota seu, un buit o la vora). */
function collectables(grid: Grid, mask?: Mask): Pos[] {
  const found: Pos[] = [];
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++) {
      const p = grid[row]![col];
      if ((p?.kind === 'gerro' || p?.kind === 'clau') && !isActive(mask, { row: row + 1, col })) found.push({ row, col });
    }
  return found;
}

interface Ctx {
  spawn: Spawn;
  cells?: Cells;
  /** S'ha tocat la molsa en aquest moviment. */
  moss: boolean;
  /** Ja s'han fet els efectes de final de moviment. */
  ended: boolean;
}

/**
 * El tortell de Reis, en acabar d'esclatar, hi deixa els tres Reis: tres
 * fitxes normals (sense protecció ni amagades) a l'atzar es tornen comodins.
 */
function crownKings(grid: Grid, rng: Rng, mask?: Mask, special: Special = 'comodi', count: number = POINTS.reis): Pos[] {
  const plain: Pos[] = [];
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++) {
      const p = grid[row]![col];
      if (p?.kind === 'tile' && !p.special && !p.guard && !p.hidden && isActive(mask, { row, col })) plain.push({ row, col });
    }
  const kings: Pos[] = [];
  for (let k = 0; k < count && plain.length; k++) {
    const [pos] = plain.splice(pickInt(rng, plain.length), 1);
    const tile = grid[pos!.row]![pos!.col] as Piece & { kind: 'tile' };
    grid[pos!.row]![pos!.col] = { ...tile, special };
    kings.push(pos!);
  }
  return kings;
}

/** Els comodins de regal d'un nou intent (`impuls.ts`): `n` fitxes normals a l'atzar passen a ser comodins. */
export function giftJokers(grid: Grid, rng: Rng, mask: Mask | undefined, n: number): Pos[] {
  return n > 0 ? crownKings(grid, rng, mask, 'comodi', n) : [];
}

/** Cau, entra i es desa el pas. */
function settle(next: Grid, rng: Rng, ctx: Ctx, chain: number): { fallen: Grid; added: Pos[] } {
  const fallen = applyGravity(next, ctx.spawn.mask, ctx.cells);
  const added = refill(fallen, rng, { ...ctx.spawn, dieChance: dieChanceAfter(chain) });
  return { fallen, added };
}

/**
 * En acabar el moviment: el compte enrere baixa (a zero, esclata i es perden
 * moviments), el camaleó canvia de color, la cinta avança una casella, la
 * font fa un dau cada 4 moviments i, si no s'ha tocat, la molsa s'escampa.
 * Retorna el pas, si ha canviat res.
 */
function endOfMove(grid: Grid, rng: Rng, ctx: Ctx): { step: ClearStep; added: Pos[] } | null {
  const next = cloneGrid(grid);
  const cells = ctx.cells;
  const removed: Pos[] = [];
  const labels: string[] = [];
  const events = new Set<ElementEvent>();
  let moves = 0;
  let changed = false;
  const mosses: Pos[] = [];
  const snowmen: Pos[] = [];
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++) {
      const p = next[row]![col];
      if (p?.kind === 'molsa') mosses.push({ row, col });
      if (p?.kind === 'ninot') snowmen.push({ row, col });
      if (p?.kind !== 'tile') continue;
      if (p.special === 'compte') {
        const count = (p.count ?? COUNTDOWN_START) - 1;
        changed = true;
        if (count <= 0) {
          next[row]![col] = null;
          removed.push({ row, col });
          moves -= COUNTDOWN_PENALTY;
          labels.push(`Compte enrere: −${COUNTDOWN_PENALTY} moviments`);
          events.add('compte-esclata');
        } else {
          p.count = count;
          events.add('compte');
        }
      } else if (p.special === 'camaleo') {
        p.color = COLORS[(COLORS.indexOf(p.color) + 1) % COLORS.length]!;
        changed = true;
        events.add('camaleo');
      }
    }
  if (cells) {
    // La cinta: les peces que es poden moure de la fila avancen una casella cap a la dreta (la de l'extrem torna a començar).
    for (let row = 0; row < SIZE; row++) {
      const spots: Pos[] = [];
      for (let col = 0; col < SIZE; col++) {
        const pos = { row, col };
        if (cells[row]![col]?.kind === 'cinta' && canSwap(next[row]![col], cells[row]![col])) spots.push(pos);
      }
      if (spots.length < 2) continue;
      const pieces = spots.map((q) => next[q.row]![q.col]!);
      spots.forEach((q, i) => (next[q.row]![q.col] = pieces[(i - 1 + pieces.length) % pieces.length]!));
      changed = true;
      events.add('cinta');
    }
    for (let row = 0; row < SIZE; row++)
      for (let col = 0; col < SIZE; col++) {
        const cell = cells[row]![col];
        if (cell?.kind !== 'font') continue;
        cell.n = ((cell.n ?? 0) + 1) % 4;
        changed = true;
        const p = next[row]![col];
        if (cell.n === 0 && p?.kind === 'tile' && !p.special && !p.guard && !p.hidden) {
          next[row]![col] = dieWith(rng, p.value, ctx.spawn.numbers ?? MAX_NUMBER);
          labels.push('La font fa un dau');
          events.add('font');
        }
      }
  }
  // El ninot de neu: cada `SNOWMAN_EVERY` moviments tira una bola de neu a una fitxa a prop (a dues caselles, com a molt), que queda colgada.
  if (snowmen.length) {
    let snow = 0;
    for (const row of next) for (const p of row) if (p?.kind === 'neu') snow++;
    for (const at of snowmen) {
      const man = next[at.row]![at.col] as ObstaclePiece;
      const n = ((man.n ?? 0) + 1) % SNOWMAN_EVERY;
      next[at.row]![at.col] = { ...man, n };
      changed = true;
      if (n !== 0 || snow >= 14) continue;
      const options: Pos[] = [];
      for (let dr = -2; dr <= 2; dr++)
        for (let dc = -2; dc <= 2; dc++) {
          const q = { row: at.row + dr, col: at.col + dc };
          const p = inside(q) ? next[q.row]![q.col] : null;
          if (p?.kind === 'tile' && !p.special && !p.guard && !p.hidden) options.push(q);
        }
      if (!options.length) continue;
      const q = options[pickInt(rng, options.length)]!;
      next[q.row]![q.col] = coverPiece('neu', next[q.row]![q.col] as TilePiece, newId(rng));
      snow++;
      labels.push('El ninot de neu tira una bola de neu');
      events.add('ninot-tira');
    }
  }
  if (mosses.length && !ctx.moss && mosses.length < 12) {
    const from = mosses[pickInt(rng, mosses.length)]!;
    const options: Pos[] = [];
    for (const [dr, dc] of NEXT_TO) {
      const q = { row: from.row + dr, col: from.col + dc };
      const p = inside(q) ? next[q.row]![q.col] : null;
      if (p?.kind === 'tile' && !p.special && !p.guard) options.push(q);
    }
    if (options.length) {
      const q = options[pickInt(rng, options.length)]!;
      next[q.row]![q.col] = { id: newId(rng), kind: 'molsa' };
      labels.push('La molsa s’escampa');
      events.add('molsa-creix');
      changed = true;
    }
  }
  if (!changed) return null;
  const { fallen, added } = settle(next, rng, ctx, 1);
  const step: ClearStep = {
    kind: 'event',
    removed,
    lines: [],
    dieLines: [],
    matched: [],
    diceAt: [],
    dice: 0,
    construction: false,
    chain: 1,
    multiplier: 1,
    points: 0,
    moves,
    ...(labels.length ? { label: labels.join(' · ') } : {}),
    ...(events.size ? { events: [...events] } : {}),
    grid: cloneGrid(fallen),
    ...(cells ? { cells: cloneCells(cells) } : {}),
  };
  return { step, added };
}

/**
 * Resol el tauler (combinacions i cadena) fins que queda quiet. Quan ja no
 * combina res, els gerros i les claus que han arribat a baix surten, i
 * després (un cop per moviment) passa el que toca en acabar el moviment. En
 * acabar, si no queda cap jugada que combini, es tornen a sortejar les peces
 * que acaben d'entrar (encara no s'han vist): mai no es barreja el tauler.
 */
export function resolve(
  grid: Grid,
  rng: Rng,
  spawn: Spawn,
  firstChain = 1,
  steps: ClearStep[] = [],
  justAdded: Pos[] = [],
  ctx: Ctx = { spawn, cells: spawn.cells, moss: false, ended: true },
): Grid {
  let current = grid;
  let chain = firstChain;
  let lastAdded: Pos[] = justAdded;
  /** Totes les peces que han entrat en aquest moviment (per si en acabar no n'entra cap i el tauler queda sense jugades). */
  const allAdded: Pos[] = [...justAdded];
  const numbers = spawn.numbers ?? MAX_NUMBER;
  for (let guard = 0; guard < 200; guard++) {
    const matches = findMatches(current);
    if (matches.length === 0) {
      // Un gerro o una clau a baix de tot: surt (la clau obre tots els cadenats).
      const collect = collectables(current, spawn.mask);
      if (collect.length) {
        const next = cloneGrid(current);
        const removed: Pos[] = [...collect];
        let bonus = 0;
        const labels: string[] = [];
        const events = new Set<ElementEvent>();
        for (const p of collect) {
          const piece = next[p.row]![p.col]!;
          next[p.row]![p.col] = null;
          if (piece.kind === 'gerro') {
            bonus += POINTS.vase;
            labels.push('Gerro a baix!');
            events.add('gerro');
          } else {
            labels.push('La clau obre els cadenats!');
            events.add('clau');
            for (let row = 0; row < SIZE; row++)
              for (let col = 0; col < SIZE; col++)
                if (next[row]![col]?.kind === 'cadenat') {
                  next[row]![col] = null;
                  removed.push({ row, col });
                  bonus += POINTS.lock;
                }
          }
        }
        const { fallen, added } = settle(next, rng, ctx, chain);
        lastAdded = added;
        allAdded.push(...added);
        steps.push({
          kind: 'collect',
          removed,
          lines: [],
          dieLines: [],
          matched: [],
          diceAt: [],
          dice: 0,
          construction: false,
          chain,
          multiplier: 1,
          points: bonus,
          label: labels.join(' · '),
          events: [...events],
          grid: cloneGrid(fallen),
          ...(ctx.cells ? { cells: cloneCells(ctx.cells) } : {}),
        });
        current = fallen;
        continue;
      }
      if (!ctx.ended) {
        ctx.ended = true;
        const end = endOfMove(current, rng, ctx);
        if (end) {
          steps.push(end.step);
          current = cloneGrid(end.step.grid);
          lastAdded = end.added;
          allAdded.push(...end.added);
          continue;
        }
      }
      // Si en acabar el moviment no ha entrat res (la molsa que creix…) i no queda cap jugada, es tornen a sortejar les fitxes que han entrat abans.
      if (!lastAdded.length && !scoringMoves(current, spawn.mask, ctx.cells).length) {
        const seen = new Set<string>();
        lastAdded = allAdded.filter((p) => {
          const piece = current[p.row]![p.col];
          const k = `${p.row},${p.col}`;
          if (seen.has(k) || piece?.kind !== 'tile' || piece.special || piece.guard || piece.hidden) return false;
          seen.add(k);
          return true;
        });
      }
      if (scoringMoves(current, spawn.mask, ctx.cells).length > 0 || lastAdded.length === 0) {
        if (lastAdded.length && spawn.rich !== false) current = improveFresh(current, lastAdded, rng, spawn, ctx.cells);
        // El darrer pas mostra el tauler tal com queda (amb les peces noves que s'hi han quedat).
        const last = steps[steps.length - 1];
        if (last) last.grid = cloneGrid(current);
        return current;
      }
      // Cap jugada: es tornen a sortejar les peces que acaben d'entrar.
      for (const p of lastAdded) current[p.row]![p.col] = null;
      for (const p of lastAdded) if (isActive(spawn.mask, p)) current[p.row]![p.col] = spawnPiece(current, p, rng, spawn);
      if (guard > 150 && countDice(current) < MAX_DICE) {
        // Últim recurs (gairebé mai): un dau nou sempre dona joc.
        const p = lastAdded.find((q) => isActive(spawn.mask, q));
        if (p) current[p.row]![p.col] = randomDie(rng, spawn.numbers ?? MAX_NUMBER);
      }
      continue;
    }
    const set = clearSet(current, matches, ctx.cells);
    const melds = countMelds(matches);
    const hits = applyHits(current, ctx.cells, set.removed, set.weak, rng, numbers, set.star !== null);
    if (hits.moss) ctx.moss = true;
    afterEffects(hits.grid, ctx.cells, set.specials, rng);
    // Les caselles daurades del motiu i les fitxes ×2 doblen els punts del pas.
    let factor = 1;
    const events = new Set<ElementEvent>([...set.events, ...hits.events]);
    if (set.matched.some((p) => cellOf(ctx.cells, p)?.kind === 'daurada')) {
      factor *= 2;
      events.add('daurada');
    }
    if (set.specials.some((s) => s.piece.special === 'doble')) factor *= 2;
    const base =
      hits.removed.length * POINTS.piece +
      set.lines.length * POINTS.line +
      set.dice * POINTS.die +
      (set.construction ? POINTS.construction : 0) +
      hits.bonus;
    // Després d'una reacció en cadena, entren més daus que de costum.
    const { fallen, added } = settle(hits.grid, rng, ctx, chain);
    lastAdded = added;
    allAdded.push(...added);
    const multiplier = stepMultiplier(chain, set.lines.length) * factor * (chain > 1 ? 1 + (spawn.chainBoost ?? 0) : 1);
    // L'estrella de Nadal (o el tortell de Reis): a més, el valor de cada fitxa que esborra, per `starValue`, tot sumat.
    const starBonus = set.star ? POINTS.starValue * removedValue(current, hits.removed) : 0;
    // Les llufes: cada fitxa penjada, `llufa` punts més; la pala, per cada obstacle; la festa, una vegada.
    const llufaBonus = set.hooks * POINTS.llufa + set.shoveled * POINTS.pala + set.festes.length * POINTS.festa;
    const festa = set.festes[0];
    // El tortell de Reis: en acabar d'esclatar, hi deixa tres comodins (els tres Reis).
    const reis = set.starKind === 'tortell' ? crownKings(fallen, rng, spawn.mask) : [];
    // El cor de Sant Valentí: en acabar d'esclatar, hi deixa dues fitxes ×2 (dos cors enamorats).
    const cors = set.starKind === 'cor' ? crownKings(fallen, rng, spawn.mask, 'doble', POINTS.cors) : [];
    const confeti = set.bulbs.some((b) => b.kind === 'confeti');
    steps.push({
      kind: 'match',
      removed: hits.removed,
      lines: set.lines,
      dieLines: set.dieLines,
      matched: set.matched,
      diceAt: set.diceAt,
      dice: set.dice,
      construction: set.construction,
      chain,
      melds,
      multiplier,
      points: Math.round(base * multiplier) + starBonus + llufaBonus,
      ...(hits.impacts.length ? { impacts: hits.impacts } : {}),
      ...(hits.moves ? { moves: hits.moves } : {}),
      ...(set.bulbs.length ? { bulbs: set.bulbs } : {}),
      ...(set.star
        ? {
            label:
              set.starKind === 'tortell'
                ? `Tortell de Reis: tot el tauler, valor ×${POINTS.starValue} (+${starBonus})${reis.length ? `, i els tres Reis hi deixen ${reis.length} comodins` : ''}`
                : set.starKind === 'cor'
                  ? `Cor de Sant Valentí: tot el tauler, valor ×${POINTS.starValue} (+${starBonus})${cors.length ? `, i hi deixa ${cors.length} fitxes ×2` : ''}`
                  : `Estrella de Nadal: tot el tauler, valor ×${POINTS.starValue} (+${starBonus})`,
            star: set.star,
            ...(set.starKind && set.starKind !== 'estrella' ? { starKind: set.starKind } : {}),
            ...(cors.length ? { cors } : {}),
            ...(reis.length ? { reis } : {}),
          }
        : festa
          ? { label: `${FESTA[festa].name}: ${FESTA[festa].piece.toLowerCase()} (+${POINTS.festa})`, festa }
          : set.hooks
            ? {
                label: confeti
                  ? `${set.hooks === 1 ? 'Una fitxa enconfetiada' : `${set.hooks} fitxes enconfetiades`} (+${set.hooks * POINTS.llufa})`
                  : `${set.hooks === 1 ? 'Una fitxa penjada' : `${set.hooks} fitxes penjades`} per les llufes (+${set.hooks * POINTS.llufa})`,
              }
            : set.shoveled
              ? { label: `La pala de neu treu ${set.shoveled === 1 ? 'un obstacle' : `${set.shoveled} obstacles`} (+${set.shoveled * POINTS.pala})` }
              : {}),
      ...(events.size ? { events: [...events] } : {}),
      grid: cloneGrid(fallen),
      ...(ctx.cells ? { cells: cloneCells(ctx.cells) } : {}),
    });
    current = fallen;
    chain++;
  }
  return current;
}

/** Fa una jugada: intercanvi i tot el que en surt (i, en acabar, el que passa en cada moviment). */
export function playMove(grid: Grid, a: Pos, b: Pos, rng: Rng, spawn: Spawn): MoveResult {
  const kind = moveKind(grid, a, b, spawn.mask, spawn.cells);
  if (kind === 'invalid') return { steps: [], grid, cells: spawn.cells, points: 0, moves: 0, used: false };
  const cells = spawn.cells ? cloneCells(spawn.cells) : undefined;
  const ctx: Ctx = { spawn: { ...spawn, cells }, cells, moss: false, ended: false };
  const steps: ClearStep[] = [];
  let current: Grid;
  if (kind === 'dice') {
    // Dos daus junts: desapareixen i s'emporten tantes fitxes a l'atzar com sumen les cares.
    const da = grid[a.row]![a.col] as DiePiece;
    const db = grid[b.row]![b.col] as DiePiece;
    const total = da.face + db.face;
    const start = cloneGrid(grid);
    start[a.row]![a.col] = null;
    start[b.row]![b.col] = null;
    const tiles: Pos[] = [];
    for (let row = 0; row < SIZE; row++)
      for (let col = 0; col < SIZE; col++) if (start[row]![col]?.kind === 'tile') tiles.push({ row, col });
    const picked: Pos[] = [];
    for (let k = 0; k < total && tiles.length; k++) {
      const [p] = tiles.splice(pickInt(rng, tiles.length), 1);
      picked.push(p!);
    }
    const hits = applyHits(start, cells, picked, [], rng, spawn.numbers ?? MAX_NUMBER);
    if (hits.moss) ctx.moss = true;
    const removed: Pos[] = [a, b, ...hits.removed];
    const { fallen, added } = settle(hits.grid, rng, ctx, 1);
    const points = removed.length * POINTS.piece + total * POINTS.diceSum + hits.bonus;
    steps.push({
      kind: 'dice',
      removed,
      lines: [],
      dieLines: [],
      matched: [a, b],
      diceAt: [a, b],
      dice: 2,
      construction: false,
      chain: 1,
      multiplier: 1,
      points,
      ...(hits.impacts.length ? { impacts: hits.impacts } : {}),
      ...(hits.moves ? { moves: hits.moves } : {}),
      ...(hits.events.size ? { events: [...hits.events] } : {}),
      grid: cloneGrid(fallen),
      ...(cells ? { cells: cloneCells(cells) } : {}),
    });
    // Si no quedés cap jugada, es tornarien a sortejar les peces que acaben d'entrar.
    current = resolve(fallen, rng, ctx.spawn, 2, steps, added, ctx);
  } else {
    current = resolve(swapped(grid, a, b), rng, ctx.spawn, 1, steps, [], ctx);
  }
  return {
    steps,
    grid: current,
    cells,
    points: steps.reduce((sum, s) => sum + s.points, 0),
    moves: capHourglass(steps),
    used: true,
  };
}

/**
 * Els moviments que guanya (o perd) una jugada. Les clepsidres en donen com a
 * molt HOURGLASS_MOVES per jugada: amb l'1–3, una cascada n'esborrava
 * diverses (en va entrant una de nova cada vegada que no en queda cap) i les
 * partides no s'acabaven. Retalla també el que diu cada pas.
 */
export function capHourglass(steps: ClearStep[]): number {
  let gained = 0;
  let total = 0;
  for (const s of steps) {
    if (!s.moves) continue;
    if (s.moves > 0) {
      const gain = Math.min(s.moves, HOURGLASS_MOVES - gained);
      gained += gain;
      if (gain > 0) s.moves = gain;
      else delete s.moves;
      total += gain;
    } else total += s.moves;
  }
  return total;
}

/* ---------- Ajudes (`ajudes.ts`): no gasten moviment ---------- */

/** El martell pot picar aquesta peça: fitxes, daus i obstacles que es trenquen (no el gerro, la clau, el cadenat, l'estrella ni el tortell). */
export function canHammer(p: Piece | null | undefined): boolean {
  if (!p) return false;
  return p.kind !== 'gerro' && p.kind !== 'clau' && p.kind !== 'cadenat' && !isStar(p);
}

/** Resol el tauler després d'una ajuda, sense els efectes de final de moviment (no se'n gasta cap). */
function afterHelp(start: Grid, first: ClearStep | null, rng: Rng, spawn: Spawn, cells: Cells | undefined, added: Pos[]): MoveResult {
  const ctx: Ctx = { spawn: { ...spawn, cells }, cells, moss: true, ended: true };
  const steps: ClearStep[] = first ? [first] : [];
  const current = resolve(start, rng, ctx.spawn, 1, steps, added, ctx);
  return {
    steps,
    grid: current,
    cells,
    points: steps.reduce((sum, s) => sum + s.points, 0),
    moves: capHourglass(steps),
    used: true,
  };
}

/**
 * El martell: treu la peça d'una casella (la fitxa amb gel o cadena, sencera;
 * la caixa, l'ou i el cofre perden un cop). Les de sobre cauen i el que en
 * surti esclata en cadena.
 */
export function hammer(grid: Grid, at: Pos, rng: Rng, spawn: Spawn): MoveResult {
  const piece = grid[at.row]?.[at.col];
  if (!isActive(spawn.mask, at) || !canHammer(piece)) return { steps: [], grid, cells: spawn.cells, points: 0, moves: 0, used: false };
  const cells = spawn.cells ? cloneCells(spawn.cells) : undefined;
  const hits = applyHits(grid, cells, [at], [], rng, spawn.numbers ?? MAX_NUMBER, true);
  const ctx: Ctx = { spawn: { ...spawn, cells }, cells, moss: true, ended: true };
  const { fallen, added } = settle(hits.grid, rng, ctx, 1);
  const step: ClearStep = {
    kind: 'event',
    removed: hits.removed.length ? hits.removed : [at],
    lines: [],
    dieLines: [],
    matched: [],
    diceAt: [],
    dice: 0,
    construction: false,
    chain: 1,
    multiplier: 1,
    points: hits.removed.length * POINTS.piece + hits.bonus,
    ...(hits.moves ? { moves: hits.moves } : {}),
    label: 'Fitxa fora!',
    events: ['martell', ...hits.events],
    grid: cloneGrid(fallen),
    ...(cells ? { cells: cloneCells(cells) } : {}),
  };
  return afterHelp(fallen, step, rng, spawn, cells, added);
}

/**
 * L'intercanvi lliure: dues peces veïnes que es poden moure canvien de lloc
 * encara que no facin cap combinació (si en fan, esclata com sempre).
 */
export function freeSwap(grid: Grid, a: Pos, b: Pos, rng: Rng, spawn: Spawn): MoveResult {
  const cells = spawn.cells;
  if (!isActive(spawn.mask, a) || !isActive(spawn.mask, b) || !linked(a, b, cells)) return { steps: [], grid, cells, points: 0, moves: 0, used: false };
  if (!canSwap(grid[a.row]![a.col], cellOf(cells, a)) || !canSwap(grid[b.row]![b.col], cellOf(cells, b)))
    return { steps: [], grid, cells, points: 0, moves: 0, used: false };
  const next = cloneGrid(grid);
  [next[a.row]![a.col], next[b.row]![b.col]] = [next[b.row]![b.col]!, next[a.row]![a.col]!];
  return afterHelp(next, null, rng, spawn, cells ? cloneCells(cells) : undefined, []);
}

/** Les caselles amb què la peça de `a` es pot intercanviar amb l'intercanvi lliure (les veïnes, o un altre portal). */
export function freeSwapTargets(grid: Grid, a: Pos, mask?: Mask, cells?: Cells): Pos[] {
  if (!isActive(mask, a) || !canSwap(grid[a.row]?.[a.col], cellOf(cells, a))) return [];
  const out: Pos[] = [];
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++) {
      const b = { row, col };
      if ((row === a.row && col === a.col) || !isActive(mask, b) || !linked(a, b, cells)) continue;
      if (canSwap(grid[row]?.[col], cellOf(cells, b))) out.push(b);
    }
  return out;
}

/**
 * Amb una fitxa triada, les veïnes (i el portal de l'altra banda) amb què fa
 * una combinació, i quantes línies fa cada jugada d'entrada: si en fa dues o
 * més, la jugada és doble i multiplica (×2, ×3,5…). No compta la cadena ni
 * els daus, que no es veuen fins després.
 */
export function comboTargets(grid: Grid, a: Pos, mask?: Mask, cells?: Cells): { pos: Pos; lines: number; multiplier: number }[] {
  if (!isActive(mask, a) || !canSwap(grid[a.row]?.[a.col], cellOf(cells, a))) return [];
  const near = [
    { row: a.row - 1, col: a.col },
    { row: a.row + 1, col: a.col },
    { row: a.row, col: a.col - 1 },
    { row: a.row, col: a.col + 1 },
  ].filter(inside);
  if (cellOf(cells, a)?.kind === 'portal') for (const p of portals(cells)) if ((p.row !== a.row || p.col !== a.col) && !areAdjacent(a, p)) near.push(p);
  const out: { pos: Pos; lines: number; multiplier: number }[] = [];
  for (const b of near) {
    const p = previewSwap(grid, a, b, mask, cells);
    if (p) out.push({ pos: b, lines: p.lines, multiplier: p.multiplier });
  }
  return out;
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
  /** Per Nadal (o al gener): en lloc dels daus de l'inici, bombetes de l'arbre (o llufes; `true`, bombetes). */
  bulbs?: boolean | BulbKind;
  /** Sense daus (el tauler del cofre del camí). */
  dice?: boolean;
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
  const { mask, numbers = MAX_NUMBER, minMoves = 3, attempts = 500, bulbs = false, dice: withDice = true } = opts;
  const cells: Pos[] = [];
  for (let row = 0; row < SIZE; row++) for (let col = 0; col < SIZE; col++) if (isActive(mask, { row, col })) cells.push({ row, col });
  const diceCount = withDice ? Math.min(startDice(mask), cells.length) : 0;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const grid = emptyGrid();
    const dice = new Set<number>();
    while (dice.size < diceCount) dice.add(pickInt(rng, cells.length));
    cells.forEach(({ row, col }, i) => {
      for (let tries = 0; tries < 30; tries++) {
        grid[row]![col] = dice.has(i) && tries < 10 ? (bulbs ? elementPiece(bulbKindOf(bulbs)!, rng, numbers) : randomDie(rng, numbers)) : randomTile(rng, numbers);
        if (!makesMatchAt(grid, row, col)) break;
      }
    });
    if (findMatches(grid).length === 0 && scoringMoves(grid, mask).length >= minMoves) return grid;
  }
  throw new Error('No s’ha pogut generar el tauler');
}

/**
 * Com de ric ha de ser un tauler: a l'inici d'un nivell, com a mínim 8
 * jugades i 2 de dobles (dues combinacions d'un cop); després de cada
 * jugada, com a mínim 7 i 2 de dobles (abans, 4 i una). Així sempre hi ha
 * unes quantes combinacions per triar i val la pena buscar la que en fa més.
 */
export const RICH_MOVES = 8;
export const RICH_DOUBLES = 2;
export const LIVE_MOVES = 7;
export const LIVE_DOUBLES = 2;
/** Quantes vegades, com a molt, es tornen a sortejar les peces noves d'una jugada. */
const FRESH_TRIES = 40;

/**
 * Jugades senzilles que es volen al tauler (`isPlainTile`): dues, a zones
 * diferents. Van per davant de les dobles i del total: una persona les veu
 * més de pressa.
 */
export const SIMPLE_GOAL = 2;
/** 0: cap jugada senzilla; 1: una (o unes quantes de juntes); 2: dues o més, en zones diferents. */
export const simpleLevel = (st: BoardStats) => (st.simple === 0 ? 0 : st.simple >= SIMPLE_GOAL && st.spread ? 2 : 1);

const richScore = (st: BoardStats, minMoves: number, minDoubles: number) =>
  simpleLevel(st) * 10_000 + Math.min(st.doubles, minDoubles) * 100 + Math.min(st.moves, minMoves);

/**
 * Quantes vegades el generador no ha arribat a les jugades senzilles que volia
 * (en formes estretes o plenes d'obstacles pot passar): l'historial de partides
 * (`historial.ts`) ho desa. `boards`, els taulers d'inici; `refills`, les peces
 * noves després d'una jugada.
 */
export const generatorStats = { boards: 0, boardsShort: 0, refills: 0, refillsShort: 0 };

/**
 * Enriqueix un tauler d'inici (sense combinacions fetes) fins que té
 * `minMoves` jugades i `minDoubles` dobles: canvia fitxes normals d'una en
 * una per unes altres a l'atzar i es queda el canvi si no fa cap combinació
 * i no empitjora. No toca els daus, els elements ni les caselles especials.
 */
export function enrichBoard(
  grid: Grid,
  rng: Rng,
  opts: { mask?: Mask; cells?: Cells; numbers?: number; minMoves?: number; minDoubles?: number; tries?: number } = {},
): Grid {
  const { mask, cells, numbers = MAX_NUMBER, minMoves = RICH_MOVES, minDoubles = RICH_DOUBLES, tries = 500 } = opts;
  const goal = 2 * 10_000 + minDoubles * 100 + minMoves;
  let best = cloneGrid(grid);
  let score = richScore(moveStats(best, mask, cells), minMoves, minDoubles);
  const spots: Pos[] = [];
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++) {
      const piece = best[row]![col];
      if (isActive(mask, { row, col }) && piece?.kind === 'tile' && !piece.special && !piece.guard && !piece.hidden && !cellOf(cells, { row, col }))
        spots.push({ row, col });
    }
  generatorStats.boards++;
  if (!spots.length) {
    if (score < 20_000) generatorStats.boardsShort++;
    return best;
  }
  for (let t = 0; t < tries && score < goal; t++) {
    const p = spots[pickInt(rng, spots.length)]!;
    const candidate = cloneGrid(best);
    candidate[p.row]![p.col] = randomTile(rng, numbers);
    if (findMatches(candidate).length) continue;
    const next = richScore(moveStats(candidate, mask, cells), minMoves, minDoubles);
    if (next >= score) {
      best = candidate;
      score = next;
    }
  }
  if (score < 20_000) generatorStats.boardsShort++;
  return best;
}

/**
 * Després d'una jugada, si al tauler hi queden poques jugades o cap de doble,
 * es tornen a sortejar unes quantes vegades les peces que acaben d'entrar
 * (encara no s'han vist) i es queda la tirada que en deixa més. Mai no es
 * barreja el que ja hi era.
 */
/** Una fitxa sense res d'especial o un dau. */
function isPlainPiece(p: Piece | null | undefined): boolean {
  return p?.kind === 'die' || (p?.kind === 'tile' && !p.special && !p.guard && !p.hidden);
}

function improveFresh(grid: Grid, added: readonly Pos[], rng: Rng, spawn: Spawn, cells?: Cells): Grid {
  // Només es tornen a sortejar les fitxes i els daus normals, sense elements: si no, cada sorteig era una altra
  // oportunitat de fer sortir una peça especial (amb 40 sortejos, la clepsidra entrava gairebé sempre).
  const fresh = added.filter((p) => isActive(spawn.mask, p) && isPlainPiece(grid[p.row]?.[p.col]));
  if (!fresh.length) return grid;
  const plain: Spawn = { ...spawn, extras: undefined };
  const goal = 2 * 10_000 + LIVE_DOUBLES * 100 + LIVE_MOVES;
  let best = grid;
  let score = richScore(moveStats(grid, spawn.mask, cells), LIVE_MOVES, LIVE_DOUBLES);
  for (let t = 0; t < FRESH_TRIES && score < goal; t++) {
    const candidate = cloneGrid(grid);
    for (const p of fresh) candidate[p.row]![p.col] = null;
    // De baix a dalt, com en omplir.
    for (const p of [...fresh].sort((x, y) => y.row - x.row)) candidate[p.row]![p.col] = spawnPiece(candidate, p, rng, plain);
    if (findMatches(candidate).length) continue;
    const next = richScore(moveStats(candidate, spawn.mask, cells), LIVE_MOVES, LIVE_DOUBLES);
    if (next > score) {
      best = candidate;
      score = next;
    }
  }
  generatorStats.refills++;
  if (score < 20_000) generatorStats.refillsShort++;
  return best;
}

/** La suma dels números de les peces esborrades: fitxes (també les de sota la neu o el glaç) i daus. */
export function removedValue(grid: Grid, removed: readonly Pos[]): number {
  let sum = 0;
  for (const p of removed) {
    const piece = grid[p.row]?.[p.col];
    const tile = piece && isCover(piece.kind) ? (piece as ObstaclePiece).under : piece;
    if (tile?.kind === 'tile' && !isBulb(tile)) sum += tile.value;
    else if (tile?.kind === 'tile') sum += BULB_VALUE;
    else if (tile?.kind === 'die') sum += tile.face;
  }
  return sum;
}

/** Les fitxes que canvia l'ajuda «Fitxes noves»: les normals que es poden moure (no les especials, ni el gel, la cadena, la tapada, la neu o el glaç). */
export function isRenewable(p: Piece | null | undefined, cell?: Cell | null): boolean {
  return p?.kind === 'tile' && !p.special && !p.guard && !p.hidden && canSwap(p, cell);
}

/**
 * L'ajuda «Fitxes noves»: les fitxes normals que es poden moure es tornen a
 * sortejar (sense combinacions fetes i amb jugades). Les que no es poden moure,
 * el gel i la neu, les especials, els daus i els obstacles es queden on són.
 * No gasta moviment. Retorna el tauler nou, o `null` si no hi ha res a canviar.
 */
export function renewTiles(grid: Grid, rng: Rng, spawn: Spawn): Grid | null {
  const numbers = spawn.numbers ?? MAX_NUMBER;
  const spots: Pos[] = [];
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++) if (isActive(spawn.mask, { row, col }) && isRenewable(grid[row]![col], cellOf(spawn.cells, { row, col }))) spots.push({ row, col });
  if (!spots.length) return null;
  let best: Grid | null = null;
  for (let attempt = 0; attempt < 120; attempt++) {
    const next = cloneGrid(grid);
    for (const { row, col } of spots) {
      for (let tries = 0; tries < 20; tries++) {
        next[row]![col] = randomTile(rng, numbers);
        if (!makesMatchAt(next, row, col)) break;
      }
    }
    if (findMatches(next).length) continue;
    best = next;
    if (scoringMoves(next, spawn.mask, spawn.cells).length >= 3) return next;
  }
  return best;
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

/**
 * Els llindars de les estrelles, en vegades l'objectiu: ★ a l'objectiu, ★★ al
 * 125 % i ★★★ al 160 % (fins al desembre del 2026, al 150 % i al 200 %: amb
 * l'1–3 costava massa). Tot el joc els agafa d'aquí: el motor, la barra, els
 * textos, el final anticipat a ★★★ i els simuladors.
 */
export const STAR_FACTORS = [1, 1.25, 1.6] as const;

/** Els punts de cada estrella per a un objectiu. */
export function starThresholds(target: number): [number, number, number] {
  return [Math.round(target * STAR_FACTORS[0]), Math.round(target * STAR_FACTORS[1]), Math.round(target * STAR_FACTORS[2])];
}

/** Estrelles d'un resultat (`STAR_FACTORS`). */
export function starsFor(score: number, target: number): number {
  const [one, two, three] = starThresholds(target);
  if (score < one) return 0;
  if (score >= three) return 3;
  if (score >= two) return 2;
  return 1;
}
