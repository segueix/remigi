/**
 * Els objectius dels nivells del RemiCrack, amb el llenguatge del Remigi (el
 * rummy de fitxes): a més de fer punts, molts nivells demanen una cosa
 * concreta. Passar el nivell és complir l'objectiu (★); les ★★ i ★★★ són de
 * punts. Sense objectiu, com sempre: ★ en arribar als punts.
 *
 * - **Trios** i **escales**: les dues jugades del Remigi (un trio és un grup:
 *   el mateix número de colors diferents; una escala, números seguits del
 *   mateix color).
 * - **Baixa fitxes d'un color**: al Remigi, «baixar» és posar fitxes a la
 *   taula. Compten totes les fitxes d'aquell color que desapareixen.
 * - **Sortides de 30**: al Remigi, per obrir la partida cal baixar 30 punts
 *   d'una tirada. Aquí, una jugada que d'entrada (sense la cadena) esborra
 *   fitxes que sumen 30 o més (els números de les fitxes i els daus).
 * - **Comodins**: recupera els comodins (el joker del Remigi) fent-los servir
 *   en una combinació. Només als nivells amb comodins.
 * - **Rajoles** (neteja la taula) i **gerros** (fes-los baixar): els elements
 *   del nivell que ja hi eren, ara obligatoris.
 *
 * El progrés es compta pas a pas a partir de les peces que desapareixen
 * (`stepProgress`), igual a la pantalla que als jugadors automàtics.
 * Calibratge: `docs/REMICRACK.md` › «Objectius dels nivells».
 */
import { levelElements, type ElementId } from './elements';
import { levelLayout, type Family } from './nivells';
import type { TileColor } from '@remigi/core';
import { BULB_VALUE, createRng, isBulb, nextRandom, type Cells, type ClearStep, type Grid, type Piece } from './remicrack';

export type ObjectiveKind = 'trios' | 'escales' | 'color' | 'sortida' | 'comodins' | 'rajoles' | 'gerros';

export interface Objective {
  kind: ObjectiveKind;
  /** Quantes en cal fer. */
  amount: number;
  /** El color de les fitxes que cal baixar (només `color`). */
  color?: TileColor;
}

const KINDS: readonly ObjectiveKind[] = ['trios', 'escales', 'color', 'sortida', 'comodins', 'rajoles', 'gerros'];
const TILE_COLORS: readonly TileColor[] = ['red', 'blue', 'black', 'orange'];

/** Llegeix un objectiu desat (o res, si no és vàlid). */
export function parseObjective(raw: unknown): Objective | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (!KINDS.includes(o.kind as ObjectiveKind) || !Number.isInteger(o.amount) || (o.amount as number) < 1 || (o.amount as number) > 999) return null;
  if (o.kind === 'color') return TILE_COLORS.includes(o.color as TileColor) ? { kind: 'color', amount: o.amount as number, color: o.color as TileColor } : null;
  return { kind: o.kind as ObjectiveKind, amount: o.amount as number };
}

/** Els punts d'una sortida, com al Remigi. */
export const OPENING_VALUE = 30;

export const COLOR_NAMES: Record<TileColor, { one: string; many: string }> = {
  red: { one: 'vermella', many: 'vermelles' },
  blue: { one: 'blava', many: 'blaves' },
  black: { one: 'negra', many: 'negres' },
  orange: { one: 'groga', many: 'grogues' },
};

