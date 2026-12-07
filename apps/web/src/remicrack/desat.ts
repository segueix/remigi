/**
 * El que RemiCrack desa a l'aparell: el progrés (nivell, grau de dificultat,
 * millor puntuació) i la partida a mitges, per reprendre-la si l'app es tanca.
 */
import { COLORS } from '@remigi/core';
import { MAX_NUMBER, SIZE, fullMask, type Grid, type Mask, type Piece, type Rng } from './remicrack';
import { START_PROGRESS, type Progress } from './dificultat';
import { FAMILY_NUMBERS, maskToRows, rowsToMask, type Family } from './nivells';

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
      recent: Array.isArray(raw.recent)
        ? raw.recent.filter((s): s is number => Number.isInteger(s) && s >= 0 && s <= 3).slice(-5)
        : [],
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
  /**
   * La forma del tauler. Les partides d'abans de les formes no en tenen: es
   * llegeixen com el quadrat sencer de 9×9, amb fitxes de l'1 al 6.
   */
  mask: Mask;
  /** Les fitxes van de l'1 a aquest número (també les que entren després). */
  numbers: number;
  /** El nivell, la família, el nom de la forma i la versió del generador (si en tenen). */
  level?: number;
  family?: Family;
  name?: string;
  version?: number;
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

function isPiece(value: unknown, numbers = MAX_NUMBER): value is Piece {
  if (!value || typeof value !== 'object') return false;
  const p = value as Record<string, unknown>;
  const inRange = (v: unknown, max: number) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= max;
  if (typeof p.id !== 'string') return false;
  // Els daus sempre tenen sis cares; les fitxes, el rang del nivell.
  if (p.kind === 'die') return inRange(p.face, MAX_NUMBER);
  return p.kind === 'tile' && (COLORS as readonly unknown[]).includes(p.color) && inRange(p.value, numbers);
}

const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

export function parseGame(raw: unknown): SavedGame | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as Record<string, unknown>;
  if (!Array.isArray(g.grid) || g.grid.length !== SIZE) return null;
  // Sense màscara, és una partida d'abans de les formes: el quadrat sencer i fitxes de l'1 al 6.
  const legacy = g.mask === undefined;
  const mask = legacy ? fullMask() : rowsToMask(g.mask);
  if (!mask) return null;
  const numbers = legacy ? MAX_NUMBER : g.numbers;
  if (!Number.isInteger(numbers) || (numbers as number) < 3 || (numbers as number) > MAX_NUMBER) return null;
  for (let r = 0; r < SIZE; r++) {
    const row = g.grid[r] as unknown;
    if (!Array.isArray(row) || row.length !== SIZE) return null;
    // Les caselles actives tenen una peça; els buits, cap.
    for (let c = 0; c < SIZE; c++) {
      if (mask[r]![c] ? !isPiece(row[c], numbers as number) : row[c] !== null) return null;
    }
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
    mask,
    numbers: numbers as number,
    ...(Number.isInteger(g.level) && (g.level as number) >= 1 ? { level: g.level as number } : {}),
    ...(typeof g.family === 'string' && g.family in FAMILY_NUMBERS ? { family: g.family as Family } : {}),
    ...(typeof g.name === 'string' && g.name.length <= 40 ? { name: g.name } : {}),
    ...(isCount(g.version) ? { version: g.version } : {}),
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
    // La màscara, com a files de «1» i «0».
    localStorage.setItem(GAME_KEY, JSON.stringify({ ...game, mask: maskToRows(game.mask) }));
  } catch {
    // Sense espai.
  }
}

/** Començar de zero: s'esborra tot el que RemiCrack ha desat (nivell, dificultat, rècord, partida i so). */
export function resetAll(): void {
  try {
    for (const key of [PROGRESS_KEY, GAME_KEY, `${PROGRESS_KEY}:so`]) localStorage.removeItem(key);
  } catch {
    // Res.
  }
}

export function clearGame(): void {
  try {
    localStorage.removeItem(GAME_KEY);
  } catch {
    // Res.
  }
}
