/**
 * El que RemiCrack desa a l'aparell: el progrés (nivell, grau de dificultat,
 * millor puntuació) i la partida a mitges, per reprendre-la si l'app es tanca.
 */
import { COLORS } from '@remigi/core';
import { MAX_NUMBER, SIZE, emptyCells, fullMask, isCover, type Cell, type Cells, type Grid, type Mask, type Piece, type Rng } from './remicrack';
import { START_PROGRESS, type Progress } from './dificultat';
import { FAMILY_NUMBERS, maskToRows, rowsToMask, type Family } from './nivells';
import type { Album } from './selfies';
import type { CrackSave } from './nuvol';
import { isFestaId, type FestaId } from './festes';
import { parseObjective, type Objective } from './objectius';
import { parseRack, type Rack } from './faristol';
import { IMPULS_KEY } from './impuls';

export const PROGRESS_KEY = 'remigi:remicrack';
export const GAME_KEY = 'remigi:remicrack:partida';
const REPLAY_KEY = 'remigi:remicrack:repeticions';
type Replay = { target: number; step: number };

function replayBook(): Record<number, Replay> {
  const raw = readJson(REPLAY_KEY);
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<number, Replay> : {};
}

export function replayOf(level: number): Replay | undefined {
  const r = replayBook()[level];
  return r && Number.isSafeInteger(r.target) && r.target > 0 && Number.isFinite(r.step) && r.step >= 0 ? r : undefined;
}

export function rememberWin(level: number, target: number, step: number): void {
  if (!replayOf(level)) writeJson(REPLAY_KEY, { ...replayBook(), [level]: { target, step } });
}

export const STARS_KEY = 'remigi:remicrack:estrelles';
/** Quan es va començar a jugar i quants nivells hi havia oberts (n'entren 5 de nous cada dia). */
export const DAYS_KEY = 'remigi:remicrack:dies';
/** Les ajudes que té el jugador (martell, intercanvi lliure, moviments, fitxes noves) i el darrer regal del dia. */
export const HELPS_KEY = 'remigi:remicrack:ajudes';
/** Els cofres del camí ja oberts. */
export const CHESTS_KEY = 'remigi:remicrack:cofres';
/** Els elements que ja s'han presentat (la targeta «Element nou» només surt una vegada). */
export const SEEN_KEY = 'remigi:remicrack:vistos';
/** Quan va canviar el progrés per darrer cop i quan es va començar de zero (per ajuntar-lo amb el del compte, `nuvol.ts`). */
export const CLOUD_KEY = 'remigi:remicrack:nuvol';
/** El temps jugat i la ratxa de nivells superats seguits (als costats del camí, a la tauleta i l'ordinador). */
export const MARKS_KEY = 'remigi:remicrack:marques';

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sense espai.
  }
}

/* ---------- Nivells oberts: 10 de sortida i 5 de nous cada dia ---------- */

export const LEVELS_AT_START = 10;
export const LEVELS_PER_DAY = 5;
/** Els nivells nous de cada dia abans del desembre del 2026 (els registres d'abans no ho diuen). */
const OLD_LEVELS_PER_DAY = 10;

