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

/**
 * La versió del generador. Si canvien les formes o la selecció, puja (les
 * partides desades conserven la seva forma). La 3 afegeix els elements
 * (`elements.ts`); les formes són les mateixes que a la 2.
 */
export const GENERATOR_VERSION = 3;
/** La versió de la tria de formes: la 3 fa servir les mateixes formes que la 2. */
const shapeVersion = (version: number) => Math.min(version, 2);

/** La mida de les formes: 8×8. */
export const BOARD = 8;

/** Nivells per capítol (la paleta del fons i les deu posicions de la capçalera). */
export const CHAPTER_LENGTH = 10;

/** Les 18 formes, en l'ordre dels nivells 1–18 (`#`, casella activa). */
const SHAPES = {
  quadrat: { name: 'El quadrat', numbers: 5, rows: ['########', '########', '########', '########', '########', '########', '########', '########'] },
  octagon: { name: "L'octàgon", numbers: 5, rows: ['.######.', '########', '########', '########', '########', '########', '########', '.######.'] },
  cercle: { name: 'El cercle', numbers: 5, rows: ['..####..', '.######.', '########', '########', '########', '########', '.######.', '..####..'] },
  piramide: { name: 'La piràmide', numbers: 5, rows: ['...##...', '..####..', '..####..', '.######.', '.######.', '########', '########', '########'] },
  rectangle: { name: 'El rectangle', numbers: 5, rows: ['........', '########', '########', '########', '########', '########', '########', '........'] },
  rombe: { name: 'El rombe', numbers: 4, rows: ['...##...', '..####..', '.######.', '########', '########', '.######.', '..####..', '...##...'] },
  creu: { name: 'La creu', numbers: 5, rows: ['..####..', '..####..', '########', '########', '########', '########', '..####..', '..####..'] },
  copa: { name: 'La copa', numbers: 5, rows: ['###..###', '###..###', '###..###', '###..###', '########', '########', '########', '########'] },
  marc: { name: 'El marc', numbers: 4, rows: ['########', '########', '##....##', '##....##', '##....##', '##....##', '########', '########'] },
  pont: { name: 'El pont', numbers: 4, rows: ['###..###', '###..###', '###..###', '########', '########', '###..###', '###..###', '###..###'] },
  embut: { name: "L'embut", numbers: 5, rows: ['########', '########', '########', '.######.', '.######.', '..####..', '..####..', '...##...'] },
  arc: { name: "L'arc", numbers: 5, rows: ['########', '########', '########', '########', '###..###', '###..###', '###..###', '###..###'] },
  finestres: { name: 'Les finestres', numbers: 4, rows: ['########', '#..##..#', '#..##..#', '########', '########', '#..##..#', '#..##..#', '########'] },
  te: { name: 'La te', numbers: 4, rows: ['########', '########', '########', '..####..', '..####..', '..####..', '..####..', '..####..'] },
  rellotge: { name: 'El rellotge', numbers: 5, rows: ['########', '########', '.######.', '..####..', '..####..', '.######.', '########', '########'] },
  ziga: { name: 'La ziga-zaga', numbers: 4, rows: ['....####', '....####', '....####', '########', '########', '####....', '####....', '####....'] },
  escaire: { name: "L'escaire", numbers: 4, rows: ['###.....', '###.....', '###.....', '###.....', '###.....', '########', '########', '########'] },
  escala: { name: "L'escala", numbers: 4, rows: ['###.....', '####....', '#####...', '.#####..', '..#####.', '...#####', '....####', '.....###'] },
} as const;

export type Family = keyof typeof SHAPES;

/** L'ordre dels nivells 1–18. */
export const SHAPE_ORDER = Object.keys(SHAPES) as Family[];

