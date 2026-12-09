/**
 * El faristol: com al Remigi, cada jugador té unes quantes fitxes seves. A
 * cada jugada es pot triar entre intercanviar dues fitxes del tauler (com
 * sempre) o baixar una fitxa del faristol sobre una del tauler. La fitxa
 * baixada ha de fer un trio o una escala; la del tauler va al seu lloc del
 * faristol (un intercanvi: el faristol sempre té les mateixes fitxes). Com
 * per obrir al Remigi, la primera vegada cal sortir amb 30: el que s'esborra
 * d'entrada ha de sumar 30 o més. Després n'hi ha prou que faci combinació.
 * Cada baixada gasta un moviment i n'hi ha un nombre limitat per nivell.
 */
import type { TileColor } from '@remigi/core';
import { OPENING_VALUE, pieceValue } from './objectius';
import {
  canSwap,
  capHourglass,
  clearSet,
  cloneGrid,
  createRng,
  findMatches,
  isActive,
  isFixed,
  nextRandom,
  resolve,
  type Cells,
  type ClearStep,
  type Grid,
  type Mask,
  type MoveResult,
  type Piece,
  type Pos,
  type Rng,
  type Spawn,
  type TilePiece,
} from './remicrack';

/** Quantes fitxes té el faristol (sempre plenes). */
export const RACK_SIZE = 3;
/** Quantes vegades es pot baixar del faristol en un nivell. */
export const RACK_USES = 3;
/** El nivell on s'estrena el faristol. */
export const RACK_FROM = 9;

export interface Rack {
  tiles: TilePiece[];
  /** Ja s'ha sortit amb 30: ara n'hi ha prou que la fitxa faci combinació. */
  opened: boolean;
  /** Les baixades que queden en aquest nivell. */
  usesLeft: number;
}

export const hasRack = (level: number) => level >= RACK_FROM;

const COLORS: readonly TileColor[] = ['red', 'blue', 'black', 'orange'];

/**
 * Les fitxes del faristol en començar: tres colors diferents i números a
 * l'atzar (mai tres d'iguals). Amb un atzar propi, perquè el tauler sigui el
 * mateix amb faristol o sense.
 */
export function dealRack(seed: number, numbers: number): Rack {
  const rng = createRng((seed ^ 0x5f3759df) >>> 0);
  const colors = [...COLORS];
  const tiles: TilePiece[] = [];
  for (let i = 0; i < RACK_SIZE; i++) {
    const [color] = colors.splice(Math.floor(nextRandom(rng) * colors.length), 1);
    tiles.push({ id: `f${i}`, kind: 'tile', color: color!, value: 1 + Math.floor(nextRandom(rng) * numbers) });
  }
  return { tiles, opened: false, usesLeft: RACK_USES };
}

/** Es pot substituir aquesta peça amb una del faristol: una fitxa normal que es pugui moure, o un comodí. */
export function canReplace(p: Piece | null | undefined, cell?: Cells[number][number]): p is TilePiece {
  if (!p || p.kind !== 'tile' || p.guard || p.hidden || isFixed(p, cell) || !canSwap(p, cell)) return false;
  return !p.special || p.special === 'comodi';
}

/** El tauler amb la fitxa del faristol posada a `at`. */
function placed(grid: Grid, at: Pos, tile: TilePiece): Grid {
  const next = cloneGrid(grid);
  next[at.row]![at.col] = tile;
  return next;
}

export interface Placement {
  /** Fa trio o escala amb la fitxa posada. */
  combines: boolean;
  /** El que suma el que s'esborra d'entrada (les línies i els daus, sense la cadena). */
  value: number;
  /** Les línies que s'esborren d'entrada. */
  lines: number;
}

/**
 * Què faria baixar `tile` a `at`: si combina i què suma d'entrada (per a la
 * sortida de 30 i per a la insígnia de la previsualització). El primer pas
 * no depèn de l'atzar: es pot saber abans de jugar.
 */
export function rackPlacement(grid: Grid, at: Pos, tile: TilePiece, mask?: Mask, cells?: Cells): Placement | null {
  if (!isActive(mask, at) || !canReplace(grid[at.row]?.[at.col], cells?.[at.row]?.[at.col])) return null;
  const next = placed(grid, at, tile);
  const matches = findMatches(next);
  if (!matches.some((m) => m.cells.some((q) => q.row === at.row && q.col === at.col))) return { combines: false, value: 0, lines: 0 };
  const clear = clearSet(next, matches, cells);
  const value = clear.removed.reduce((sum, q) => {
    const p = next[q.row]![q.col];
    return p ? sum + pieceValue(p) : sum;
  }, 0);
  return { combines: true, value, lines: clear.lines.length };
}