/** El dia local (AAAA-MM-DD). */
export function dayKey(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** Dies sencers entre dos dies locals (AAAA-MM-DD). */
export function daysBetween(from: string, to: string): number {
  const at = (k: string) => {
    const [y, m, d] = k.split('-').map(Number);
    return Date.UTC(y!, m! - 1, d!);
  };
  return Math.round((at(to) - at(from)) / 86_400_000);
}

/**
 * Fins a quin nivell es pot jugar avui: 10 el primer dia i 5 més cada dia.
 * Qui ja jugava abans conserva el que tenia (arrodonit al múltiple de 5 de
 * dalt). Si canvien els nivells de cada dia (abans, 10), es conserven els que
 * ja eren oberts i el ritme nou compta des d'avui.
 */
export function openLevels(level: number, now: Date): number {
  const raw = readJson(DAYS_KEY) as { start?: unknown; base?: unknown; perDay?: unknown } | null;
  const today = dayKey(now);
  let start = typeof raw?.start === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.start) ? raw.start : null;
  let base = Number.isInteger(raw?.base) && (raw!.base as number) >= LEVELS_AT_START ? (raw!.base as number) : null;
  if (!start || base === null) {
    start = today;
    base = Math.max(LEVELS_AT_START, Math.ceil(level / LEVELS_PER_DAY) * LEVELS_PER_DAY);
    writeJson(DAYS_KEY, { start, base, perDay: LEVELS_PER_DAY });
  } else if (raw?.perDay !== LEVELS_PER_DAY) {
    const perDay = Number.isInteger(raw?.perDay) && (raw!.perDay as number) > 0 ? (raw!.perDay as number) : OLD_LEVELS_PER_DAY;
    base += perDay * Math.max(0, daysBetween(start, today));
    start = today;
    writeJson(DAYS_KEY, { start, base, perDay: LEVELS_PER_DAY });
  }
  return base + LEVELS_PER_DAY * Math.max(0, daysBetween(start, today));
}

/* ---------- Ajudes ---------- */

/** Les ajudes: fitxa fora, intercanvi lliure, +3 moviments, fitxes noves i cadenes potenciades (dels cofres del camí). */
export type HelpId = 'martell' | 'canvi' | 'moviments' | 'noves' | 'cadenes';
export const HELP_IDS: readonly HelpId[] = ['martell', 'canvi', 'moviments', 'noves', 'cadenes'];
/**
 * El que es pot guanyar (als nivells superats i als cofres): les quatre ajudes
 * i pistes. Les pistes guardades es gasten quan s'acaben les del nivell.
 */
export type PrizeId = HelpId | 'pista';
export const PRIZE_IDS: readonly PrizeId[] = [...HELP_IDS, 'pista'];
export type Helps = Record<PrizeId, number>;
/** Les ajudes de sortida, el màxim de cada una i els moviments que dona «+3». */
export const START_HELPS = 2;
export const MAX_HELPS = 9;
export const EXTRA_MOVES = 3;
/**
 * «Cadenes potenciades»: durant les jugades següents (`CHAIN_HELP_MOVES`), cada pas de la reacció en cadena val el
 * doble (`CHAIN_HELP_BOOST`: +100 %; la jugada del jugador, no). Mesurat amb els robots: ×2 durant 4 jugades, fet
 * servir en un moment qualsevol, puja els punts d'un nivell un 7–12 %; ben triat, més.
 */
export const CHAIN_HELP_MOVES = 4;
export const CHAIN_HELP_BOOST = 1;

export function readHelps(): Helps & { gift?: string } {
  const raw = readJson(HELPS_KEY) as Record<string, unknown> | null;
  const n = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? Math.min(MAX_HELPS, v as number) : START_HELPS);
  // Les pistes guardades comencen a zero (cada nivell ja en porta de seves).
  const pista = Number.isInteger(raw?.pista) && (raw!.pista as number) >= 0 ? Math.min(MAX_HELPS, raw!.pista as number) : 0;
  const out: Helps & { gift?: string } = { martell: n(raw?.martell), canvi: n(raw?.canvi), moviments: n(raw?.moviments), noves: n(raw?.noves), cadenes: n(raw?.cadenes), pista };
  if (typeof raw?.gift === 'string') out.gift = raw.gift;
  return out;
}

function saveHelps(helps: Helps & { gift?: string }): void {
  writeJson(HELPS_KEY, helps);
  touch();
}

/** Gasta una ajuda (si en queda); torna les que queden. */
export function spendHelp(id: PrizeId): Helps & { gift?: string } {
  const helps = readHelps();
  if (helps[id] > 0) helps[id]--;
  saveHelps(helps);
  return helps;
}

/** Guanya una ajuda (fins al màxim); torna les que queden. */
export function gainHelp(id: PrizeId): Helps & { gift?: string } {
  const helps = readHelps();
  helps[id] = Math.min(MAX_HELPS, helps[id] + 1);
  saveHelps(helps);
  return helps;
}

