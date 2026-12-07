/**
 * Els nivells de RemiCrack: cada nivell té una forma (la màscara de caselles
 * actives dins de la graella de 9×9) i una intenció. Tot surt, de manera
 * reproduïble, del número de nivell i de la versió del generador
 * (`GENERATOR_VERSION`): el capítol, la família de forma, els seus paràmetres
 * i el rang de números de les fitxes. No hi ha cap fitxer per pantalla.
 *
 * - Capítols de deu nivells. El primer ensenya: 1–3 tauler obert; 4–9
 *   cantonades retallades i terrasses alternades; el 10, «La corona», celebra
 *   el final del capítol.
 * - A partir del capítol 2, les formes s'alternen: obertes a les posicions
 *   parelles i estretes a les senars; la desena és sempre una corona. El nivell
 *   12 és «El pont»: dues ales unides per tres files centrals completes.
 * - En reintentar un nivell, la silueta és la mateixa (surt del número de
 *   nivell) i les peces es tornen a repartir (amb una llavor nova).
 *
 * Regles i calibratge: `docs/REMICRACK.md`.
 */
import { MAX_NUMBER, SIZE, countActive, createBoard, createRng, fullMask, nextRandom, type Grid, type Mask, type Rng } from './remicrack';

/** La versió del generador. Si canvien les famílies o la selecció, puja (les partides desades conserven la seva forma). */
export const GENERATOR_VERSION = 1;

/** Nivells per capítol. */
export const CHAPTER_LENGTH = 10;

export type Family =
  | 'obert'
  | 'cantonades'
  | 'terrasses'
  | 'finestres'
  | 'corona'
  | 'pont'
  | 'copa'
  | 'rellotge'
  | 'creu'
  | 'passadis';

/** Les famílies obertes (molt espai per combinar) i les estretes (la forma limita les combinacions). */
export const OPEN_FAMILIES: readonly Family[] = ['obert', 'cantonades', 'terrasses', 'finestres'];
export const NARROW_FAMILIES: readonly Family[] = ['pont', 'copa', 'rellotge', 'creu', 'passadis'];

/**
 * Quants números diferents tenen les fitxes de cada color en cada família
 * (de l'1 a N). Com més limita la forma les combinacions, menys números, perquè
 * hi hagi prou jugades per triar. Calibratge: `calibratge.ts` i `docs/REMICRACK.md`.
 */
export const FAMILY_NUMBERS: Record<Family, number> = {
  obert: 6,
  cantonades: 6,
  terrasses: 5,
  finestres: 5,
  corona: 5,
  pont: 4,
  copa: 4,
  rellotge: 5,
  creu: 4,
  passadis: 4,
};

export interface Layout {
  version: number;
  level: number;
  /** El capítol (1, 2, 3…). */
  chapter: number;
  /** La posició dins del capítol (0–9). */
  slot: number;
  family: Family;
  /** El nom que es mostra: «El pont», «Les terrasses»… */
  name: string;
  /** Els paràmetres de la família (amplades, profunditats, orientació…). */
  params: Record<string, number | string>;
  mask: Mask;
  /** Les fitxes van de l'1 a aquest número. */
  numbers: number;
  /** És la forma de reserva (la generada no era vàlida). */
  reserve?: boolean;
}

/* ---------- Atzar del nivell ---------- */

/** Una llavor reproduïble a partir de la versió i el nivell. */
function levelRng(version: number, level: number, salt = 0): Rng {
  let h = Math.imul(level ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul(version + 17, 0x85ebca6b) ^ Math.imul(salt + 1, 0xc2b2ae35);
  h ^= h >>> 15;
  return createRng(h >>> 0);
}

const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(nextRandom(rng) * list.length)]!;

/* ---------- Construir màscares ---------- */

function blank(): Mask {
  return Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => false));
}

