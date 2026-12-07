/**
 * Els 30 elements de RemiCrack: obstacles, peces que ajuden, caselles
 * especials i objectius. Regles a `docs/REMICRACK.md`.
 *
 * - **Com apareixen**: el nivell 4 n'introdueix el primer i, a partir d'allà,
 *   un de nou cada 3 nivells (l'ordre de `ELEMENT_ORDER` alterna els que
 *   costen i els que ajuden). El nivell que l'introdueix el porta sol; els dos
 *   següents, amb un i dos dels ja coneguts triats a l'atzar.
 * - **Quan ja hi són tots** (a partir del nivell 94): cada nivell en porta 3,
 *   tret d'una baralla de les 30 remenada a cada volta de 10 nivells. Tots
 *   surten igual de sovint, cap no es repeteix dins de la volta i les
 *   combinacions (amb les 18 formes, les variants i les posicions a l'atzar de
 *   cada partida) no es repeteixen.
 * - **Com a molt**: 3 elements per nivell i `MAX_ELEMENTS` peces especials al
 *   tauler alhora.
 *
 * Tot és reproduïble a partir del número de nivell i de la versió del
 * generador; les posicions, a l'atzar de cada partida.
 */
import {
  SIZE,
  createRng,
  elementPiece,
  findMatches,
  isActive,
  nextRandom,
  type Cells,
  type Grid,
  type Mask,
  type Pos,
  type Rng,
  type SpawnKind,
  type TilePiece,
} from './remicrack';

export type ElementId =
  | 'bloc'
  | 'caixa'
  | 'caixa2'
  | 'gel'
  | 'cadena'
  | 'molsa'
  | 'teranyina'
  | 'compte'
  | 'tapada'
  | 'camaleo'
  | 'comodi'
  | 'bomba'
  | 'fletxa'
  | 'llamp'
  | 'numero'
  | 'pinzell'
  | 'remoli'
  | 'doble'
  | 'trucat'
  | 'ou'
  | 'daurada'
  | 'bruta'
  | 'mirall'
  | 'portal'
  | 'cinta'
  | 'font'
  | 'clepsidra'
  | 'gerro'
  | 'clau'
  | 'cofre';

export type ElementGroup = 'obstacle' | 'ajuda' | 'casella' | 'objectiu';

export interface ElementInfo {
  name: string;
  /** Què fa, en una frase (a l'entrada del nivell i a l'ajuda). */
  text: string;
  group: ElementGroup;
  /** Quants n'hi ha en començar: el mínim (el nivell que l'introdueix) i el màxim. */
  start: readonly [number, number];
  /** Què pot entrar per dalt durant la partida, i amb quina probabilitat per peça nova. */
  spawn?: Partial<Record<SpawnKind, number>>;
}