/**
 * Quants números diferents tenen les fitxes de cada color en cada forma (de
 * l'1 a N): 5 a les que tenen més jugades i 4 a les que en tenen menys (amb
 * 1–5, almenys 9 jugades a l'inici de mitjana), perquè sempre hi hagi jugades
 * per triar. Els daus tenen tantes cares com números. Calibratge: `calibratge.test.ts`.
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

const N = SHAPE_ORDER.length;

/** La baralla d'una volta (a partir de la segona): les 18 formes remenades. */
function deck(round: number, version: number): Family[] {
  const rng = seededRng(version, round);
  const cards = [...SHAPE_ORDER];
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(rng) * (i + 1));
    [cards[i], cards[j]] = [cards[j]!, cards[i]!];
  }
  return cards;
}

/** La forma (sense variant) d'un nivell. La primera de cada volta mai no és la darrera de l'anterior. */
function familyOf(level: number, version: number): Family {
  if (level <= N) return SHAPE_ORDER[level - 1]!;
  const round = Math.floor((level - 1) / N);
  const index = (level - 1) % N;
  const cards = deck(round, shapeVersion(version));
  const last = round === 1 ? SHAPE_ORDER[N - 1]! : deck(round - 1, shapeVersion(version))[N - 1]!;
  // Si la primera coincidiria amb la darrera de la volta anterior, s'intercanvia amb la segona.
  if (cards[0] === last) [cards[0], cards[1]] = [cards[1]!, cards[0]!];
  return cards[index]!;
}

/** La variant d'un nivell: a partir de la segona volta, a vegades com en un mirall o capgirada. */
function variantOf(level: number, version: number, salt = 0): { mirror: boolean; flip: boolean } {
  if (level <= N) return { mirror: false, flip: false };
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
    elements: levelElements(level, version),
    intro: introducedAt(level, version),
  };
}

/** La forma d'un nivell sense comprovar el nivell anterior. */
function rawLayout(level: number, version: number, salt = 0): Layout {
  const family = familyOf(level, version);
  const { mirror, flip } = variantOf(level, version, salt);
  return buildLayout(level, version, family, mirror, flip);
}

/**
 * La forma d'un nivell: reproduïble a partir del número de nivell i de la
 * versió del generador. Mai no és la mateixa silueta que la del nivell
 * anterior; si la triada no fos vàlida, la forma de reserva (el quadrat).
 */
export function levelLayout(level: number, version = GENERATOR_VERSION): Layout {
  const lv = Math.max(1, Math.floor(level));
  const previous = lv > 1 ? rawLayout(lv - 1, version).mask : null;
  for (let attempt = 0; attempt < 6; attempt++) {
    const layout = rawLayout(lv, version, attempt);
    if (validMask(layout.mask) && !(previous && sameMask(layout.mask, previous))) return layout;
  }
  return reserveLayout(lv, version);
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
  const rich = (grid: Grid, cells: Cells) => enrichBoard(grid, rng, { mask: layout.mask, cells, numbers: layout.numbers });
  try {
    for (let attempt = 0; attempt < 60; attempt++) {
      const grid = createBoard(rng, { mask: layout.mask, numbers: layout.numbers, minMoves: 3, attempts: 300, bulbs: dicedAsBulbs(layout.elements) });
      const cells = emptyCells();
      if (!layout.elements.length) return { grid: rich(grid, cells), cells, layout };
      if (placeElements(grid, cells, layout.mask, layout.elements, rng, layout.numbers, layout.intro) && scoringMoves(grid, layout.mask, cells).length >= 3)
        return { grid: rich(grid, cells), cells, layout };
    }
    // Si els elements no hi caben, el nivell es juga sense.
    return { grid: createBoard(rng, { mask: layout.mask, numbers: layout.numbers, minMoves: 3, attempts: 300 }), cells: emptyCells(), layout: { ...layout, elements: [], intro: null } };
  } catch {
    const reserve = reserveLayout(layout.level, layout.version);
    return { grid: createBoard(rng, { mask: reserve.mask, numbers: reserve.numbers, minMoves: 3 }), cells: emptyCells(), layout: { ...reserve, elements: [], intro: null } };
  }
}

/* ---------- Capítols ---------- */

/** El nom del capítol: el del tema del seu fons (`fons.ts`), que canvia cada 10 nivells. */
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