function fill(mask: Mask, rows: [number, number], cols: [number, number], on = true): Mask {
  for (let r = rows[0]; r <= rows[1]; r++) for (let c = cols[0]; c <= cols[1]; c++) mask[r]![c] = on;
  return mask;
}

/** Retalla les cantonades en esglaó: les caselles amb distància (fila + columna) < `size` a la cantonada. */
function cutCorner(mask: Mask, corner: 'nw' | 'ne' | 'sw' | 'se', size: number): void {
  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size - i; j++) {
      const row = corner[0] === 'n' ? i : SIZE - 1 - i;
      const col = corner[1] === 'w' ? j : SIZE - 1 - j;
      mask[row]![col] = false;
    }
  }
}

/* ---------- Les famílies ---------- */

type Params = Record<string, number | string>;

interface FamilyDef {
  name: (p: Params) => string;
  /** Uns paràmetres a l'atzar (reproduïbles amb el `rng` del nivell). */
  params: (rng: Rng) => Params;
  build: (p: Params) => Mask;
}

const FAMILIES: Record<Family, FamilyDef> = {
  obert: {
    name: () => 'Tauler obert',
    params: () => ({}),
    build: () => fullMask(),
  },

  /** Les cantonades retallades en esglaó (1–3 caselles), a dalt, a baix o a totes. */
  cantonades: {
    name: (p) => (Number(p.mida) >= 3 ? 'El diamant' : 'Cantonades'),
    params: (rng) => ({ mida: pick(rng, [1, 2, 2, 3]), on: pick(rng, ['totes', 'dalt', 'baix', 'totes']) }),
    build: (p) => {
      const mask = fullMask();
      const size = Number(p.mida);
      const corners = p.on === 'dalt' ? (['nw', 'ne'] as const) : p.on === 'baix' ? (['sw', 'se'] as const) : (['nw', 'ne', 'sw', 'se'] as const);
      for (const c of corners) cutCorner(mask, c, size);
      return mask;
    },
  },

  /**
   * Terrasses: franges de columnes amb amplades diferents, cadascuna amb el
   * sostre (o el terra) a una altura diferent. Retallar per dalt o per baix
   * respecta la gravetat: cada columna és un sol tram.
   */
  terrasses: {
    name: () => 'Les terrasses',
    params: (rng) => ({
      amplades: pick(rng, ['3-3-3', '2-3-4', '4-3-2', '2-5-2', '3-2-4']),
      perfil: pick(rng, ['puja', 'baixa', 'piramide', 'vall']),
      costat: pick(rng, ['dalt', 'dalt', 'baix']),
      pas: pick(rng, [1, 2]),
    }),
    build: (p) => {
      const mask = fullMask();
      const widths = String(p.amplades).split('-').map(Number);
      const step = Number(p.pas);
      const n = widths.length;
      const levels =
        p.perfil === 'puja'
          ? widths.map((_, i) => i)
          : p.perfil === 'baixa'
            ? widths.map((_, i) => n - 1 - i)
            : p.perfil === 'piramide'
              ? widths.map((_, i) => Math.abs(i - (n - 1) / 2) * 2)
              : widths.map((_, i) => (n - 1) / 2 * 2 - Math.abs(i - (n - 1) / 2) * 2);
      let col = 0;
      widths.forEach((w, i) => {
        const cut = Math.min(4, Math.round(levels[i]! * step));
        for (let c = col; c < col + w; c++) {
          for (let k = 0; k < cut; k++) mask[p.costat === 'baix' ? SIZE - 1 - k : k]![c] = false;
        }
        col += w;
      });
      return mask;
    },
  },

  /** Finestres: forats de 2×2 dins del tauler; les columnes queden en dos trams i entren peces per la capçalera de cadascun. */
  finestres: {
    name: () => 'Les finestres',
    params: (rng) => ({ disposicio: pick(rng, ['dues', 'diagonal', 'quatre', 'centre']) }),
    build: (p) => {
      const mask = fullMask();
      const holes: [number, number][] =
        p.disposicio === 'dues'
          ? [[3, 2], [3, 5]]
          : p.disposicio === 'diagonal'
            ? [[2, 2], [5, 5]]
            : p.disposicio === 'quatre'
              ? [[2, 2], [2, 5], [5, 2], [5, 5]]
              : [[3, 3]];
      for (const [r, c] of holes) fill(mask, [r, r + (p.disposicio === 'centre' ? 2 : 1)], [c, c + (p.disposicio === 'centre' ? 2 : 1)], false);
      return mask;
    },
  },

  /** La corona: el final de cada capítol. Una base ampla i puntes amunt. */
  corona: {
    name: () => 'La corona',
    params: (rng) => ({ puntes: pick(rng, [3, 3, 4]), alcada: pick(rng, [2, 3]) }),
    build: (p) => {
      const mask = fullMask();
      const h = Number(p.alcada);
      // Les valls entre les puntes (columnes buides a dalt) i les puntes, més altes al mig.
      const valleys = Number(p.puntes) === 4 ? [2, 4, 6] : [2, 6];
      for (const c of valleys) for (let r = 0; r < h; r++) mask[r]![c] = false;
      if (Number(p.puntes) === 3) {
        mask[0]![0] = mask[0]![1] = mask[0]![7] = mask[0]![8] = false;
      }
      return mask;
    },
  },

  /**
   * El pont: dues ales de dalt a baix unides per tres files centrals completes.
   * Un dau portat a una d'aquestes files i activat amb una combinació vertical
   * escombra el pont sencer.
   */
  pont: {
    name: () => 'El pont',
    params: (rng) => ({ ala: pick(rng, [3, 3, 2]), fila: pick(rng, [3, 3, 2, 4]) }),
    build: (p) => {
      const mask = blank();
      const wing = Number(p.ala);
      const top = Number(p.fila);
      fill(mask, [0, SIZE - 1], [0, wing - 1]);
      fill(mask, [0, SIZE - 1], [SIZE - wing, SIZE - 1]);
      fill(mask, [top, top + 2], [0, SIZE - 1]);
      return mask;
    },
  },

  /** La copa (o l'arc, al revés): dues parets altes i el mig només a baix (o a dalt). */
  copa: {
    name: (p) => (p.forma === 'arc' ? "L'arc" : 'La copa'),
    params: (rng) => ({ forma: pick(rng, ['copa', 'copa', 'arc']), fons: pick(rng, [3, 4]), paret: pick(rng, [3, 2]) }),
    build: (p) => {
      const mask = fullMask();
      const wall = Number(p.paret);
      const depth = Number(p.fons);
      for (let c = wall; c < SIZE - wall; c++) {
        for (let r = 0; r < SIZE - depth; r++) mask[p.forma === 'arc' ? SIZE - 1 - r : r]![c] = false;
      }
      return mask;
    },
  },

  /** El rellotge de sorra: ample a dalt i a baix, amb un coll estret al mig. */
  rellotge: {
    name: () => 'El rellotge',
    params: (rng) => ({ coll: pick(rng, [3, 5]), alt: pick(rng, [3, 3, 2]) }),
    build: (p) => {
      const mask = blank();
      const neck = Number(p.coll);
      const band = Number(p.alt);
      const from = (SIZE - neck) / 2;
      fill(mask, [0, band - 1], [0, SIZE - 1]);
      fill(mask, [SIZE - band, SIZE - 1], [0, SIZE - 1]);
      fill(mask, [0, SIZE - 1], [from, from + neck - 1]);
      return mask;
    },
  },

  /** La creu: una franja horitzontal i una de vertical que es creuen. */
  creu: {
    name: () => 'La creu',
    params: (rng) => ({ braç: pick(rng, [3, 3, 4]), centre: pick(rng, [3, 4, 2]) }),
    build: (p) => {
      const mask = blank();
      const arm = Number(p.braç);
      const at = Number(p.centre);
      fill(mask, [at, at + arm - 1], [0, SIZE - 1]);
      const from = Math.floor((SIZE - arm) / 2);
      fill(mask, [0, SIZE - 1], [from, from + arm - 1]);
      return mask;
    },
  },

  /** El passadís: una franja estreta de dalt a baix, o de banda a banda. */
  passadis: {
    name: () => 'El passadís',
    params: (rng) => ({ sentit: pick(rng, ['vertical', 'horitzontal']), ample: pick(rng, [5, 4]), lloc: pick(rng, [0, 1, 2]) }),
    build: (p) => {
      const mask = blank();
      const width = Number(p.ample);
      const from = Math.min(SIZE - width, Number(p.lloc) + Math.floor((SIZE - width) / 2) - 1);
      if (p.sentit === 'vertical') fill(mask, [0, SIZE - 1], [from, from + width - 1]);
      else fill(mask, [from, from + width - 1], [0, SIZE - 1]);
      return mask;
    },
  },
};