export const ELEMENTS: Record<ElementId, ElementInfo> = {
  bloc: { name: 'Bloc gris', group: 'obstacle', start: [3, 5], text: 'No cau, no es mou ni combina. Només el trenca un raig.' },
  caixa: { name: 'Caixa', group: 'obstacle', start: [4, 6], spawn: { caixa: 0.015 }, text: 'Cau i no combina. Es trenca amb una combinació al costat o un raig.' },
  caixa2: { name: 'Caixa reforçada', group: 'obstacle', start: [3, 4], text: 'Com la caixa, però li calen dos cops.' },
  gel: { name: 'Gel', group: 'obstacle', start: [4, 6], spawn: { gel: 0.01 }, text: 'La fitxa combina però no es pot moure. El primer raig trenca el gel.' },
  cadena: { name: 'Cadena', group: 'obstacle', start: [3, 5], text: 'La fitxa no es mou ni cau. S’allibera amb una combinació al costat o un raig.' },
  molsa: { name: 'Molsa', group: 'obstacle', start: [2, 3], text: 'Si en un moviment no la toques, s’escampa a una fitxa veïna.' },
  teranyina: { name: 'Teranyina', group: 'obstacle', start: [3, 4], text: 'La peça que hi és queda enganxada fins que l’esborres.' },
  compte: { name: 'Compte enrere', group: 'obstacle', start: [1, 2], spawn: { compte: 0.004 }, text: `Si arriba a zero, esclata i perds 3 moviments. Esborra-la abans.` },
  tapada: { name: 'Fitxa tapada', group: 'obstacle', start: [5, 7], spawn: { tapada: 0.02 }, text: 'No se’n veu el color ni el número fins que hi ha una combinació al costat.' },
  camaleo: { name: 'Camaleó', group: 'obstacle', start: [2, 3], spawn: { camaleo: 0.01 }, text: 'Canvia de color a cada moviment.' },
  comodi: { name: 'Comodí', group: 'ajuda', start: [2, 2], spawn: { comodi: 0.012 }, text: 'Fa de qualsevol color i número. En un trio o una escala, esborra les dues diagonals.' },
  bomba: { name: 'Bomba', group: 'ajuda', start: [2, 2], spawn: { bomba: 0.012 }, text: 'En un trio o una escala, esborra el quadrat de 3×3 del voltant.' },
  fletxa: { name: 'Fletxa', group: 'ajuda', start: [2, 2], spawn: { fletxaH: 0.007, fletxaV: 0.007 }, text: 'En un trio o una escala, esborra tota la fila (↔) o la columna (↕).' },
  llamp: { name: 'Llamp de color', group: 'ajuda', start: [1, 1], spawn: { llamp: 0.006 }, text: 'En un trio o una escala, esborra totes les fitxes del seu color.' },
  numero: { name: 'Número daurat', group: 'ajuda', start: [1, 1], spawn: { numero: 0.006 }, text: 'En un trio o una escala, esborra totes les fitxes amb el seu número.' },
  pinzell: { name: 'Pinzell', group: 'ajuda', start: [2, 2], spawn: { pinzell: 0.01 }, text: 'En un trio o una escala, pinta del seu color les fitxes veïnes.' },
  remoli: { name: 'Remolí', group: 'ajuda', start: [2, 2], spawn: { remoli: 0.01 }, text: 'En un trio o una escala, barreja les peces del voltant.' },
  doble: { name: 'Fitxa ×2', group: 'ajuda', start: [2, 2], spawn: { doble: 0.01 }, text: 'En un trio o una escala, dobla els punts d’aquell pas.' },
  trucat: { name: 'Dau trucat', group: 'ajuda', start: [2, 2], spawn: { trucat: 0.008 }, text: 'Un dau que, quan esclata, esborra la fila i la columna, en creu.' },
  ou: { name: 'Ou', group: 'ajuda', start: [2, 2], spawn: { ou: 0.006 }, text: 'No combina. Amb dos cops es trenca i en surt un comodí.' },
  daurada: { name: 'Casella daurada', group: 'casella', start: [5, 7], text: 'Les combinacions que hi passen per sobre valen el doble.' },
  bruta: { name: 'Rajola bruta', group: 'casella', start: [8, 12], text: `Es neteja esborrant-hi una peça: cada una suma 100 punts.` },
  mirall: { name: 'Mirall', group: 'casella', start: [2, 2], text: 'Un raig que hi passa es desvia i esborra també la perpendicular.' },
  portal: { name: 'Portals', group: 'casella', start: [2, 2], text: 'Les peces dels dos portals es poden intercanviar com si fossin veïnes.' },
  cinta: { name: 'Cinta transportadora', group: 'casella', start: [1, 1], text: 'A cada moviment, les peces de la fila avancen una casella.' },
  font: { name: 'Font de daus', group: 'casella', start: [1, 2], text: 'Cada 4 moviments, la fitxa que hi ha es converteix en un dau.' },
  clepsidra: { name: 'Clepsidra', group: 'objectiu', start: [2, 2], spawn: { clepsidra: 0.006 }, text: 'Si l’esborres, tens 2 moviments més.' },
  gerro: { name: 'Gerro', group: 'objectiu', start: [2, 2], text: 'No combina. Fes-lo baixar fins a baix de tot: suma 500 punts.' },
  clau: { name: 'Clau i cadenats', group: 'objectiu', start: [3, 4], text: 'Fes baixar la clau fins a baix de tot: obre tots els cadenats.' },
  cofre: { name: 'Cofre', group: 'objectiu', start: [1, 2], text: 'Amb tres cops s’obre: en surten un comodí i dos daus.' },
};

