import { saveLocal } from '../storage/progress';
import { previousDay } from '../dia/daily';
import { tileOfId } from './fitxes';
import { SINGLE_VERSION } from './cataleg';
import { MAX_MOVES, MAX_SECONDS, phaseOf, totalHints, turnCount, type Play } from './partida';

/*
 * El desat local del RemiGlífic (`remigi:remiglific:v1`): el so, les partides
 * a mitges (una per dia original, per poder acabar la d'ahir després de
 * mitjanit) i el resultat de cada dia. Només hi ha resultat quan es guanya:
 * no hi ha límit de temps ni manera de perdre. Cada dia compta un sol
 * resultat, el primer.
 *
 * La partida a mitges es desa després de cada acció i de cada intervenció
 * confirmada (vegeu `partida.ts`). Les dades que es llegeixen es comproven:
 * un desat manipulat o d'una altra versió es descarta.
 */

export const STORE_KEY = 'remigi:remiglific:v1';
/** Dies que es guarda una partida a mitges abans de descartar-la. */
export const KEEP_PLAY_DAYS = 7;

export interface Result {
  /** El dia original del repte (encara que s'acabés l'endemà). */
  day: string;
  version: number;
  id: number;
  /** Pistes consultades (nivells, 0–6) i les de cada jugada. */
  hints: number;
  turnHints: number[];
  /** Moviments humans i els de cada jugada. */
  moves: number;
  turnMoves: number[];
  /** Temps actiu, en segons. */
  seconds: number;
  /** Quan es va acabar (ISO). */
  at: string;
  /** La solució final del jugador, tal com la va deixar (per tornar-la a mirar). */
  board?: string[][];
  /** Publicat a la classificació (o ja hi era). */
  published?: boolean;
  /** S'ha intentat publicar i ha fallat la connexió: es torna a provar. */
  pendingPublish?: boolean;
}

export interface Store {
  sound: boolean;
  /** Les partides a mitges, per dia original. */
  plays: Record<string, unknown>;
  /** El resultat de cada dia (només victòries). */
  results: Record<string, Result>;
}

export function emptyStore(): Store {
  return { sound: true, plays: {}, results: {} };
}

const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const count = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max;

export function parseResult(raw: unknown): Result | null {
  const r = raw as Result | null;
  if (!r || typeof r !== 'object' || !isDay(r.day) || !count(r.version, 9999) || !count(r.id, 9999) || r.id < 1) return null;
  const n = turnCount(r.version);
  if (!count(r.hints, n * 2) || !count(r.moves, MAX_MOVES) || !count(r.seconds, MAX_SECONDS)) return null;
  const turns = (v: unknown, max: number) => Array.isArray(v) && v.length === n && v.every((n) => count(n, max));
  if (!turns(r.turnHints, 2) || !turns(r.turnMoves, MAX_MOVES) || typeof r.at !== 'string') return null;
  if (r.version === SINGLE_VERSION && (r.moves < 6 || r.seconds < 1 || r.hints !== r.turnHints[0] || r.moves !== r.turnMoves[0])) return null;
  return {
    day: r.day,
    version: r.version,
    id: r.id,
    hints: r.hints,
    turnHints: r.turnHints,
    moves: r.moves,
    turnMoves: r.turnMoves,
    seconds: r.seconds,
    at: r.at,
    ...(validBoard(r.board, r.version) ? { board: r.board } : {}),
    ...(r.published ? { published: true } : {}),
    ...(r.pendingPublish ? { pendingPublish: true } : {}),
  };
}

function validBoard(board: unknown, version: number): board is string[][] {
  return (
    Array.isArray(board) &&
    board.every((m) => Array.isArray(m) && m.length >= 3 && m.every((id) => typeof id === 'string' && tileOfId(id) !== null)) &&
    (version === SINGLE_VERSION ? board.flat().length >= 14 && board.flat().length <= 18 : board.flat().length === 30) &&
    new Set(board.flat()).size === board.flat().length
  );
}