/* ---------- Validació ---------- */

/**
 * Una forma és vàlida si és connectada, prou gran, cada casella activa és dins
 * d'un tram de 3 o més (en fila o en columna) i hi ha trams de 3 en les dues
 * direccions: hi ha espai per fer trios i escales en horitzontal i en vertical.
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
  // Connectada (veïns de dalt, baix, esquerra i dreta).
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

/** La família de cada nivell del primer capítol (el que ensenya). */
const CHAPTER_ONE: readonly (readonly [Family, Params?])[] = [
  ['obert'],
  ['obert'],
  ['obert'],
  ['cantonades', { mida: 1, on: 'totes' }],
  ['terrasses', { amplades: '3-3-3', perfil: 'puja', costat: 'dalt', pas: 1 }],
  ['cantonades', { mida: 2, on: 'dalt' }],
  ['terrasses', { amplades: '2-5-2', perfil: 'piramide', costat: 'dalt', pas: 1 }],
  ['cantonades', { mida: 3, on: 'totes' }],
  ['terrasses', { amplades: '2-3-4', perfil: 'vall', costat: 'baix', pas: 1 }],
  ['corona', { puntes: 3, alcada: 2 }],
];

/** El nivell 12: «El pont», tres files centrals completes que uneixen dues ales de tres columnes. */
const BRIDGE_LEVEL = 12;
const BRIDGE_PARAMS: Params = { ala: 3, fila: 3 };

