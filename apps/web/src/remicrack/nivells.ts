/**
 * Els nivells de RemiCrack: cada nivell té una forma geomètrica (la màscara de
 * caselles actives) que cap dins de 8×8. Les peces sempre tenen la mateixa
 * mida: el tauler del nivell 1 és el quadrat sencer de 8×8 i les altres formes
 * en són retalls. Tot surt, de manera reproduïble, del número de nivell i de la
 * versió del generador (`GENERATOR_VERSION`).
 *
 * - Nivells 1–18: les 18 formes en ordre, de la més oberta (quadrat) a la més
 *   estreta (escala).
 * - A partir del 19: les formes tornen en un ordre a l'atzar, com una baralla
 *   que es remena a cada volta, sense repetir mai la del nivell anterior i
 *   amb variants (girades com en un mirall).
 * - En reintentar un nivell, la silueta és la mateixa i les peces es tornen a
 *   repartir.
 *
 * El motor treballa en una graella de 9×9 (la de les partides d'abans): les
 * formes noves deixen la darrera fila i la darrera columna buides, i la
 * pantalla només dibuixa les 8×8 de dalt a l'esquerra.
 *
 * Regles i calibratge: `docs/REMICRACK.md`.
 */
import { themeName } from './fons';
import {
  MAX_NUMBER,
  SIZE,
  countActive,
  createBoard,
  enrichBoard,
  createRng,
  emptyCells,
  fullMask,
  nextRandom,
  scoringMoves,
  type Cells,
  type Grid,
  type Mask,
  type Rng,
} from './remicrack';
import { dicedAsBulbs, introducedAt, levelElements, placeElements, type ElementId } from './elements';
import type { FestaId } from './festes';

/**
 * La versió del generador. Si canvien les formes o la selecció, puja (les
 * partides desades conserven la seva forma). La 3 afegeix els elements
 * (`elements.ts`); les formes són les mateixes que a la 2. A partir de la 4,
 * cada versió afegeix les formes noves d'un mes (`SHAPE_RELEASES`): entren a
 * la baralla de l'aleatori el dia que diu el calendari.
 */
export const GENERATOR_VERSION = 4;
/** La llavor de la tria de formes: la de la 2 (les formes noves només s'afegeixen a la baralla). */
const shapeVersion = (version: number) => Math.min(version, 2);
/** La versió dels elements: la 3 (les formes noves no els canvien). */
const elementsVersion = (version: number) => Math.min(version, 3);

/**
 * Quan entren les formes de cada versió (el primer dia del seu mes, a les 0 h).
 * Les partides que es comencen abans fan servir la versió anterior.
 */
export const SHAPE_RELEASES: readonly { version: number; from: string; month: string }[] = [
  { version: 4, from: '2027-01-01', month: 'gener del 2027' },
];

/** La versió del generador d'una data: la darrera que ja ha entrat. */
export function generatorVersionAt(date: Date): number {
  const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return SHAPE_RELEASES.reduce((v, r) => (r.from <= day ? Math.max(v, r.version) : v), 3);
}

/** La mida de les formes: 8×8. */
export const BOARD = 8;

/** Nivells per capítol: 15, tres dies (`capitols.ts`). */
export { CHAPTER_LENGTH } from './capitols';
import { CHAPTER_LENGTH } from './capitols';

