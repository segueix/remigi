import { isJoker, type GameState, type Meld, type Move, type PlayCandidate, type Tile } from '@remigi/core';

/**
 * El criteri per jutjar un torn, compartit pels comentaris d'en Grau
 * (`commentary.ts`) i la precisió de les partides (`accuracy.ts`):
 * - **jugada oblidada**: roba o passa havent-hi jugada;
 * - **jugada curta**: el motor en baixava com a mínim `SHORT_PLAY_MARGIN`
 *   fitxes més (sense comptar jokers, perquè guardar-ne un és una decisió).
 *
 * Els torns sense cap jugada possible no compten: robar llavors no és cap
 * encert ni cap error. La jugada que guanya la partida és sempre un encert.
 */

/** Diferència mínima de fitxes perquè una jugada curta compti com a error. */
export const SHORT_PLAY_MARGIN = 2;

export interface TurnVerdict {
  /** Hi havia alguna jugada possible: el torn compta. */
  decision: boolean;
  /** S'ha deixat una jugada (oblidada) o n'ha fet una de clarament curta. */
  error: boolean;
  /** Tipus d'error, per als comentaris. */
  kind: 'oblidada' | 'curta' | null;
}

/** Fitxes de la taula `after` que no eren a `before`: les que han baixat del faristol. */
function newTiles(before: readonly Meld[], after: readonly Meld[]): Tile[] {
  const old = new Set(before.flat().map((tile) => tile.id));
  return after.flat().filter((tile) => !old.has(tile.id));
}

const nonJokers = (tiles: readonly Tile[]) => tiles.filter((tile) => !isJoker(tile)).length;

/** Com ha anat un torn, comparant-lo amb la millor jugada del motor (`best`, a l'estat d'abans). */
export function judgeTurn(before: GameState, after: GameState, move: Move, best: PlayCandidate | null): TurnVerdict {
  if (!best) return { decision: false, error: false, kind: null };
  if (move.type === 'draw') return { decision: true, error: true, kind: 'oblidada' };
  if (after.status === 'finished') return { decision: true, error: false, kind: null };
  const played = newTiles(before.board, after.board);
  const bestTiles = newTiles(before.board, best.board);
  const short = nonJokers(bestTiles) - nonJokers(played) >= SHORT_PLAY_MARGIN;
  return { decision: true, error: short, kind: short ? 'curta' : null };
}

/** El percentatge de precisió (0–100, enter). Sense cap decisió, 100. */
export function accuracyPercent(decisions: number, errors: number): number {
  if (decisions <= 0) return 100;
  return Math.round((100 * (decisions - errors)) / decisions);
}

