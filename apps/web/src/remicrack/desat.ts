/**
 * El que RemiCrack desa a l'aparell: el progrés (nivell, grau de dificultat,
 * millor puntuació) i la partida a mitges, per reprendre-la si l'app es tanca.
 */
import { COLORS } from '@remigi/core';
import { MAX_NUMBER, SIZE, type Grid, type Piece, type Rng } from './remicrack';
import { START_PROGRESS, type Progress } from './dificultat';

export const PROGRESS_KEY = 'remigi:remicrack';
export const GAME_KEY = 'remigi:remicrack:partida';

export function readProgress(): Progress {
  try {
    const raw = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? 'null') as Partial<Progress> | null;
    if (!raw) return START_PROGRESS;
    const num = (v: unknown, min: number, fallback: number) => (typeof v === 'number' && Number.isFinite(v) && v >= min ? v : fallback);
    return {
      step: num(raw.step, 0, 0),
      fails: Math.floor(num(raw.fails, 0, 0)),
      level: Math.floor(num(raw.level, 1, 1)),
      best: Math.floor(num(raw.best, 0, 0)),
    };
  } catch {
    return START_PROGRESS;
  }
}

export function saveProgress(progress: Progress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Sense espai: es continua jugant.
  }
}

export interface SavedGame {
  grid: Grid;
  rng: Rng;
  score: number;
  movesLeft: number;
  target: number;
  moves: number;
  help: number;
  /** Pistes que queden en aquest nivell. */
  hintsLeft: number;
  stats: GameStats;
}

/** Les dades de la partida que es mostren al voltant del tauler. */
export interface GameStats {
  /** Línies (files i columnes) esborrades. */
  lines: number;
  /** Daus que han esclatat. */
  dice: number;
  /** La cadena més llarga (×2, ×3…). */
  maxChain: number;
  /** Els punts de la millor jugada. */
  bestMove: number;
  /** Peces eliminades. */
  pieces: number;
}

export const NO_STATS: GameStats = { lines: 0, dice: 0, maxChain: 0, bestMove: 0, pieces: 0 };

function parseStats(raw: unknown): GameStats {
  const s = (raw ?? {}) as Record<string, unknown>;
  const n = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);
  return { lines: n(s.lines), dice: n(s.dice), maxChain: n(s.maxChain), bestMove: n(s.bestMove), pieces: n(s.pieces) };
}

function isPiece(value: unknown): value is Piece {
  if (!value || typeof value !== 'object') return false;
  const p = value as Record<string, unknown>;
  const inRange = (v: unknown) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= MAX_NUMBER;
  if (typeof p.id !== 'string') return false;
  if (p.kind === 'die') return inRange(p.face);
  return p.kind === 'tile' && (COLORS as readonly unknown[]).includes(p.color) && inRange(p.value);
}

const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

export function parseGame(raw: unknown): SavedGame | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as Record<string, unknown>;
  if (!Array.isArray(g.grid) || g.grid.length !== SIZE) return null;
  for (const row of g.grid) {
    if (!Array.isArray(row) || row.length !== SIZE || !row.every(isPiece)) return null;
  }
  const rng = g.rng as Record<string, unknown> | undefined;
  if (!rng || !isCount(rng.s) || !isCount(rng.n)) return null;
  if (!isCount(g.score) || !isCount(g.movesLeft) || !isCount(g.target) || !isCount(g.moves)) return null;
  if (typeof g.help !== 'number' || g.help < 0 || g.help > 1) return null;
  return {
    grid: g.grid as Grid,
    rng: { s: rng.s as number, n: rng.n as number },
    score: g.score,
    movesLeft: g.movesLeft,
    target: g.target,
    moves: g.moves,
    help: g.help,
    hintsLeft: isCount(g.hintsLeft) ? g.hintsLeft : 0,
    stats: parseStats(g.stats),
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
    localStorage.setItem(GAME_KEY, JSON.stringify(game));
  } catch {
    // Sense espai.
  }
}

export function clearGame(): void {
  try {
    localStorage.removeItem(GAME_KEY);
  } catch {
    // Res.
  }
}
