import {
  applyMove,
  createGame,
  type DifficultyKey,
  type GameState,
  type Meld,
  type Move,
  type Tile,
  type RemigiEngine,
} from '@remigi/core';
import { pickPersonas } from '../game/bots';
import type { TileMark } from '../components/TileView';
import { movedBoardTileIds } from '../game/missedChances';
import type { TurnAnalysis } from './commentary';

/**
 * El realitzador de Remigi TV: d'on surt cada torn. Una partida en directe la
 * juguen quatre bots ara mateix, amb el motor de sempre (vegeu docs/ENGINE.md);
 * una de l'historial es reprodueix amb `replayLog`. En tots dos casos, abans de
 * cada moviment el motor analitza què es podia fer, i això és el que permet
 * als comentaristes parlar d'omissions i de jugades curtes.
 */

/**
 * Sostre de nodes de l'anàlisi de cada torn. L'anàlisi corre al fil principal
 * mentre sona la veu: millor una anàlisi una mica més curta que no pas que la
 * pantalla s'encalli en una taula plena.
 */
export const TV_ANALYSIS_NODES = 40_000;

/** El que el motor hi veu abans del moviment del jugador que té el torn. */
export function analyzeTurn(engine: RemigiEngine, state: GameState): TurnAnalysis | null {
  if (state.status !== 'playing') return null;
  try {
    const best = engine.analyze(state, { playerIndex: state.currentPlayer, maxNodes: TV_ANALYSIS_NODES }).bestPlay;
    if (!best) return { bestTiles: 0, bestTileIds: [] };
    const onBoard = new Set(state.board.flat().map((tile) => tile.id));
    return {
      bestTiles: best.tilesUsed,
      bestTileIds: best.board.flat().map((tile) => tile.id).filter((id) => !onBoard.has(id)),
    };
  } catch {
    return null;
  }
}

/** Nivells barrejats perquè la partida tingui de tot: encerts i errades. */
const LIVE_LEVELS: readonly DifficultyKey[] = ['easy', 'medium', 'advanced', 'expert'];

/** Una partida nova de quatre bots, amb noms del planter i nivells barrejats. */
export function newLiveGame(random: () => number = Math.random): GameState {
  const personas = pickPersonas(4, random);
  const levels = [...LIVE_LEVELS].sort(() => random() - 0.5);
  return createGame({
    firstPlayer: Math.floor(random() * 4),
    players: personas.map((persona, i) => ({ name: persona.name, kind: 'ai' as const, aiLevel: levels[i] })),
  });
}

/** El moviment del bot que té el torn, en directe. */
export function liveMove(engine: RemigiEngine, state: GameState): Move {
  return engine.play(state, { playerIndex: state.currentPlayer }).move;
}

/** Fitxes que el moviment ha posat a la taula (per ressaltar-les). */
export function placedTileIds(before: GameState, after: GameState): Set<string> {
  const onBoard = new Set(before.board.flat().map((tile) => tile.id));
  return new Set(after.board.flat().map((tile) => tile.id).filter((id) => !onBoard.has(id)));
}

/** Seguretat de les partides en directe: si algun dia no s'acaba, es talla. */
export const LIVE_TURN_LIMIT = 400;

/** Aplica el moviment; si el motor el rebutja (no hauria de passar), el bot roba. */
export function safeApply(state: GameState, move: Move): GameState {
  try {
    return applyMove(state, move);
  } catch {
    return applyMove(state, { type: 'draw' });
  }
}

/* ---------- Com es veu cada torn ---------- */

function meldKey(meld: Meld): string {
  return meld
    .map((tile) => tile.id)
    .sort()
    .join('|');
}

/**
 * Les taules intermèdies d'una jugada, perquè es vegi pas a pas: primer les
 * jugades que no canvien i, una a una, les noves o refetes. Mentre una jugada
 * nova encara no hi és, les fitxes de la taula que se'n duu es queden on eren
 * (les restes de les jugades desfetes, al final), com quan es remena una taula
 * de debò. L'última taula és sempre la definitiva.
 */
export function revealSteps(before: readonly Meld[], after: readonly Meld[]): Meld[][] {
  const beforeKeys = new Set(before.map(meldKey));
  const changed = after.map((meld) => !beforeKeys.has(meldKey(meld)));
  const changedIndexes = changed.flatMap((isChanged, index) => (isChanged ? [index] : []));
  const afterKeys = new Set(after.map(meldKey));
  const broken = before.filter((meld) => !afterKeys.has(meldKey(meld)));
  const steps: Meld[][] = [];
  for (let shown = 1; shown <= changedIndexes.length; shown++) {
    const revealed = new Set(changedIndexes.slice(0, shown));
    const board = after.filter((_, index) => !changed[index] || revealed.has(index));
    const used = new Set(board.flat().map((tile) => tile.id));
    const remnants = broken
      .map((meld) => meld.filter((tile) => !used.has(tile.id)))
      .filter((meld) => meld.length > 0);
    steps.push([...board, ...remnants]);
  }
  if (steps.length === 0) steps.push([...after]);
  return steps;
}

/** Les fitxes que encara són al faristol quan la taula es veu així. */
export function rackDuring(rack: readonly Tile[], board: readonly Meld[]): Tile[] {
  const onBoard = new Set(board.flat().map((tile) => tile.id));
  return rack.filter((tile) => !onBoard.has(tile.id));
}

/** Marques de la jugada: turquesa, del faristol; daurat, recol·locades de la taula. */
export function playMarks(before: GameState, board: readonly Meld[]): Map<string, TileMark> {
  const rackIds = new Set(before.players[before.currentPlayer].rack.map((tile) => tile.id));
  const marks = new Map<string, TileMark>();
  for (const id of board.flat().map((tile) => tile.id)) if (rackIds.has(id)) marks.set(id, 'played');
  for (const id of movedBoardTileIds(before.board, [...board])) marks.set(id, 'moved');
  return marks;
}

/** Les durades de cada fase d'un torn, en mil·lisegons. */
export interface TurnTiming {
  /** Sense jugada: el faristol ordenat per números, i després per colors. */
  sortNumbers: number;
  sortColors: number;
  /** Fitxa robada, abans del canvi de torn. */
  drawn: number;
  /** Amb jugada: les fitxes triades al faristol, abans de baixar-les. */
  prepare: number;
  /** Cada jugada nova que apareix a la taula. */
  reveal: number;
  /** Temps mínim que es veu la taula final de la jugada. */
  hold: number;
}

export function turnTiming(speed: 1 | 2): TurnTiming {
  const base: TurnTiming = { sortNumbers: 700, sortColors: 700, drawn: 600, prepare: 1600, reveal: 1100, hold: 2600 };
  if (speed === 1) return base;
  return { sortNumbers: 350, sortColors: 350, drawn: 300, prepare: 800, reveal: 550, hold: 1200 };
}