/**
 * L'ordre en què s'introdueixen: comença pel que s'entén a cop d'ull i
 * alterna un que costa amb un que ajuda.
 */
export const ELEMENT_ORDER: readonly ElementId[] = [
  'comodi',
  'bloc',
  'bomba',
  'caixa',
  'clepsidra',
  'gel',
  'fletxa',
  'cadena',
  'daurada',
  'caixa2',
  'llamp',
  'molsa',
  'gerro',
  'tapada',
  'numero',
  'teranyina',
  'doble',
  'bruta',
  'camaleo',
  'pinzell',
  'mirall',
  'compte',
  'ou',
  'cinta',
  'remoli',
  'portal',
  'trucat',
  'font',
  'cofre',
  'clau',
];

/** El nivell que introdueix el primer element, cada quants nivells n'entra un de nou i quants en porta cada nivell, com a molt. */
export const FIRST_ELEMENT_LEVEL = 4;
export const ELEMENT_EVERY = 3;
export const MAX_PER_LEVEL = 3;
/** Nivells de cada volta quan ja hi són tots: 30 elements, 3 per nivell. */
const ROUND = ELEMENT_ORDER.length / MAX_PER_LEVEL;
/** El primer nivell amb tots els elements ja introduïts. */
export const ALL_ELEMENTS_LEVEL = FIRST_ELEMENT_LEVEL + ELEMENT_EVERY * ELEMENT_ORDER.length;

/** Una llavor reproduïble per a la tria d'elements. */
function elementRng(version: number, n: number, salt: number): Rng {
  let h = Math.imul(n ^ 0x27d4eb2f, 0x165667b1) ^ Math.imul(version + 31, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b);
  h ^= h >>> 13;
  return createRng(h >>> 0);
}

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(rng) * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** La baralla d'una volta (quan ja hi són tots): els 30 remenats. */
function deck(round: number, version: number): ElementId[] {
  return shuffle(ELEMENT_ORDER, elementRng(version, round, 1));
}

/** L'element que introdueix un nivell (si n'introdueix cap). */
export function introducedAt(level: number, version = 3): ElementId | null {
  if (version < 3 || level < FIRST_ELEMENT_LEVEL) return null;
  const offset = level - FIRST_ELEMENT_LEVEL;
  if (offset % ELEMENT_EVERY !== 0) return null;
  return ELEMENT_ORDER[offset / ELEMENT_EVERY] ?? null;
}

/**
 * Els elements d'un nivell (com a molt 3). Abans del nivell 4, cap. Mentre
 * se'n van introduint: el nou, sol el primer nivell i amb un i dos dels
 * coneguts els dos següents. Després, 3 per nivell, d'una baralla remenada.
 */
export function levelElements(level: number, version = 3): ElementId[] {
  if (version < 3 || level < FIRST_ELEMENT_LEVEL) return [];
  const offset = level - FIRST_ELEMENT_LEVEL;
  const index = Math.floor(offset / ELEMENT_EVERY);
  if (index < ELEMENT_ORDER.length) {
    const current = ELEMENT_ORDER[index]!;
    const extra = Math.min(offset % ELEMENT_EVERY, index);
    const known = shuffle(ELEMENT_ORDER.slice(0, index), elementRng(version, level, 2));
    return [current, ...known.slice(0, extra)];
  }
  const n = level - ALL_ELEMENTS_LEVEL;
  const round = Math.floor(n / ROUND);
  const cards = deck(round, version);
  if (round > 0) {
    // Cap element no es repeteix entre el darrer nivell d'una volta i el primer de la següent.
    const last = new Set(deck(round - 1, version).slice(-MAX_PER_LEVEL));
    for (let i = 0; i < MAX_PER_LEVEL; i++) {
      if (!last.has(cards[i]!)) continue;
      const j = cards.findIndex((c, k) => k >= MAX_PER_LEVEL && !last.has(c));
      [cards[i], cards[j]] = [cards[j]!, cards[i]!];
    }
  }
  const slot = n % ROUND;
  return cards.slice(slot * MAX_PER_LEVEL, slot * MAX_PER_LEVEL + MAX_PER_LEVEL);
}