/**
 * Les ajudes que dona superar un nivell: tantes com estrelles (★ una, ★★ dues,
 * ★★★ tres), també pistes. Repetir un nivell ja fet només en dona per les estrelles noves
 * (passar de ★ a ★★★ en dona dues), perquè no es puguin anar acumulant
 * repetint el mateix nivell. Cada ajuda és diferent: primer les que en tens
 * menys (les que ja són al màxim no), i amb empat, una tanda que va girant
 * amb el nivell.
 */
export function levelPrize(level: number, stars: number, previousStars: number, helps: Helps): PrizeId[] {
  const count = Math.max(0, Math.min(3, stars) - Math.max(0, previousStars));
  const turn = PRIZE_IDS.map((_, i) => PRIZE_IDS[(level + i) % PRIZE_IDS.length]!);
  return turn
    .filter((id) => helps[id] < MAX_HELPS)
    .sort((a, b) => helps[a] - helps[b])
    .slice(0, count);
}

/** Guanya unes quantes ajudes (fins al màxim de cada una); torna les que queden. */
export function gainHelps(ids: readonly PrizeId[]): Helps & { gift?: string } {
  const helps = readHelps();
  for (const id of ids) helps[id] = Math.min(MAX_HELPS, helps[id] + 1);
  saveHelps(helps);
  return helps;
}

/** L'ajuda que toca regalar un dia (va canviant). */
export const giftOf = (day: string) => HELP_IDS[Math.abs(daysBetween('2026-01-01', day)) % HELP_IDS.length]!;

/** El regal del dia: la primera vegada que s'obre el camí cada dia, una ajuda. Torna quina, o null si ja s'ha donat. */
export function dailyGift(now: Date): HelpId | null {
  const helps = readHelps();
  const today = dayKey(now);
  if (helps.gift === today) return null;
  const id = giftOf(today);
  // El primer dia ja es tenen les de sortida: el regal comença l'endemà.
  const first = helps.gift === undefined && localStorage.getItem(HELPS_KEY) === null;
  helps.gift = today;
  if (!first) helps[id] = Math.min(MAX_HELPS, helps[id] + 1);
  saveHelps(helps);
  return first ? null : id;
}

/* ---------- Cofres del camí ---------- */

/** Els cofres del camí ja oberts (pel número de tram, vegeu `cofres.ts`): cada un s'obre una sola vegada. */
export function readOpenedChests(): Set<number> {
  const raw = readJson(CHESTS_KEY);
  return new Set(Array.isArray(raw) ? raw.filter((v): v is number => Number.isInteger(v) && v >= 0) : []);
}

export function markChestOpened(block: number): Set<number> {
  const opened = readOpenedChests();
  opened.add(block);
  writeJson(CHESTS_KEY, [...opened].sort((a, b) => a - b));
  touch();
  return opened;
}

/* ---------- Temps jugat i ratxa ---------- */

/** El temps jugat (ms, només mentre es juga un nivell), la ratxa de nivells superats seguits i la millor. */
export interface Marks {
  time: number;
  streak: number;
  best: number;
}

export function readMarks(): Marks {
  const raw = readJson(MARKS_KEY) as Record<string, unknown> | null;
  const n = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);
  const streak = n(raw?.streak);
  return { time: n(raw?.time), streak, best: Math.max(streak, n(raw?.best)) };
}

/** El temps jugat per mostrar-lo: «0 min», «42 min», «6 h 42 min». */
export function formatPlayTime(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000);
  const h = Math.floor(minutes / 60);
  return h > 0 ? `${h} h ${minutes % 60} min` : `${minutes} min`;
}

/** Suma temps jugat (no compta com a canvi del progrés: no cal pujar-lo de seguida). */
export function addPlayTime(ms: number): Marks {
  const marks = readMarks();
  if (ms > 0) marks.time += Math.round(ms);
  writeJson(MARKS_KEY, marks);
  return marks;
}

/** En acabar un nivell nou: superat, la ratxa creix; perdut, torna a zero. */
export function recordStreak(won: boolean): Marks {
  const marks = readMarks();
  marks.streak = won ? marks.streak + 1 : 0;
  marks.best = Math.max(marks.best, marks.streak);
  writeJson(MARKS_KEY, marks);
  return marks;
}