/** Les formes: les 18 dels nivells 1–18, en ordre, i les noves de cada mes (`since`: la versió). `#`, casella activa. */
const SHAPES = {
  quadrat: { name: 'El quadrat', numbers: 3, rows: ['########', '########', '########', '########', '########', '########', '########', '########'] },
  octagon: { name: "L'octàgon", numbers: 3, rows: ['.######.', '########', '########', '########', '########', '########', '########', '.######.'] },
  cercle: { name: 'El cercle', numbers: 3, rows: ['..####..', '.######.', '########', '########', '########', '########', '.######.', '..####..'] },
  piramide: { name: 'La piràmide', numbers: 3, rows: ['...##...', '..####..', '..####..', '.######.', '.######.', '########', '########', '########'] },
  rectangle: { name: 'El rectangle', numbers: 3, rows: ['........', '########', '########', '########', '########', '########', '########', '........'] },
  rombe: { name: 'El rombe', numbers: 3, rows: ['...##...', '..####..', '.######.', '########', '########', '.######.', '..####..', '...##...'] },
  creu: { name: 'La creu', numbers: 3, rows: ['..####..', '..####..', '########', '########', '########', '########', '..####..', '..####..'] },
  copa: { name: 'La copa', numbers: 3, rows: ['###..###', '###..###', '###..###', '###..###', '########', '########', '########', '########'] },
  marc: { name: 'El marc', numbers: 3, rows: ['########', '########', '##....##', '##....##', '##....##', '##....##', '########', '########'] },
  pont: { name: 'El pont', numbers: 3, rows: ['###..###', '###..###', '###..###', '########', '########', '###..###', '###..###', '###..###'] },
  embut: { name: "L'embut", numbers: 3, rows: ['########', '########', '########', '.######.', '.######.', '..####..', '..####..', '...##...'] },
  arc: { name: "L'arc", numbers: 3, rows: ['########', '########', '########', '########', '###..###', '###..###', '###..###', '###..###'] },
  finestres: { name: 'Les finestres', numbers: 3, rows: ['########', '#..##..#', '#..##..#', '########', '########', '#..##..#', '#..##..#', '########'] },
  te: { name: 'La te', numbers: 3, rows: ['########', '########', '########', '..####..', '..####..', '..####..', '..####..', '..####..'] },
  rellotge: { name: 'El rellotge', numbers: 3, rows: ['########', '########', '.######.', '..####..', '..####..', '.######.', '########', '########'] },
  ziga: { name: 'La ziga-zaga', numbers: 3, rows: ['....####', '....####', '....####', '########', '########', '####....', '####....', '####....'] },
  escaire: { name: "L'escaire", numbers: 3, rows: ['###.....', '###.....', '###.....', '###.....', '###.....', '########', '########', '########'] },
  escala: { name: "L'escala", numbers: 3, rows: ['###.....', '####....', '#####...', '.#####..', '..#####.', '...#####', '....####', '.....###'] },
  // Gener del 2027 (versió 4): la corona dels Reis i la campana de Cap d'Any.
  corona: { name: 'La corona', numbers: 3, since: 4, rows: ['#..##..#', '#..##..#', '########', '########', '########', '########', '.######.', '.######.'] },
  campana: { name: 'La campana', numbers: 3, since: 4, rows: ['...##...', '..####..', '..####..', '..####..', '.######.', '.######.', '########', '..####..'] },
} as const satisfies Record<string, { name: string; numbers: number; since?: number; rows: readonly string[] }>;

export type Family = keyof typeof SHAPES;

/** Totes les formes: les 18 dels nivells 1–18, en ordre, i les dels mesos (`since`). */
export const SHAPE_ORDER = Object.keys(SHAPES) as Family[];
/** Els nivells del principi, sempre amb les 18 formes en ordre. */
const INTRO = 18;

/** Les formes de la baralla d'una versió: les 18 i les que ja han entrat. */
export function shapesFor(version: number): Family[] {
  return SHAPE_ORDER.filter((f) => ((SHAPES[f] as { since?: number }).since ?? 0) <= version);
}

/**
 * Quants números diferents tenen les fitxes de cada color en cada forma (de
 * l'1 a N): 3 a totes (abans, 5 i 4: hi havia poques opcions), perquè
 * sempre hi hagi jugades per triar i compti l'estratègia. Els daus tenen
 * tantes cares com números. Calibratge: `calibrat.ts` (automàtic).
 */
export const FAMILY_NUMBERS = Object.fromEntries(SHAPE_ORDER.map((f) => [f, SHAPES[f].numbers])) as Record<Family, number>;