/** El que pot entrar per dalt durant la partida en un nivell amb aquests elements. */
export function spawnExtras(ids: readonly ElementId[]): Partial<Record<SpawnKind, number>> | undefined {
  const out: Partial<Record<SpawnKind, number>> = {};
  for (const id of ids) Object.assign(out, ELEMENTS[id].spawn ?? {});
  return Object.keys(out).length ? out : undefined;
}

/**
 * L'objectiu de punts, en vegades el del nivell sense elements: els obstacles
 * fan fer menys punts i les peces que ajuden, més. Calibrat amb simulacions
 * (`calibratge.test.ts`, `docs/REMICRACK.md`).
 */
export const TARGET_EFFECT: Record<ElementId, number> = {
  bloc: 1,
  caixa: 1,
  caixa2: 1,
  gel: 1,
  cadena: 1,
  molsa: 0.9,
  teranyina: 1.15,
  compte: 1,
  tapada: 1,
  camaleo: 1,
  comodi: 2.1,
  bomba: 0.95,
  fletxa: 1,
  llamp: 1.05,
  numero: 1.05,
  pinzell: 1,
  remoli: 0.9,
  doble: 1,
  trucat: 1.3,
  ou: 1.3,
  daurada: 1.45,
  bruta: 1,
  mirall: 2.5,
  portal: 1,
  cinta: 1.6,
  font: 1.45,
  clepsidra: 1.3,
  gerro: 1.25,
  clau: 0.95,
  cofre: 1.3,
};

export function elementsFactor(ids: readonly ElementId[]): number {
  const f = ids.reduce((acc, id) => acc * TARGET_EFFECT[id], 1);
  return Math.min(2.5, Math.max(0.75, f));
}

/* ---------- Col·locació al tauler ---------- */

/** Una fitxa normal (sense res especial): on es pot posar un element. */
const plain = (grid: Grid, cells: Cells, { row, col }: Pos) => {
  const p = grid[row]![col];
  return p?.kind === 'tile' && !p.special && !p.guard && !p.hidden && !cells[row]![col];
};

/**
 * Posa els elements d'un nivell en un tauler ja fet (sense combinacions), a
 * l'atzar de la partida. `first`: és el nivell que introdueix l'element (en
 * posa el mínim). Torna fals si no hi caben.
 */