/* ---------- Elements ja presentats ---------- */

export function readSeen(): Set<string> {
  const raw = readJson(SEEN_KEY);
  return new Set(Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : []);
}

export function markSeen(ids: readonly string[]): void {
  const seen = readSeen();
  for (const id of ids) seen.add(id);
  writeJson(SEEN_KEY, [...seen]);
}

/** Les estrelles de cada nivell superat (la millor vegada), per al camí. */
export function readStars(): Record<number, number> {
  try {
    const raw = JSON.parse(localStorage.getItem(STARS_KEY) ?? 'null') as Record<string, unknown> | null;
    const out: Record<number, number> = {};
    if (raw && typeof raw === 'object')
      for (const [k, v] of Object.entries(raw)) if (Number.isInteger(Number(k)) && Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 3) out[Number(k)] = v as number;
    return out;
  } catch {
    return {};
  }
}

/** Desa les estrelles d'un nivell si són més que les d'abans; torna totes les estrelles. */
export function recordStars(level: number, stars: number): Record<number, number> {
  const all = readStars();
  if (stars >= 1 && stars > (all[level] ?? 0)) {
    all[level] = Math.min(3, stars);
    try {
      localStorage.setItem(STARS_KEY, JSON.stringify(all));
    } catch {
      // Sense espai.
    }
    touch();
  }
  return all;
}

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
  touch();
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
  /** La festa del dia que porta el nivell (`festes.ts`), si en porta. */
  festa?: FestaId;
  /** Les caselles especials (daurades, brutes, miralls…). Les partides d'abans dels elements no en tenen. */
  cells?: Cells;
  /** La partida a l'historial local (`historial.ts`), per continuar-la en reprendre. */
  historyId?: string;
  /** L'objectiu del nivell (trios, escales…) i quant se n'ha fet. Les partides d'abans dels objectius no en tenen. */
  objective?: Objective;
  objectiveDone?: number;
  /** El faristol (fitxes, si ja s'ha sortit i les baixades que queden). Les partides d'abans del faristol no en tenen. */
  rack?: Rack;
  /** Jugades que queden amb «Cadenes potenciades» (0 o res: cap). */
  chainCharge?: number;
  /** Un tauler a l'atzar (els daus del camí): no compta per al camí ni dona ajudes. */
  free?: boolean;
  /** El capítol de la quinzena que es jugava. */
  quinzena?: number;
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

const SPECIALS = ['confeti', 'comodi', 'bomba', 'fletxaH', 'fletxaV', 'llamp', 'numero', 'pinzell', 'remoli', 'doble', 'clepsidra', 'camaleo', 'compte', 'bombeta', 'llufa', 'pala', 'festa'];
const OBSTACLES = ['bloc', 'caixa', 'molsa', 'ou', 'cofre', 'gerro', 'clau', 'cadenat', 'estrella', 'tortell', 'cor', 'neu', 'glac', 'bassal', 'boira', 'sorra', 'fulles', 'ninot'];
const CELL_KINDS = ['daurada', 'bruta', 'mirall', 'portal', 'cinta', 'font', 'teranyina'];