export interface Layout {
  version: number;
  level: number;
  /** El capítol (1, 2, 3…), de deu nivells. */
  chapter: number;
  /** La posició dins del capítol (0–9). */
  slot: number;
  family: Family;
  /** El nom que es mostra: «El pont», «La piràmide»… */
  name: string;
  /** La variant: `mirall` (esquerra ↔ dreta) i `capgirat` (dalt ↔ baix). */
  params: Record<string, number | string>;
  mask: Mask;
  /** Les fitxes van de l'1 a aquest número. */
  numbers: number;
  /** És la forma de reserva (la triada no era vàlida). */
  reserve?: boolean;
  /** Els elements del nivell (obstacles, peces que ajuden, caselles, objectius). */
  elements: ElementId[];
  /** L'element que s'estrena en aquest nivell, si n'hi ha. */
  intro: ElementId | null;
  /** La festa del dia que porta el nivell (una fitxa de festa i el nom), si en porta (`festes.ts`). */
  festa?: FestaId;
}

/* ---------- Atzar del nivell ---------- */

/** Una llavor reproduïble a partir de la versió i d'un número (la volta de la baralla o el nivell). */
function seededRng(version: number, n: number, salt = 0): Rng {
  let h = Math.imul(n ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul(version + 17, 0x85ebca6b) ^ Math.imul(salt + 1, 0xc2b2ae35);
  h ^= h >>> 15;
  return createRng(h >>> 0);
}

/* ---------- Màscares ---------- */

/** La forma dins de la graella de 9×9 del motor: la darrera fila i la darrera columna, buides. */
function buildMask(family: Family, mirror = false, flip = false): Mask {
  const rows = SHAPES[family].rows;
  const mask: Mask = Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => false));
  for (let r = 0; r < BOARD; r++) {
    for (let c = 0; c < BOARD; c++) {
      const src = rows[flip ? BOARD - 1 - r : r]!;
      mask[r]![c] = src[mirror ? BOARD - 1 - c : c] === '#';
    }
  }
  return mask;
}

/** La mida de la vista d'una màscara: 8 si cap a 8×8 (les formes noves), 9 si és de les partides d'abans. */
export function maskSize(mask: Mask): number {
  for (let k = 0; k < SIZE; k++) if (mask[SIZE - 1]![k] || mask[k]![SIZE - 1]) return SIZE;
  return BOARD;
}

/**
 * Una forma és vàlida si és connectada, prou gran, cada casella activa és dins
 * d'un tram de 3 o més (en fila o en columna) i hi ha trams de 3 en les dues
 * direccions: hi ha espai per fer trios i escales.
 */
export function validMask(mask: Mask): boolean {
  const active = countActive(mask);
  if (active < 27) return false;
  const run = (row: number, col: number, dr: number, dc: number) => {
    let n = 1;
    for (const s of [1, -1]) {
      let r = row + dr * s;
      let c = col + dc * s;
      while (r >= 0 && r < SIZE && c >= 0 && c < SIZE && mask[r]![c]) {
        n++;
        r += dr * s;
        c += dc * s;
      }
    }
    return n;
  };
  let rows = false;
  let cols = false;
  let first: [number, number] | null = null;
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (!mask[r]![c]) continue;
      first ??= [r, c];
      const h = run(r, c, 0, 1);
      const v = run(r, c, 1, 0);
      if (h >= 3) rows = true;
      if (v >= 3) cols = true;
      if (h < 3 && v < 3) return false;
    }
  }
  if (!rows || !cols || !first) return false;
  const seen = new Set<string>([first.join(',')]);
  const queue = [first];
  while (queue.length) {
    const [r, c] = queue.pop()!;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE || !mask[nr]![nc] || seen.has(`${nr},${nc}`)) continue;
      seen.add(`${nr},${nc}`);
      queue.push([nr, nc]);
    }
  }
  return seen.size === active;
}

export const sameMask = (a: Mask, b: Mask) => a.every((row, r) => row.every((on, c) => on === b[r]![c]));

/* ---------- Selecció per nivell ---------- */

/** La baralla d'una volta (a partir de la segona): les formes de la versió, remenades. */
function deck(round: number, version: number): Family[] {
  const rng = seededRng(shapeVersion(version), round);
  const cards = shapesFor(version);
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(rng) * (i + 1));
    [cards[i], cards[j]] = [cards[j]!, cards[i]!];
  }
  return cards;
}