/** Es pot baixar aquí: combina i, si encara no s'ha sortit, suma 30 o més. */
export const placementOk = (p: Placement | null, opened: boolean): boolean => Boolean(p?.combines && (opened || p.value >= OPENING_VALUE));

/** Les caselles on es pot baixar una fitxa del faristol, amb el que sumaria cada una. */
export function rackTargets(grid: Grid, tile: TilePiece, mask?: Mask, cells?: Cells): { pos: Pos; placement: Placement }[] {
  const out: { pos: Pos; placement: Placement }[] = [];
  for (let row = 0; row < grid.length; row++)
    for (let col = 0; col < grid.length; col++) {
      const placement = rackPlacement(grid, { row, col }, tile, mask, cells);
      if (placement?.combines) out.push({ pos: { row, col }, placement });
    }
  return out;
}

export interface RackResult extends MoveResult {
  /** El tauler amb la fitxa posada, abans que esclati res. */
  placed: Grid;
  /** La fitxa del tauler que va al faristol. */
  replaced: TilePiece | null;
  placement: Placement | null;
}

/**
 * Baixa una fitxa del faristol: la posa a `at`, la del tauler va al faristol
 * i es resol com una jugada (amb la cadena i els efectes de final de
 * moviment: gasta un moviment). No s'hi val si no combina o, sense haver
 * sortit, si no arriba a 30.
 */
export function placeFromRack(grid: Grid, at: Pos, tile: TilePiece, rng: Rng, spawn: Spawn, opened: boolean): RackResult {
  const placement = rackPlacement(grid, at, tile, spawn.mask, spawn.cells);
  const refused: RackResult = { steps: [], grid, cells: spawn.cells, points: 0, moves: 0, used: false, placed: grid, replaced: null, placement };
  if (!placementOk(placement, opened)) return refused;
  const replaced = grid[at.row]![at.col] as TilePiece;
  const next = placed(grid, at, tile);
  const cells = spawn.cells ? spawn.cells.map((row) => row.map((c) => (c ? { ...c } : c))) : undefined;
  const steps: ClearStep[] = [];
  const ctx = { spawn: { ...spawn, cells }, cells, moss: false, ended: false };
  const current = resolve(next, rng, ctx.spawn, 1, steps, [], ctx);
  return {
    steps,
    grid: current,
    cells,
    points: steps.reduce((sum, s) => sum + s.points, 0),
    moves: capHourglass(steps),
    used: true,
    placed: next,
    replaced,
    placement,
  };
}

/** La fitxa del tauler que entra al faristol: amb un identificador nou, sense el que només val al tauler. */
export function toRack(p: TilePiece, slot: number, n: number): TilePiece {
  return { id: `f${slot}-${n}`, kind: 'tile', color: p.color, value: p.value, ...(p.special === 'comodi' ? { special: 'comodi' as const } : {}) };
}

/** Llegeix un faristol desat (o res, si no és vàlid). */
export function parseRack(raw: unknown, numbers: number): Rack | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.tiles) || r.tiles.length !== RACK_SIZE || typeof r.opened !== 'boolean') return null;
  if (!Number.isInteger(r.usesLeft) || (r.usesLeft as number) < 0 || (r.usesLeft as number) > RACK_USES) return null;
  const tiles: TilePiece[] = [];
  for (const [i, t] of (r.tiles as unknown[]).entries()) {
    const o = t as Record<string, unknown> | null;
    if (!o || !COLORS.includes(o.color as TileColor) || !Number.isInteger(o.value) || (o.value as number) < 1 || (o.value as number) > numbers) return null;
    tiles.push({
      id: typeof o.id === 'string' && o.id.length <= 20 ? o.id : `f${i}`,
      kind: 'tile',
      color: o.color as TileColor,
      value: o.value as number,
      ...(o.special === 'comodi' ? { special: 'comodi' as const } : {}),
    });
  }
  return { tiles, opened: r.opened, usesLeft: r.usesLeft as number };
}