/** El nom curt (per al marcador), l'ordre (per a l'entrada) i com es fa (per a l'ajuda). */
export const OBJECTIVE_INFO: Record<ObjectiveKind, { unit: (n: number) => string; order: string; how: string }> = {
  trios: {
    unit: (n) => (n === 1 ? 'trio' : 'trios'),
    order: 'Fes',
    how: 'Un trio és el mateix número en colors diferents, com un grup del Remigi. Compten també els de les reaccions en cadena.',
  },
  escales: {
    unit: (n) => (n === 1 ? 'escala' : 'escales'),
    order: 'Fes',
    how: 'Una escala són números seguits del mateix color, com al Remigi. Compten també les de les reaccions en cadena.',
  },
  color: {
    unit: (n) => (n === 1 ? 'fitxa' : 'fitxes'),
    order: 'Baixa',
    how: 'Compta cada fitxa d’aquest color que desaparegui del tauler, per la jugada, per la cadena o per un raig.',
  },
  sortida: {
    unit: (n) => (n === 1 ? 'sortida de 30' : 'sortides de 30'),
    order: 'Fes',
    how: 'Com per obrir al Remigi: una jugada que d’entrada (sense la cadena) esborri fitxes que sumin 30 o més. Les dobles i els daus hi ajuden.',
  },
  comodins: {
    unit: (n) => (n === 1 ? 'comodí' : 'comodins'),
    order: 'Recupera',
    how: 'Fes servir els comodins en un trio o una escala: com el joker del Remigi, valen per qualsevol fitxa.',
  },
  rajoles: {
    unit: (n) => (n === 1 ? 'rajola bruta' : 'rajoles brutes'),
    order: 'Neteja',
    how: 'Neteja la taula: cada rajola bruta es neteja esborrant la peça que hi ha a sobre.',
  },
  gerros: {
    unit: (n) => (n === 1 ? 'gerro' : 'gerros'),
    order: 'Baixa',
    how: 'Fes baixar els gerros fins a baix de tot: surten sols.',
  },
};

/** «Fes 8 trios», «Baixa 20 fitxes grogues». */
export function objectiveText(o: Objective, amount = o.amount): string {
  const info = OBJECTIVE_INFO[o.kind];
  const color = o.kind === 'color' && o.color ? ` ${amount === 1 ? COLOR_NAMES[o.color].one : COLOR_NAMES[o.color].many}` : '';
  return `${info.order} ${amount} ${info.unit(amount)}${color}`;
}

/** El que falta: «2 trios», «5 fitxes grogues». */
export function missingText(o: Objective, missing: number): string {
  return objectiveText(o, missing).replace(/^\S+ /, '');
}

/* ---------- Recompte ---------- */

/** El valor d'una peça per a la sortida: el número de la fitxa (la bombeta, 1), la cara del dau. */
export const pieceValue = (p: Piece): number =>
  p.kind === 'tile' ? (isBulb(p) ? BULB_VALUE : p.value) : p.kind === 'die' ? p.face : 0;

/** Les peces que hi havia abans d'un pas i ja no hi són després (les que es mouen o cauen conserven l'identificador). */
export function removedPieces(before: Grid, after: Grid): Piece[] {
  const kept = new Set<string>();
  for (const row of after) for (const p of row) if (p) kept.add(p.id);
  const out: Piece[] = [];
  for (const row of before) for (const p of row) if (p && !kept.has(p.id)) out.push(p);
  return out;
}

const countDirty = (cells: Cells | undefined) => (cells ? cells.reduce((n, row) => n + row.filter((c) => c?.kind === 'bruta').length, 0) : 0);

/**
 * Quant avança un objectiu en un pas d'una jugada (o d'una ajuda). `before`:
 * el tauler just abans del pas (el de la jugada, per al primer; el del pas
 * anterior, per als altres). `first`: és el primer pas d'una jugada (per a
 * les sortides). Els efectes de final de moviment (la font que fa un dau, el
 * compte enrere) no compten.
 */
export function stepProgress(o: Objective, step: ClearStep, before: Grid, beforeCells: Cells | undefined, first: boolean): number {
  if (step.kind === 'event' && !step.events?.includes('martell')) return 0;
  switch (o.kind) {
    case 'trios':
      return step.melds?.trio ?? 0;
    case 'escales':
      return step.melds?.escala ?? 0;
    case 'rajoles':
      return Math.max(0, countDirty(beforeCells) - countDirty(step.cells ?? beforeCells));
    case 'sortida': {
      if (!first || (step.kind !== 'match' && step.kind !== 'dice')) return 0;
      const value = removedPieces(before, step.grid).reduce((sum, p) => sum + pieceValue(p), 0);
      return value >= OPENING_VALUE ? 1 : 0;
    }
    default: {
      const gone = removedPieces(before, step.grid);
      if (o.kind === 'color') return gone.filter((p) => p.kind === 'tile' && p.color === o.color).length;
      if (o.kind === 'comodins') return gone.filter((p) => p.kind === 'tile' && p.special === 'comodi').length;
      return gone.filter((p) => p.kind === 'gerro').length;
    }
  }
}