/** La forma (sense variant) d'un nivell. La primera de cada volta mai no és la darrera de l'anterior. */
function familyOf(level: number, version: number): Family {
  if (level <= INTRO) return SHAPE_ORDER[level - 1]!;
  const n = shapesFor(version).length;
  const k = level - 1 - INTRO;
  const round = 1 + Math.floor(k / n);
  const index = k % n;
  const cards = deck(round, version);
  const last = round === 1 ? SHAPE_ORDER[INTRO - 1]! : deck(round - 1, version)[n - 1]!;
  // Si la primera coincidiria amb la darrera de la volta anterior, s'intercanvia amb la segona.
  if (cards[0] === last) [cards[0], cards[1]] = [cards[1]!, cards[0]!];
  return cards[index]!;
}

/** La variant d'un nivell: a partir de la segona volta, a vegades com en un mirall o capgirada. */
function variantOf(level: number, version: number, salt = 0): { mirror: boolean; flip: boolean } {
  if (level <= INTRO) return { mirror: false, flip: false };
  const rng = seededRng(shapeVersion(version), level, 100 + salt);
  return { mirror: nextRandom(rng) < 0.5, flip: nextRandom(rng) < 0.25 };
}

function buildLayout(level: number, version: number, family: Family, mirror = false, flip = false, reserve = false): Layout {
  return {
    version,
    level,
    chapter: Math.ceil(level / CHAPTER_LENGTH),
    slot: (level - 1) % CHAPTER_LENGTH,
    family,
    name: SHAPES[family].name,
    params: { ...(mirror ? { mirall: 1 } : {}), ...(flip ? { capgirat: 1 } : {}) },
    mask: buildMask(family, mirror, flip),
    numbers: SHAPES[family].numbers,
    ...(reserve ? { reserve } : {}),
    elements: levelElements(level, elementsVersion(version)),
    intro: introducedAt(level, elementsVersion(version)),
  };
}

/** La forma d'un nivell sense comprovar el nivell anterior. */
function rawLayout(level: number, version: number, salt = 0): Layout {
  const family = familyOf(level, version);
  const { mirror, flip } = variantOf(level, version, salt);
  return buildLayout(level, version, family, mirror, flip);
}

/**
 * Els nivells **Supercrack** (desembre del 2026): un de cada cinc nivells, a partir del 15 (15, 20, 25…: després del primer capítol), porta més
 * números. Quants, a l'atzar (sempre el mateix per a cada nivell) segons la mida del tauler: els petits, l'1–4; els
 * mitjans, l'1–4 o l'1–5; els grans, de l'1–4 a l'1–6 (`maxNumbersFor`). L'objectiu té en compte els números
 * (`numbersFactor`, mesurat amb els robots per a cada mida).
 */
export const SUPERCRACK = 'Supercrack';
export const VERY_HARD_FIRST = 15;
export const VERY_HARD_EVERY = 5;
/** Les mides de tauler, per caselles: fins a 45, petit; fins a 55, mitjà; a partir de 56, gran. */
export type BoardSize = 'petit' | 'mitja' | 'gran';
export function boardSizeOf(cells: number): BoardSize {
  return cells >= 56 ? 'gran' : cells >= 46 ? 'mitja' : 'petit';
}
export const SIZE_MAX_NUMBERS: Record<BoardSize, number> = { petit: 4, mitja: 5, gran: 6 };
export const maxNumbersFor = (cells: number): number => SIZE_MAX_NUMBERS[boardSizeOf(cells)];
/** Quantes caselles té una forma (sense variant: el mirall i el capgirat no ho canvien). */
export const familyCells = (family: Family): number => SHAPES[family].rows.join('').split('#').length - 1;

/** El nom dels taulers a l'atzar (els dos daus del camí). */
export const RANDOM_BOARD = 'Tauler a l’atzar';

/** Els taulers a l'atzar surten dels últims nivells superats (com a molt, tres capítols enrere). */
export const RANDOM_BOARD_SPAN = 45;