function isPiece(value: unknown, numbers = MAX_NUMBER): value is Piece {
  if (!value || typeof value !== 'object') return false;
  const p = value as Record<string, unknown>;
  const inRange = (v: unknown, max: number) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= max;
  const optional = (v: unknown, ok: (x: unknown) => boolean) => v === undefined || ok(v);
  if (typeof p.id !== 'string') return false;
  // Els daus tenen tantes cares com el rang del nivell (`faces`; els desats d'abans, sis).
  if (p.kind === 'die')
    return (
      optional(p.faces, (v) => inRange(v, MAX_NUMBER) && (v as number) >= 3) &&
      inRange(p.face, (p.faces as number | undefined) ?? MAX_NUMBER) &&
      optional(p.trucat, (v) => typeof v === 'boolean')
    );
  if (OBSTACLES.includes(p.kind as string))
    return (
      optional(p.hp, (v) => inRange(v, 3)) &&
      optional(p.n, (v) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 3) &&
      // La neu i el glaç guarden la fitxa que tapen.
      optional(p.under, (v) => isPiece(v, numbers) && (v as Piece).kind === 'tile') &&
      (p.under === undefined || isCover(p.kind as string))
    );
  return (
    p.kind === 'tile' &&
    (COLORS as readonly unknown[]).includes(p.color) &&
    inRange(p.value, numbers) &&
    optional(p.special, (v) => SPECIALS.includes(v as string)) &&
    optional(p.count, (v) => inRange(v, 20)) &&
    optional(p.guard, (v) => v === 'gel' || v === 'cadena') &&
    optional(p.hidden, (v) => typeof v === 'boolean') &&
    optional(p.festa, isFestaId)
  );
}

function parseCells(raw: unknown): Cells | null {
  if (raw === undefined) return emptyCells();
  if (!Array.isArray(raw) || raw.length !== SIZE) return null;
  const cells = emptyCells();
  for (let r = 0; r < SIZE; r++) {
    const row = raw[r] as unknown;
    if (!Array.isArray(row) || row.length !== SIZE) return null;
    for (let c = 0; c < SIZE; c++) {
      const cell = row[c] as Record<string, unknown> | null;
      if (cell === null) continue;
      if (!cell || !CELL_KINDS.includes(cell.kind as string)) return null;
      if (cell.n !== undefined && !(Number.isInteger(cell.n) && (cell.n as number) >= 0 && (cell.n as number) < 4)) return null;
      cells[r]![c] = { kind: cell.kind, ...(cell.n !== undefined ? { n: cell.n } : {}) } as Cell;
    }
  }
  return cells;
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
  const cells = parseCells(g.cells);
  if (!cells) return null;
  const rng = g.rng as Record<string, unknown> | undefined;
  if (!rng || !isCount(rng.s) || !isCount(rng.n)) return null;
  if (!isCount(g.score) || !isCount(g.movesLeft) || !isCount(g.target) || !isCount(g.moves)) return null;
  if (typeof g.help !== 'number' || g.help < 0 || g.help > 1) return null;
  return {
    grid: (g.grid as Grid).map(row => row.map(p => {
      const limit = (tile: Extract<Piece, { kind: 'tile' }>) =>
        tile.special === 'bombeta' || tile.special === 'llufa' || tile.special === 'confeti'
          ? { ...tile, wildMax: numbers as number } : tile;
      if (p?.kind === 'tile') return limit(p);
      if (p && 'under' in p && p.under?.kind === 'tile') return { ...p, under: limit(p.under) };
      return p;
    })),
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
    ...(isFestaId(g.festa) ? { festa: g.festa } : {}),
    ...(g.cells !== undefined ? { cells } : {}),
    ...(typeof g.historyId === 'string' && g.historyId.length <= 40 ? { historyId: g.historyId } : {}),
    ...(parseRack(g.rack, numbers as number) ? { rack: parseRack(g.rack, numbers as number)! } : {}),
    ...(Number.isInteger(g.chainCharge) && (g.chainCharge as number) > 0 && (g.chainCharge as number) <= CHAIN_HELP_MOVES ? { chainCharge: g.chainCharge as number } : {}),
    ...(parseObjective(g.objective) ? { objective: parseObjective(g.objective)!, objectiveDone: isCount(g.objectiveDone) ? g.objectiveDone : 0 } : {}),
    // El capítol de la quinzena es reprèn com a tauler a l'atzar d'aquell capítol.
    ...(Number.isInteger(g.quinzena) && (g.quinzena as number) >= 1 ? { quinzena: g.quinzena as number, free: true } : {}),
  };
}

/* ---------- Partides amb faristol ---------- */

/** El color del Remi, l'avatar del jugador (`screens/RemiCrackAvatar.tsx`). */
const AVATAR_KEY = 'remigi:remicrack:avatar';
export const REMI_COLORS = ['vermell', 'blau', 'taronja', 'negre', 'lila'] as const;
export type RemiColor = (typeof REMI_COLORS)[number];
/** El Remi de sempre (el personatge del camí era lila). */
export const REMI_DEFAULT: RemiColor = 'lila';