/** El progrés de cada pas d'una jugada (en ordre), a partir del tauler i les caselles d'abans de jugar. */
export function moveProgress(o: Objective, steps: readonly ClearStep[], before: Grid, beforeCells: Cells | undefined, isMove = true): number[] {
  let grid = before;
  let cells = beforeCells;
  return steps.map((step, i) => {
    const n = stepProgress(o, step, grid, cells, isMove && i === 0);
    grid = step.grid;
    cells = step.cells ?? cells;
    return n;
  });
}

/* ---------- Estrelles ---------- */

/**
 * Les estrelles d'un nivell amb objectiu: cap fins que es compleix; llavors,
 * ★, i ★★ i ★★★ segons els punts (els llindars de sempre). Sense objectiu,
 * les de punts (`starsFor`).
 */
export function starsWithObjective(pointsStars: number, objective: Objective | null | undefined, done: number): number {
  if (!objective) return pointsStars;
  return done >= objective.amount ? Math.max(1, pointsStars) : 0;
}

/* ---------- Quins nivells en porten ---------- */

/** On s'estrena cada objectiu (cap d'aquests nivells no estrena cap element: `elements.ts`, 4, 7, 10…). */
export const OBJECTIVE_DEBUT: Record<'trios' | 'escales' | 'color' | 'sortida', number> = { trios: 3, escales: 5, color: 8, sortida: 11 };
/** Els objectius dels elements, a partir de quin nivell (després que l'element s'hagi estrenat). */
const ELEMENT_OBJECTIVE: readonly { kind: ObjectiveKind; element: ElementId; from: number }[] = [
  { kind: 'comodins', element: 'comodi', from: 14 },
  { kind: 'gerros', element: 'gerro', from: 41 },
  { kind: 'rajoles', element: 'bruta', from: 56 },
];
type RummyKind = 'trios' | 'escales' | 'color' | 'sortida';
const RUMMY: readonly RummyKind[] = ['trios', 'escales', 'color', 'sortida'];
const COLORS: readonly TileColor[] = ['red', 'blue', 'black', 'orange'];

function objectiveRng(level: number): ReturnType<typeof createRng> {
  let h = Math.imul(level ^ 0x2545f491, 0x9e3779b1) ^ 0x6a09e667;
  h ^= h >>> 15;
  return createRng(h >>> 0);
}

/**
 * Té objectiu el nivell? Els dos primers no (s'aprèn a jugar); a cada tanda de
 * sis, el primer i el de descans (múltiples de 6) són de punts, i la resta en
 * porten: dos de cada tres.
 */
export function hasObjective(level: number): boolean {
  if (level < OBJECTIVE_DEBUT.trios) return false;
  const k = level % 6;
  return k !== 0 && k !== 1;
}

/**
 * L'objectiu d'un nivell (sense la quantitat): reproduïble a partir del
 * número de nivell i dels seus elements. El nivell on s'estrena un tipus el
 * porta; després, si el nivell té comodins, gerros o rajoles, sovint el seu;
 * si no, un del Remigi a l'atzar, mai el mateix que el nivell anterior.
 */