/**
 * El nivell d'un tauler a l'atzar (els daus del camí, quan ja no queden
 * nivells oberts): un dels últims superats, perquè la forma, els elements i
 * la dificultat siguin els d'on és el jugador. `current` és el nivell que toca.
 */
export function randomBoardLevel(current: number, random: () => number = Math.random): number {
  const last = Math.max(1, Math.floor(current) - 1);
  const first = Math.max(1, last - RANDOM_BOARD_SPAN + 1);
  return first + Math.min(last - first, Math.floor(random() * (last - first + 1)));
}

/** Si un nivell és Supercrack (un de cada cinc, a partir del 15). */
export function isSupercrack(level: number): boolean {
  const lv = Math.floor(level);
  return lv >= VERY_HARD_FIRST && (lv - VERY_HARD_FIRST) % VERY_HARD_EVERY === 0;
}

/** Quants números té un nivell Supercrack (4, 5 o 6), o null si no ho és. */
export function veryHardNumbers(level: number, version = GENERATOR_VERSION): number | null {
  if (!isSupercrack(level)) return null;
  return levelLayout(level, version).numbers;
}

/**
 * La forma d'un nivell: reproduïble a partir del número de nivell i de la
 * versió del generador. Mai no és la mateixa silueta que la del nivell
 * anterior; si la triada no fos vàlida, la forma de reserva (el quadrat).
 * Els nivells Supercrack (`isSupercrack`) porten més números.
 */
export function levelLayout(level: number, version = GENERATOR_VERSION): Layout {
  const lv = Math.max(1, Math.floor(level));
  const previous = lv > 1 ? rawLayout(lv - 1, version).mask : null;
  let layout: Layout | null = null;
  for (let attempt = 0; attempt < 6 && !layout; attempt++) {
    const l = rawLayout(lv, version, attempt);
    if (validMask(l.mask) && !(previous && sameMask(l.mask, previous))) layout = l;
  }
  layout ??= reserveLayout(lv, version);
  if (!isSupercrack(lv)) return layout;
  const max = maxNumbersFor(familyCells(layout.family));
  const rng = seededRng(shapeVersion(version), lv, 300);
  const numbers = 4 + Math.floor(nextRandom(rng) * (max - 3));
  return { ...layout, numbers };
}

/** Una forma tal com és (sense variant), per mesurar-la (`tools/recalibra-remicrack.ts`). */
export function familyLayout(family: Family, level = 1, version = GENERATOR_VERSION): Layout {
  return buildLayout(level, version, family);
}

/** Les formes noves que s'estrenen un mes (`AAAA-MM`), segons `SHAPE_RELEASES`. */
export function shapesOfMonth(mes: string): Family[] {
  const versions = SHAPE_RELEASES.filter((r) => r.from.slice(0, 7) === mes).map((r) => r.version);
  return SHAPE_ORDER.filter((f) => versions.includes((SHAPES[f] as { since?: number }).since ?? -1));
}

/** El nom d'una forma («La corona»). */
export const shapeName = (family: Family): string => SHAPES[family].name;

/** Una forma concreta en lloc de la del nivell (els taulers a l'atzar amb una forma desbloquejada): conserva el nivell i els elements. */
export function withFamily(layout: Layout, family: Family): Layout {
  const l = buildLayout(layout.level, layout.version, family, layout.params.mirall === 1, layout.params.capgirat === 1);
  if (!validMask(l.mask)) return layout;
  return { ...l, elements: layout.elements, intro: layout.intro };
}

/** La forma de reserva d'un nivell: el quadrat de 8×8. */
export function reserveLayout(level: number, version = GENERATOR_VERSION): Layout {
  return buildLayout(Math.max(1, Math.floor(level)), version, 'quadrat', false, false, true);
}

/** La forma de les partides antigues (sense màscara): el quadrat de 9×9 i fitxes de l'1 al 6. */
export function legacyLayout(level: number): Layout {
  return { ...buildLayout(Math.max(1, Math.floor(level)), 0, 'quadrat'), name: 'Tauler obert', mask: fullMask(), numbers: MAX_NUMBER, elements: [], intro: null };
}