/** El color triat del Remi (lila si no se n'ha triat cap o el desat no és vàlid). */
const ALBUM_KEY = 'remigi:remicrack:selfies';
export const INTRO_KEY = ALBUM_KEY + ':vist';

export function parseAlbum(raw: unknown): Album {
  const result: Album = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
  for (const [key, stamp] of Object.entries(raw)) {
    if (!/^[1-9]\d{0,4}$/.test(key)) continue;
    if (stamp === null) result[Number(key)] = null;
    else if (stamp && REMI_COLORS.includes(stamp.color) && typeof stamp.day === 'string' &&
      (!stamp.day || /^\d{4}-\d{2}-\d{2}$/.test(stamp.day))) result[Number(key)] = { color: stamp.color, day: stamp.day };
  }
  return result;
}
export const readAlbum = () => parseAlbum(readJson(ALBUM_KEY));
export function saveAlbum(album: Album) {
  writeJson(ALBUM_KEY, album);
}

export function readAvatar(): RemiColor {
  try {
    const raw = localStorage.getItem(AVATAR_KEY);
    return (REMI_COLORS as readonly string[]).includes(raw ?? '') ? (raw as RemiColor) : REMI_DEFAULT;
  } catch {
    return REMI_DEFAULT;
  }
}

export function saveAvatar(color: RemiColor): void {
  try {
    localStorage.setItem(AVATAR_KEY, color);
  } catch {
    // Res.
  }
}

const RACK_GAMES_KEY = 'remigi:remicrack:faristol-partides';
/** A partir de quina partida amb faristol ja no se'n mostren les normes (el faristol és petit i net). */
export const RACK_RULES_GAMES = 2;

