import { saveLocal } from '../storage/progress';
/**
 * La partida del Tretigis desada a l'aparell. Si el mòbil tanca l'app (falta
 * de memòria, canvi d'app, una actualització), en tornar-hi es reprèn on era,
 * en pausa. Es desa cada vegada que una fitxa toca a baix i en amagar-se la
 * pàgina; s'esborra en acabar la partida o en començar-ne una de nova.
 */
import { COLORS, type Tile } from '@remigi/core';
import { COLS, MAX_NUMBER, ROWS, type Grid } from './tretigis';

export const GAME_KEY = 'remigi:tretigis:partida';

export interface SavedGame {
  grid: Grid;
  /** La fitxa que queia (si n'hi havia). */
  falling: { tile: Tile; row: number; col: number } | null;
  next: Tile;
  score: number;
  cleared: number;
  placed: number;
}

function isTile(value: unknown): value is Tile {
  if (!value || typeof value !== 'object') return false;
  const tile = value as Record<string, unknown>;
  if (typeof tile.id !== 'string') return false;
  if (tile.kind === 'joker') return tile.bombeta === undefined;
  if (tile.bombeta !== undefined) {
    return tile.kind === 'number' && tile.bombeta === true && tile.value === 0 &&
      (COLORS as readonly unknown[]).includes(tile.color);
  }
  return (
    tile.kind === 'number' &&
    (COLORS as readonly unknown[]).includes(tile.color) &&
    Number.isInteger(tile.value) &&
    (tile.value as number) >= 1 &&
    (tile.value as number) <= MAX_NUMBER
  );
}

const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

/** Llegeix una partida desada; si no n'hi ha o no és vàlida, `null`. */
export function parseGame(raw: unknown): SavedGame | null {
  if (!raw || typeof raw !== 'object') return null;
  const game = raw as Record<string, unknown>;
  const grid = game.grid;
  if (!Array.isArray(grid) || grid.length !== ROWS) return null;
  for (const row of grid) {
    if (!Array.isArray(row) || row.length !== COLS) return null;
    if (row.some((cell) => cell !== null && !isTile(cell))) return null;
  }
  if (!isTile(game.next) || !isCount(game.score) || !isCount(game.cleared) || !isCount(game.placed)) return null;
  let falling: SavedGame['falling'] = null;
  if (game.falling !== null && game.falling !== undefined) {
    const f = game.falling as Record<string, unknown>;
    if (!isTile(f.tile) || !isCount(f.row) || !isCount(f.col)) return null;
    if ((f.row as number) >= ROWS || (f.col as number) >= COLS) return null;
    if ((grid as Grid)[f.row as number]![f.col as number]) return null;
    falling = { tile: f.tile, row: f.row as number, col: f.col as number };
  }
  return {
    grid: grid as Grid,
    falling,
    next: game.next,
    score: game.score,
    cleared: game.cleared,
    placed: game.placed,
  };
}

export function loadGame(): SavedGame | null {
  try {
    const raw = localStorage.getItem(GAME_KEY);
    return raw ? parseGame(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveGame(game: SavedGame): void {
  try {
    saveLocal(GAME_KEY, game);
  } catch {
    // Sense espai: no es desa, però es pot continuar jugant.
  }
}

export function clearGame(): void {
  try {
    localStorage.removeItem(GAME_KEY);
  } catch {
    // Res a fer.
  }
}