export function objectiveKindFor(level: number, elements: readonly ElementId[], family: Family): { kind: ObjectiveKind; color?: TileColor } | null {
  if (!hasObjective(level)) return null;
  const rng = objectiveRng(level);
  const color = () => COLORS[Math.floor(nextRandom(rng) * COLORS.length)]!;
  for (const [kind, at] of Object.entries(OBJECTIVE_DEBUT) as [RummyKind, number][])
    if (level === at && opensWell(kind, family)) return kind === 'color' ? { kind, color: color() } : { kind };
  const own = ELEMENT_OBJECTIVE.filter((e) => level >= e.from && elements.includes(e.element));
  if (own.length && nextRandom(rng) < 0.6) return { kind: own[Math.floor(nextRandom(rng) * own.length)]!.kind };
  const open = RUMMY.filter((k) => level >= OBJECTIVE_DEBUT[k] && opensWell(k, family));
  // El nivell anterior (amb els seus elements): una cadena curta, perquè cada sis nivells n'hi ha dos sense objectiu.
  const previous = objectiveKindFor(level - 1, levelElements(level - 1), levelLayout(level - 1).family)?.kind ?? null;
  const options = open.length > 1 ? open.filter((k) => k !== previous) : open;
  const kind = options[Math.floor(nextRandom(rng) * options.length)]!;
  return kind === 'color' ? { kind, color: color() } : { kind };
}

const rateOf = (kind: RummyKind, family: Family) => OBJECTIVE_RATE[kind][family] ?? NEW_FAMILY_RATE[kind];
const opensWell = (kind: RummyKind, family: Family) => kind !== 'sortida' || rateOf('sortida', family) >= MIN_OPENING_RATE;

/* ---------- Quantitat ---------- */

/**
 * Quantes en fa de mitjana per moviment el jugador automàtic que tria a l'atzar
 * entre les jugades que combinen (el mateix que dona els punts de l'objectiu),
 * a cada forma, amb l'ajuda del grau 12 (simulació: `docs/REMICRACK.md`). El
 * color és per a un sol color.
 */
export const OBJECTIVE_RATE: Record<RummyKind, Partial<Record<Family, number>>> = {
  trios: { arc: 1.74, cercle: 1.66, copa: 1.52, creu: 1.76, embut: 1.69, escaire: 1.32, escala: 1.28, finestres: 1.39, marc: 1.3, octagon: 1.8, piramide: 1.45, pont: 1.62, quadrat: 1.72, rectangle: 1.54, rellotge: 1.64, rombe: 1.52, te: 1.6, ziga: 1.28 },
  escales: { arc: 0.35, cercle: 0.36, copa: 0.31, creu: 0.35, embut: 0.33, escaire: 0.28, escala: 0.26, finestres: 0.34, marc: 0.28, octagon: 0.39, piramide: 0.28, pont: 0.3, quadrat: 0.33, rectangle: 0.32, rellotge: 0.33, rombe: 0.33, te: 0.33, ziga: 0.26 },
  color: { arc: 4.99, cercle: 4.47, copa: 4.39, creu: 4.58, embut: 4.26, escaire: 3.14, escala: 2.07, finestres: 4.18, marc: 3.8, octagon: 5.36, piramide: 3.53, pont: 4.55, quadrat: 5.52, rectangle: 3.95, rellotge: 4.51, rombe: 3.57, te: 4.06, ziga: 2.51 },
  sortida: { arc: 0.24, cercle: 0.24, copa: 0.26, creu: 0.24, embut: 0.18, escaire: 0.19, escala: 0.04, finestres: 0.26, marc: 0.24, octagon: 0.25, piramide: 0.19, pont: 0.25, quadrat: 0.33, rectangle: 0.18, rellotge: 0.25, rombe: 0.17, te: 0.2, ziga: 0.08 },
};
/** Una forma nova que encara no s'ha mesurat. */
const NEW_FAMILY_RATE: Record<RummyKind, number> = { trios: 1.5, escales: 0.3, color: 4, sortida: 0.2 };
/**
 * Per Nadal, les bombetes surten en lloc dels daus: fan de comodí del seu
 * color (més trios i escales) però valen 1 i no fan el raig dels daus (moltes
 * menys sortides de 30).
 */