/**
 * El tauler d'un nivell: dins de la seva forma, amb el seu rang de números,
 * els seus elements (posats a l'atzar de la partida), sense combinacions fetes
 * i amb almenys tres jugades que puntuen. Si no se'n pot fer cap en un nombre
 * limitat d'intents, la forma de reserva.
 */
export function createLevelBoard(layout: Layout, rng: Rng): { grid: Grid; cells: Cells; layout: Layout } {
  // Com a mínim 8 jugades i 2 de dobles (`enrichBoard`): sempre n'hi ha unes quantes per triar.
  const enriched = (grid: Grid, cells: Cells) => enrichBoard(grid, rng, { mask: layout.mask, cells, numbers: layout.numbers });
  // La fitxa de festa, després d'enriquir el tauler (sobre una fitxa normal, on no faci cap combinació).
  const rich = (grid: Grid, cells: Cells) => {
    const out = enriched(grid, cells);
    if (layout.festa) placeFesta(out, cells, layout.mask, layout.festa, rng);
    return out;
  };
  try {
    for (let attempt = 0; attempt < 60; attempt++) {
      const grid = createBoard(rng, { mask: layout.mask, numbers: layout.numbers, minMoves: 3, attempts: 300, bulbs: dicedAsBulbs(layout.elements) });
      const cells = emptyCells();
      if (!layout.elements.length) return { grid: rich(grid, cells), cells, layout };
      if (placeElements(grid, cells, layout.mask, layout.elements, rng, layout.numbers, layout.intro) && scoringMoves(grid, layout.mask, cells).length >= 3)
        return { grid: rich(grid, cells), cells, layout };
    }
    // Si els elements no hi caben, el nivell es juga sense.
    const grid = createBoard(rng, { mask: layout.mask, numbers: layout.numbers, minMoves: 3, attempts: 300 });
    const cells = emptyCells();
    if (layout.festa) placeFesta(grid, cells, layout.mask, layout.festa, rng);
    return { grid, cells, layout: { ...layout, elements: [], intro: null } };
  } catch {
    const reserve = reserveLayout(layout.level, layout.version);
    return { grid: createBoard(rng, { mask: reserve.mask, numbers: reserve.numbers, minMoves: 3 }), cells: emptyCells(), layout: { ...reserve, elements: [], intro: null } };
  }
}

/** Posa la fitxa de festa en una fitxa normal del tauler (on no faci cap combinació). */
export function placeFesta(grid: Grid, cells: Cells, mask: Mask, festa: FestaId, rng: Rng): boolean {
  const spots: { row: number; col: number }[] = [];
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++) {
      const p = grid[row]![col];
      if (mask[row]![col] && p?.kind === 'tile' && !p.special && !p.guard && !p.hidden && !cells[row]![col]) spots.push({ row, col });
    }
  while (spots.length) {
    const [q] = spots.splice(Math.floor(nextRandom(rng) * spots.length), 1);
    const before = grid[q!.row]![q!.col]!;
    if (before.kind !== 'tile') continue;
    grid[q!.row]![q!.col] = { ...before, special: 'festa', festa };
    // La festa combina com la fitxa de sota: no pot fer cap combinació d'entrada (no n'hi ha, perquè no canvia res).
    return true;
  }
  return false;
}

/* ---------- Capítols ---------- */

/** El nom del capítol: el títol (`capitols.ts`), el mateix al camí i a la partida. */
export function chapterName(chapter: number): string {
  return themeName(chapter);
}

/* ---------- Desar la màscara ---------- */

/** La màscara com a files de «1» i «0» (per desar-la). */
export const maskToRows = (mask: Mask): string[] => mask.map((row) => row.map((on) => (on ? '1' : '0')).join(''));

export function rowsToMask(rows: unknown): Mask | null {
  if (!Array.isArray(rows) || rows.length !== SIZE) return null;
  if (!rows.every((r) => typeof r === 'string' && /^[01]{9}$/.test(r))) return null;
  return (rows as string[]).map((r) => [...r].map((ch) => ch === '1'));
}