/** La forma de reserva, validada: les cantonades retallades d'una casella. */
export const RESERVE: { family: Family; params: Params } = { family: 'cantonades', params: { mida: 1, on: 'totes' } };

/** La família i els paràmetres d'un nivell (sense validar). */
function rawChoice(level: number, version: number): { family: Family; params: Params } {
  const chapter = Math.ceil(level / CHAPTER_LENGTH);
  const slot = (level - 1) % CHAPTER_LENGTH;
  if (chapter === 1) {
    const [family, params] = CHAPTER_ONE[slot]!;
    return { family, params: params ?? {} };
  }
  if (level === BRIDGE_LEVEL) return { family: 'pont', params: BRIDGE_PARAMS };
  const rng = levelRng(version, level);
  if (slot === CHAPTER_LENGTH - 1) return { family: 'corona', params: FAMILIES.corona.params(rng) };
  // Posicions parelles, oberta; senars, estreta. No es repeteix la família de dos nivells abans (dins del capítol).
  const pool = slot % 2 === 0 ? OPEN_FAMILIES : NARROW_FAMILIES;
  const before = slot >= 2 ? rawChoice(level - 2, version).family : null;
  const options = pool.filter((f) => f !== before);
  const family = pick(rng, options);
  return { family, params: FAMILIES[family].params(rng) };
}