export const CHRISTMAS_RATE: Record<RummyKind, number> = { trios: 1.22, escales: 1.11, color: 1.08, sortida: 0.46 };
/** Les sortides de 30 només a les formes on surten prou (a l'escala i la ziga-zaga gairebé mai). */
export const MIN_OPENING_RATE = 0.15;

export interface AmountOptions {
  kind: ObjectiveKind;
  family: Family;
  moves: number;
  /**
   * La fracció del que fa el jugador automàtic a l'atzar que cal fer: la dels
   * punts (`targetShare`, del 50 % al 90 %), amb el ritme i els intents fallats,
   * per `OBJECTIVE_SHARE`.
   */
  share: number;
  /** Les peces o caselles que hi ha al tauler (comodins, gerros, rajoles). */
  present: number;
  /** És Nadal (bombetes en lloc dels daus). */
  christmas?: boolean;
}

/** Quantes en cal fer. Comodins, gerros i rajoles: tots els del tauler (els comodins, com a molt 3). */
export function objectiveAmount({ kind, family, moves, share, present, christmas }: AmountOptions): number {
  if (kind === 'gerros' || kind === 'rajoles') return Math.max(1, present);
  if (kind === 'comodins') return Math.max(1, Math.min(3, present));
  const rate = rateOf(kind, family) * (christmas ? CHRISTMAS_RATE[kind] : 1);
  const min = kind === 'sortida' ? 1 : kind === 'color' ? 6 : 2;
  return Math.max(min, Math.round(rate * moves * share));
}

/**
 * La part del que fa el jugador automàtic que es demana d'objectiu, sobre la
 * dels punts: els comptes petits (5 escales, 2 sortides) varien molt més que
 * els punts d'una partida a l'altra, i se'n demana menys (simulació:
 * `docs/REMICRACK.md`).
 */
export const OBJECTIVE_SHARE: Record<RummyKind, number> = { trios: 0.85, color: 0.85, escales: 0.6, sortida: 0.7 };
/** Als nivells amb objectiu, els punts de les ★★ i ★★★ són una mica més baixos: els moviments també van a l'objectiu. */
export const OBJECTIVE_POINTS = 0.9;

export interface LevelObjectiveOptions {
  level: number;
  family: Family;
  elements: readonly ElementId[];
  grid: Grid;
  cells: Cells | undefined;
  moves: number;
  /** La fracció dels punts del grau (`targetShare`), amb el ritme i els intents fallats. */
  share: number;
}

/**
 * L'objectiu d'una partida, amb el tauler ja fet: el tipus del nivell i la
 * quantitat. Si el tauler no té les peces de l'objectiu d'un element (no hi
 * han cabut), un de trios.
 */
export function levelObjective(o: LevelObjectiveOptions): Objective | null {
  const pick = objectiveKindFor(o.level, o.elements, o.family);
  if (!pick) return null;
  let { kind } = pick;
  let present = presentFor(kind, o.grid, o.cells);
  if ((kind === 'gerros' || kind === 'rajoles' || kind === 'comodins') && present === 0) {
    kind = 'trios';
    present = 0;
  }
  // Les bombetes de Nadal i les llufes de gener fan el mateix.
  const christmas = o.elements.includes('bombeta') || o.elements.includes('llufa') || o.elements.includes('confeti');
  const share = o.share * (kind in OBJECTIVE_SHARE ? OBJECTIVE_SHARE[kind as RummyKind] : 1);
  const amount = objectiveAmount({ kind, family: o.family, moves: o.moves, share, present, christmas });
  return { kind, amount, ...(kind === 'color' && pick.color ? { color: pick.color } : {}) };
}

/** Les peces o caselles d'un objectiu que hi ha al tauler en començar. */
export function presentFor(kind: ObjectiveKind, grid: Grid, cells: Cells | undefined): number {
  if (kind === 'rajoles') return countDirty(cells);
  let n = 0;
  for (const row of grid)
    for (const p of row) {
      if (kind === 'gerros' && p?.kind === 'gerro') n++;
      if (kind === 'comodins' && p?.kind === 'tile' && p.special === 'comodi') n++;
    }
  return n;
}