/** Quantes partides amb faristol s'han començat. */
export function readRackGames(): number {
  try {
    const n = Number(localStorage.getItem(RACK_GAMES_KEY));
    return Number.isInteger(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

/** Una partida amb faristol més; torna quantes n'hi ha ara. */
export function countRackGame(): number {
  const n = readRackGames() + 1;
  try {
    localStorage.setItem(RACK_GAMES_KEY, String(n));
  } catch {
    // Res.
  }
  return n;
}

/* ---------- Pista automàtica (retirada) ---------- */

/** On es desava si la pista automàtica era activa (ja no n'hi ha: només s'esborra en començar de zero). */
const AUTO_HINT_KEY = 'remigi:remicrack:pista-auto';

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

/** Començar de zero: s'esborra tot el que RemiCrack ha desat (nivell, dificultat, rècord, estrelles, dies, ajudes, elements vistos, partida i so). */
/* ---------- Taulers a l'atzar: una ajuda cada 3 guanyats ---------- */

const RANDOM_KEY = 'remigi:remicrack:atzar';
/** Cada quants taulers a l'atzar guanyats el mateix dia es guanya una ajuda. */
export const RANDOM_REWARD_EVERY = 3;
/** Quantes ajudes es poden guanyar al dia amb els taulers a l'atzar. */
export const RANDOM_REWARDS_PER_DAY = 2;

/** Com van els taulers a l'atzar d'avui: quants se n'han guanyat i quantes ajudes han donat. */
export interface RandomDay {
  won: number;
  given: number;
}

export function readRandomDay(now: Date): RandomDay {
  const raw = readJson(RANDOM_KEY) as { day?: unknown; won?: unknown; given?: unknown } | null;
  if (!raw || raw.day !== dayKey(now)) return { won: 0, given: 0 };
  const n = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);
  return { won: n(raw.won), given: Math.min(RANDOM_REWARDS_PER_DAY, n(raw.given)) };
}

/** Quants taulers falten per a la propera ajuda (0 si avui ja no se'n poden guanyar més). */
export function randomBoardsLeft(day: RandomDay): number {
  if (day.given >= RANDOM_REWARDS_PER_DAY) return 0;
  return RANDOM_REWARD_EVERY - (day.won % RANDOM_REWARD_EVERY);
}

/**
 * Un tauler a l'atzar guanyat: es compta i, cada 3 del mateix dia (fins a 2
 * ajudes al dia), dona una ajuda. Quina, per torns a partir de la del dia, perquè
 * no surti sempre la mateixa. No la suma: ho fa qui la rep (`gainHelps`).
 */
export function recordRandomWin(now: Date): RandomDay & { prize: HelpId | null } {
  const before = readRandomDay(now);
  const won = before.won + 1;
  const earns = won % RANDOM_REWARD_EVERY === 0 && before.given < RANDOM_REWARDS_PER_DAY;
  const given = before.given + (earns ? 1 : 0);
  const day = dayKey(now);
  const prize = earns ? HELP_IDS[(HELP_IDS.indexOf(giftOf(day)) + given) % HELP_IDS.length]! : null;
  writeJson(RANDOM_KEY, { day, won, given });
  return { won, given, prize };
}

export function resetAll(): void {
  try {
    for (const key of [PROGRESS_KEY, GAME_KEY, STARS_KEY, REPLAY_KEY, DAYS_KEY, HELPS_KEY, SEEN_KEY, CHESTS_KEY, MARKS_KEY, `${PROGRESS_KEY}:so`, AUTO_HINT_KEY, RACK_GAMES_KEY, AVATAR_KEY, ALBUM_KEY, INTRO_KEY, IMPULS_KEY, RANDOM_KEY, 'remigi:remicrack:quinzena-fets', 'remigi:remicrack:quinzena-premis']) localStorage.removeItem(key);
  } catch {
    // Res.
  }
  // Començar de zero també val per al compte: el progrés d'abans no ha de tornar.
  const now = Date.now();
  writeJson(CLOUD_KEY, { changed: now, reset: now });
}

/* ---------- Desat al compte (vegeu `nuvol.ts`) ---------- */

/** Quan va canviar el progrés per darrer cop i quan es va començar de zero (0 si mai). */
export function readCloudMeta(): { changed: number; reset: number } {
  const raw = readJson(CLOUD_KEY) as Record<string, unknown> | null;
  const n = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);
  return { changed: n(raw?.changed), reset: n(raw?.reset) };
}

/** Marca que el progrés ha canviat ara (nivell, ajudes, estrelles o cofres). */
function touch(): void {
  writeJson(CLOUD_KEY, { ...readCloudMeta(), changed: Date.now() });
}

/** Tot el que es desa al compte, tal com és ara a l'aparell. */
export function readCrackSave(now: Date): CrackSave {
  const progress = readProgress();
  const album = readAlbum();
  return {
    progress,
    ...(Object.keys(album).length ? { album } : {}),
    helps: readHelps(),
    stars: readStars(),
    chests: [...readOpenedChests()].sort((a, b) => a - b),
    open: openLevels(progress.level, now),
    day: dayKey(now),
    marks: readMarks(),
    ...readCloudMeta(),
  };
}

/** Desa a l'aparell el progrés ajuntat amb el del compte (sense marcar-lo com a canvi nou). */
export function writeCrackSave(save: CrackSave): void {
  if (save.reset > readCloudMeta().reset) writeJson(REPLAY_KEY, {});
  writeJson(PROGRESS_KEY, save.progress);
  writeJson(HELPS_KEY, save.helps);
  writeJson(STARS_KEY, save.stars);
  saveAlbum(save.album ?? {});
  writeJson(CHESTS_KEY, save.chests);
  writeJson(DAYS_KEY, { start: save.day, base: save.open, perDay: LEVELS_PER_DAY });
  // El temps que s'hagi jugat mentre es llegia el compte no es perd.
  writeJson(MARKS_KEY, { ...save.marks, time: Math.max(save.marks.time, readMarks().time) });
  writeJson(CLOUD_KEY, { changed: save.changed, reset: save.reset });
}

export function clearGame(): void {
  try {
    localStorage.removeItem(GAME_KEY);
  } catch {
    // Res.
  }
}