function buildLayout(level: number, version: number, family: Family, params: Params, reserve = false): Layout {
  const def = FAMILIES[family];
  return {
    version,
    level,
    chapter: Math.ceil(level / CHAPTER_LENGTH),
    slot: (level - 1) % CHAPTER_LENGTH,
    family,
    name: def.name(params),
    params,
    mask: def.build(params),
    numbers: FAMILY_NUMBERS[family],
    ...(reserve ? { reserve } : {}),
  };
}

/**
 * La forma d'un nivell: reproduïble a partir del número de nivell i de la
 * versió del generador. Si la forma triada no és vàlida, o repeteix la
 * silueta del nivell anterior (després de la introducció), es prova amb uns
 * altres paràmetres; després d'uns quants intents, la forma de reserva.
 */
export function levelLayout(level: number, version = GENERATOR_VERSION): Layout {
  const lv = Math.max(1, Math.floor(level));
  const first = rawChoice(lv, version);
  const previous = lv > 3 ? FAMILIES[rawChoice(lv - 1, version).family].build(rawChoice(lv - 1, version).params) : null;
  let { family, params } = first;
  for (let attempt = 0; attempt < 8; attempt++) {
    const mask = FAMILIES[family].build(params);
    if (validMask(mask) && !(previous && sameMask(mask, previous))) return buildLayout(lv, version, family, params);
    params = FAMILIES[family].params(levelRng(version, lv, attempt + 1));
  }
  return buildLayout(lv, version, RESERVE.family, RESERVE.params, true);
}

/** La forma de reserva d'un nivell (si no s'hi pot generar cap tauler vàlid). */
export function reserveLayout(level: number, version = GENERATOR_VERSION): Layout {
  return buildLayout(Math.max(1, Math.floor(level)), version, RESERVE.family, RESERVE.params, true);
}

/** La forma de les partides antigues (sense màscara): el quadrat de 9×9 i fitxes de l'1 al 6. */
export function legacyLayout(level: number): Layout {
  return { ...buildLayout(Math.max(1, Math.floor(level)), 0, 'obert', {}), numbers: MAX_NUMBER };
}

/**
 * El tauler d'un nivell: dins de la seva forma, amb el seu rang de números,
 * sense combinacions fetes i amb almenys tres jugades que puntuen. Si no se'n
 * pot fer cap en un nombre limitat d'intents, la forma de reserva.
 */
export function createLevelBoard(layout: Layout, rng: Rng): { grid: Grid; layout: Layout } {
  try {
    return { grid: createBoard(rng, { mask: layout.mask, numbers: layout.numbers, minMoves: 3, attempts: 300 }), layout };
  } catch {
    const reserve = reserveLayout(layout.level, layout.version);
    return { grid: createBoard(rng, { mask: reserve.mask, numbers: reserve.numbers, minMoves: 3 }), layout: reserve };
  }
}

/* ---------- Capítols ---------- */

/** El nom de cada capítol (després del darrer, «Capítol N»). */
const CHAPTER_NAMES = ['Primeres jugades', 'Ponts i passadissos', 'Terrasses al vent', 'La vall dels daus', 'Nit de corones'];

export function chapterName(chapter: number): string {
  return CHAPTER_NAMES[chapter - 1] ?? `Capítol ${chapter}`;
}

/** Paletes de fons dels capítols (es reprenen cíclicament). */
export const PALETTES = 6;
export const paletteOf = (chapter: number) => ((chapter - 1) % PALETTES) + 1;

/* ---------- Desar la màscara ---------- */

/** La màscara com a files de «1» i «0» (per desar-la). */
export const maskToRows = (mask: Mask): string[] => mask.map((row) => row.map((on) => (on ? '1' : '0')).join(''));

export function rowsToMask(rows: unknown): Mask | null {
  if (!Array.isArray(rows) || rows.length !== SIZE) return null;
  if (!rows.every((r) => typeof r === 'string' && /^[01]{9}$/.test(r))) return null;
  return (rows as string[]).map((r) => [...r].map((ch) => ch === '1'));
}