/** Llegeix el desat; les partides a mitges massa velles es descarten (no es validen fins que es carrega la partida). */
export function parseStore(text: string | null, today: string): Store {
  const store = emptyStore();
  if (!text) return store;
  let raw: Partial<Store>;
  try {
    raw = JSON.parse(text) as Partial<Store>;
  } catch {
    return store;
  }
  if (!raw || typeof raw !== 'object') return store;
  if (typeof raw.sound === 'boolean') store.sound = raw.sound;
  if (raw.results && typeof raw.results === 'object') {
    for (const [day, value] of Object.entries(raw.results)) {
      const result = parseResult(value);
      if (result && result.day === day) store.results[day] = result;
    }
  }
  if (raw.plays && typeof raw.plays === 'object') {
    let oldest = today;
    for (let i = 0; i < KEEP_PLAY_DAYS; i++) oldest = previousDay(oldest);
    for (const [day, value] of Object.entries(raw.plays)) {
      if (isDay(day) && day > oldest && day <= today && !store.results[day]) store.plays[day] = value;
    }
  }
  return store;
}

export function loadStore(today: string): Store {
  try {
    return parseStore(localStorage.getItem(STORE_KEY), today);
  } catch {
    return emptyStore();
  }
}

export function saveStore(store: Store): void {
  try {
    saveLocal(STORE_KEY, store);
  } catch {
    // Sense desat, la partida continua a la memòria.
  }
}

export function withPlay(store: Store, play: Play): Store {
  return { ...store, plays: { ...store.plays, [play.day]: play } };
}

/**
 * Desa la victòria del dia original (només la primera: si ja n'hi havia una,
 * no es toca) i treu la partida a mitges.
 */
export function withResult(store: Store, result: Result): Store {
  const { [result.day]: _done, ...plays } = store.plays;
  if (store.results[result.day]) return { ...store, plays };
  return { ...store, plays, results: { ...store.results, [result.day]: result } };
}

export function resultOf(play: Play, seconds: number, at = new Date()): Result {
  const turnMoves = Array.from({ length: turnCount(play.version) }, (_, i) => Math.min(MAX_MOVES, play.turnMoves[i] ?? 0));
  return {
    day: play.day,
    version: play.version,
    id: play.id,
    hints: totalHints(play),
    turnHints: [...play.hints],
    moves: Math.min(MAX_MOVES, play.moves),
    turnMoves,
    seconds: Math.max(1, Math.min(MAX_SECONDS, Math.round(seconds))),
    at: at.toISOString(),
    ...(phaseOf(play).kind === 'final' ? { board: play.board.map((m) => [...m]) } : {}),
  };
}

/** La partida a mitges més recent d'un dia anterior (per acabar-la després de mitjanit). */
export function pendingEarlierDay(store: Store, today: string): string | null {
  const days = Object.keys(store.plays).filter((day) => day < today && !store.results[day]).sort();
  return days.length > 0 ? days[days.length - 1] : null;
}

/* ---------- Ratxa ---------- */

/** Dies seguits guanyats, comptant des d'avui (o des d'ahir si avui encara no s'ha jugat). */
export function currentStreak(results: Record<string, Result>, today: string): number {
  let day = results[today] ? today : previousDay(today);
  let streak = 0;
  while (results[day]) {
    streak++;
    day = previousDay(day);
  }
  return streak;
}

export function bestStreak(results: Record<string, Result>): number {
  const days = Object.keys(results).sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const day of days) {
    run = prev !== null && previousDay(day) === prev ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

/* ---------- Compartir ---------- */

/** «1 min 42 s», «58 s». */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  return m ? `${m} min ${s % 60} s` : `${s} s`;
}

export function shareDate(day: string): string {
  const [y, m, d] = day.split('-');
  return `${d}/${m}/${y}`;
}

/** Un quadre per jugada: verd sense pistes, groc amb una, taronja amb les dues. */
const HINT_SQUARE = ['🟩', '🟨', '🟧'];

/**
 * El text per compartir: el dia, les pistes de cada jugada en colors, els
 * moviments, el temps i la ratxa. Cap fitxa ni cap combinació: no revela el
 * jeroglífic.
 */
export function shareText(result: Result, streak: number, url: string): string {
  const squares = result.turnHints.map((n) => HINT_SQUARE[Math.min(2, n)]).join('');
  const lines = [
    `🧩 RemiGlífic · ${shareDate(result.day)}`,
    `${squares} ${result.version === SINGLE_VERSION ? 'Parella trobada en una jugada' : 'Faristol buidat en 3 jugades'}`,
    `💡 ${result.hints} ${result.hints === 1 ? 'pista' : 'pistes'} · ✋ ${result.moves} moviments · ⏱ ${formatDuration(result.seconds)}`,
  ];
  if (streak > 0) lines.push(`🔥 ${streak} ${streak === 1 ? 'dia' : 'dies seguits'}`);
  lines.push('', `Em superes? ${url}`);
  return lines.join('\n');
}