export function placeElements(grid: Grid, cells: Cells, mask: Mask, ids: readonly ElementId[], rng: Rng, numbers: number, intro: ElementId | null): boolean {
  const active: Pos[] = [];
  for (let row = 0; row < SIZE; row++) for (let col = 0; col < SIZE; col++) if (isActive(mask, { row, col })) active.push({ row, col });
  const pickInt = (n: number) => Math.floor(nextRandom(rng) * n);
  const free = (filter: (p: Pos) => boolean = () => true) => active.filter((p) => plain(grid, cells, p) && filter(p));
  const take = (list: Pos[]) => list.splice(pickInt(list.length), 1)[0];
  const many = (n: number, filter?: (p: Pos) => boolean) => {
    const list = free(filter);
    const out: Pos[] = [];
    for (let k = 0; k < n && list.length; k++) out.push(take(list)!);
    return out;
  };
  const tileAt = (p: Pos) => grid[p.row]![p.col] as TilePiece;
  const runBottom = (p: Pos) => !isActive(mask, { row: p.row + 1, col: p.col });
  const topHalf = (p: Pos) => p.row <= 2 && !runBottom(p);

  for (const id of ids) {
    const [min, max] = ELEMENTS[id].start;
    const count = id === intro ? min : min + pickInt(max - min + 1);
    switch (id) {
      case 'bloc':
      case 'molsa':
        for (const p of many(count, (q) => q.row >= 2)) grid[p.row]![p.col] = { id: `${id}-${p.row}-${p.col}-${rng.n++}`, kind: id };
        break;
      case 'caixa':
      case 'caixa2':
        for (const p of many(count)) grid[p.row]![p.col] = { id: `caixa-${p.row}-${p.col}-${rng.n++}`, kind: 'caixa', hp: id === 'caixa2' ? 2 : 1 };
        break;
      case 'ou':
        for (const p of many(count)) grid[p.row]![p.col] = elementPiece('ou', rng, numbers);
        break;
      case 'cofre':
        for (const p of many(count, (q) => q.row >= 2)) grid[p.row]![p.col] = { id: `cofre-${p.row}-${p.col}-${rng.n++}`, kind: 'cofre', hp: 3 };
        break;
      case 'gel':
      case 'cadena':
        for (const p of many(count)) grid[p.row]![p.col] = { ...tileAt(p), guard: id };
        break;
      case 'tapada':
        for (const p of many(count)) grid[p.row]![p.col] = { ...tileAt(p), hidden: true };
        break;
      case 'compte':
        for (const p of many(count, (q) => q.row >= 2)) grid[p.row]![p.col] = { ...tileAt(p), special: 'compte', count: 9 };
        break;
      case 'fletxa':
        for (const p of many(count)) grid[p.row]![p.col] = { ...tileAt(p), special: nextRandom(rng) < 0.5 ? 'fletxaH' : 'fletxaV' };
        break;
      case 'camaleo':
      case 'comodi':
      case 'bomba':
      case 'llamp':
      case 'numero':
      case 'pinzell':
      case 'remoli':
      case 'doble':
      case 'clepsidra':
        for (const p of many(count)) grid[p.row]![p.col] = { ...tileAt(p), special: id };
        break;
      case 'trucat':
        for (const p of many(count)) grid[p.row]![p.col] = { ...elementPiece('trucat', rng, numbers) };
        break;
      case 'gerro':
        for (const p of many(count, topHalf)) grid[p.row]![p.col] = { id: `gerro-${p.row}-${p.col}-${rng.n++}`, kind: 'gerro' };
        break;
      case 'clau': {
        // Els cadenats: un tros de fila seguit a la part de baix; la clau, a dalt.
        const rows = active.filter((p) => p.row >= 4 && !runBottom(p));
        let placed = false;
        for (let tries = 0; tries < 20 && !placed && rows.length; tries++) {
          const start = rows[pickInt(rows.length)]!;
          const cellsInRow = Array.from({ length: count }, (_, k) => ({ row: start.row, col: start.col + k }));
          if (!cellsInRow.every((q) => isActive(mask, q) && plain(grid, cells, q))) continue;
          for (const q of cellsInRow) grid[q.row]![q.col] = { id: `cadenat-${q.row}-${q.col}-${rng.n++}`, kind: 'cadenat' };
          const [key] = many(1, (q) => q.row <= 1 && q.col !== start.col);
          if (!key) return false;
          grid[key.row]![key.col] = { id: `clau-${key.row}-${key.col}-${rng.n++}`, kind: 'clau' };
          placed = true;
        }
        if (!placed) return false;
        break;
      }
      case 'daurada':
      case 'bruta':
      case 'teranyina':
      case 'font':
      case 'mirall':
        for (const p of many(count, id === 'teranyina' ? (q) => q.row >= 1 : undefined)) cells[p.row]![p.col] = { kind: id };
        break;
      case 'portal': {
        // Dos portals lluny l'un de l'altre.
        const list = free();
        const a = take(list);
        if (!a) return false;
        const far = list.filter((q) => Math.abs(q.row - a.row) + Math.abs(q.col - a.col) >= 5);
        const b = far[pickInt(far.length)];
        if (!b) return false;
        cells[a.row]![a.col] = { kind: 'portal' };
        cells[b.row]![b.col] = { kind: 'portal' };
        break;
      }
      case 'cinta': {
        // Una fila amb almenys 5 caselles actives seguides.
        const rows: number[] = [];
        for (let row = 1; row < SIZE - 1; row++) {
          let run = 0;
          let best = 0;
          for (let col = 0; col < SIZE; col++) {
            run = isActive(mask, { row, col }) ? run + 1 : 0;
            best = Math.max(best, run);
          }
          if (best >= 5) rows.push(row);
        }
        const row = rows[pickInt(rows.length)];
        if (row === undefined) return false;
        for (let col = 0; col < SIZE; col++) if (isActive(mask, { row, col })) cells[row]![col] = { kind: 'cinta' };
        break;
      }
    }
  }
  // Els elements no han de deixar cap combinació feta.
  return findMatches(grid).length === 0;
}
