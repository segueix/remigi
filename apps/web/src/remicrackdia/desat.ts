import { saveLocal } from '../storage/progress';
/*
 * El desat local del RemiCrack del dia.
 *
 * La partida es desa després de cada acció com la seva especificació (dia,
 * llavors i forma) i la llista d'accions: en tornar, es reprodueix des del
 * principi i surt exactament la mateixa partida (el motor és determinista).
 * Així un desat no pot portar un tauler inventat.
 *
 * Un sol intent puntuable per dia (hora de Barcelona): la partida del dia,
 * començada, es reprèn sempre; acabada, és el resultat del dia i no se'n pot
 * tornar a jugar cap. Els nivells van a part (`series.ts`) i no
 * toquen el resultat del dia ni les ajudes del repte.
 */
import type { Family } from '../remicrack/nivells';
import { DAILY_MULTIPLIERS, SHAPES, RULES_VERSION, TOTAL_MOVES, HELPS, JOKERS, POINTS, CHAIN_BOOST, MOVES } from './regles';
import { applyAction, createGame, type Action, type Game, type MoveRecord, type NewGame, type PieceInfo, type Pos } from './motor';
import { dailySeeds, dailyShape } from './diari';

export const STORE_KEY = 'remigi:remicrack-dia:v1';
/** Partides acabades que es guarden a l'historial (les més recents). */
export const LOG_SIZE = 200;
/** Accions màximes d'una partida: 15 jugades i les ajudes (i marge). */
const MAX_ACTIONS = 40;
/** Punts màxims raonables d'una partida (també a les regles de Firestore). */
export const MAX_POINTS = 9_999_999;

export interface SavedPlay {
  version?: string;
  start: NewGame;
  actions: Action[];
}

export interface Result {
  version: string;
  kind: Game['kind'];
  day: string;
  seed: number;
  rackSeed: number;
  shape: Family;
  score: number;
  direct: number;
  chain: number;
  best: number;
  quartets: number;
  doubles: number;
  longestChain: number;
  rackPlays: number;
  startRack: PieceInfo[];
  startJokers: Pos[];
  jokersIn: { move: number; pos: Pos }[];
  helps: { help: string; move: number }[];
  moves: MoveRecord[];
  actions: Action[];
  /** Quan es va acabar (ISO). */
  at: string;
}

export interface TrainingStats {
  played: number;
  best: number;
}

export interface RcdStore {
  sound: boolean;
  /** El repte d'avui a mitges. */
  play: SavedPlay | null;
  /** El resultat del repte de cada dia. */
  daily: Record<string, Result>;
  training: TrainingStats & { play: SavedPlay | null };
  /** Totes les partides acabades, de la més nova a la més antiga. */
  log: Result[];
}

export function emptyStore(): RcdStore {
  return { sound: true, play: null, daily: {}, training: { played: 0, best: 0, play: null }, log: [] };
}

/** L'especificació del repte d'un dia. */
export function dailyStart(day: string): NewGame {
  return { kind: 'diari', day, shape: dailyShape(day), ...dailySeeds(day) };
}

/* ---------- Validació del que es llegeix ---------- */

const dateKey = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const count = (n: unknown, max = Number.MAX_SAFE_INTEGER): n is number => Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) <= max;
const isPos = (p: unknown): p is Pos => !!p && count((p as Pos).row, 8) && count((p as Pos).col, 8);

function parseAction(raw: unknown): Action | null {
  const a = raw as Action | null;
  if (!a || typeof a !== 'object') return null;
  switch (a.t) {
    case 'swap':
    case 'lliure':
      return isPos(a.a) && isPos(a.b) ? { t: a.t, a: { row: a.a.row, col: a.a.col }, b: { row: a.b.row, col: a.b.col } } : null;
    case 'rack':
      return count(a.slot, 2) && isPos(a.at) ? { t: 'rack', slot: a.slot, at: { row: a.at.row, col: a.at.col } } : null;
    case 'pista':
    case 'canvi':
    case 'cadenes':
      return { t: a.t };
    default:
      return null;
  }
}

function parseStart(raw: unknown): NewGame | null {
  const s = raw as NewGame | null;
  if (!s || (s.kind !== 'diari' && s.kind !== 'entrenament') || !dateKey(s.day)) return null;
  if (!count(s.seed, 0xffffffff) || !count(s.rackSeed, 0xffffffff) || !SHAPES.includes(s.shape)) return null;
  // El repte del dia surt sempre de la data: no es fia de les llavors desades.
  if (s.kind === 'diari') return dailyStart(s.day);
  return { kind: s.kind, day: s.day, seed: s.seed, rackSeed: s.rackSeed, shape: s.shape };
}

export function parsePlay(raw: unknown): SavedPlay | null {
  const p = raw as SavedPlay | null;
  const start = parseStart(p?.start);
  const actions = parseActions(p?.actions);
  if (!p || !start || !actions) return null;
  return { start, version: p.version === RULES_VERSION ? RULES_VERSION : 'rcd-3', actions };
}

export function parseActions(raw: unknown): Action[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_ACTIONS) return null;
  const actions = raw.map(parseAction);
  return actions.some((a) => !a) ? null : actions as Action[];
}

/**
 * Reprodueix una partida desada. Les accions que no s'apliquen (no n'hi
 * hauria d'haver cap) es descarten.
 */
export function restore(play: SavedPlay): Game {
  let game = createGame(play.start);
  if (play.version && play.version !== RULES_VERSION) game.version = 'rcd-3';
  for (const action of play.actions) {
    const out = applyAction(game, action);
    if (out.ok) game = out.result.game;
  }
  return game;
}

/** La partida, per desar. */
export const savedPlay = (game: Game): SavedPlay => ({
  version: game.version,
  start: { kind: game.kind, day: game.day, seed: game.seed, rackSeed: game.rackSeed, shape: game.shape },
  actions: game.actions.map((a) => ({ ...a })),
});

function parseResult(raw: unknown): Result | null {
  const r = raw as Result | null;
  if (!r || typeof r !== 'object') return null;
  const start = parseStart(r);
  if (!start || !count(r.score, MAX_POINTS) || !count(r.direct, MAX_POINTS) || !count(r.chain, MAX_POINTS) || r.direct + r.chain !== r.score) return null;
  if (!Array.isArray(r.moves) || r.moves.length !== TOTAL_MOVES || !Array.isArray(r.actions)) return null;
  return {
    version: typeof r.version === 'string' ? r.version : RULES_VERSION,
    kind: start.kind,
    day: start.day,
    seed: start.seed,
    rackSeed: start.rackSeed,
    shape: start.shape,
    score: r.score,
    direct: r.direct,
    chain: r.chain,
    best: count(r.best, MAX_POINTS) ? r.best : 0,
    quartets: count(r.quartets, 99) ? r.quartets : 0,
    doubles: count(r.doubles, TOTAL_MOVES) ? r.doubles : 0,
    longestChain: count(r.longestChain, 99) ? r.longestChain : 0,
    rackPlays: count(r.rackPlays, TOTAL_MOVES) ? r.rackPlays : 0,
    startRack: Array.isArray(r.startRack) ? r.startRack : [],
    startJokers: Array.isArray(r.startJokers) ? r.startJokers.filter(isPos) : [],
    jokersIn: Array.isArray(r.jokersIn) ? r.jokersIn : [],
    helps: Array.isArray(r.helps) ? r.helps : [],
    moves: r.moves,
    actions: r.actions.map(parseAction).filter((a): a is Action => a !== null),
    at: typeof r.at === 'string' ? r.at : '',
  };
}

/** Llegeix el desat. Només es conserva el repte a mitges si és el d'avui i encara no s'ha acabat. */
export function parseStore(raw: string | null, today: string): RcdStore {
  const out = emptyStore();
  try {
    const data = JSON.parse(raw ?? '{}') as Partial<RcdStore>;
    out.sound = data.sound !== false;
    for (const [day, value] of Object.entries(data.daily ?? {})) {
      const result = parseResult(value);
      if (result && result.kind === 'diari' && result.day === day) out.daily[day] = result;
    }
    const play = parsePlay(data.play);
    if (play && play.start.kind === 'diari' && play.start.day === today && !out.daily[today]) out.play = play;
    const t = data.training;
    if (t && count(t.played) && count(t.best, MAX_POINTS)) out.training = { played: t.played, best: t.best, play: null };
    const tp = parsePlay(t?.play);
    if (tp?.start.kind === 'entrenament') out.training.play = tp;
    out.log = (Array.isArray(data.log) ? data.log : []).map(parseResult).filter((x): x is Result => x !== null).slice(0, LOG_SIZE);
  } catch {
    // Sense dades llegibles es comença de zero.
  }
  return out;
}

export function loadStore(today: string): RcdStore {
  try {
    return parseStore(localStorage.getItem(STORE_KEY), today);
  } catch {
    return emptyStore();
  }
}

export function saveStore(store: RcdStore): void {
  try {
    saveLocal(STORE_KEY, store);
  } catch {
    // La partida continua en memòria.
  }
}

/* ---------- Desar cada acció i acabar ---------- */

/** El resultat d'una partida acabada (o `null` si encara es juga). */
export function resultOf(game: Game, at = new Date().toISOString()): Result | null {
  if (!game.finished) return null;
  return {
    version: game.version,
    kind: game.kind,
    day: game.day,
    seed: game.seed,
    rackSeed: game.rackSeed,
    shape: game.shape,
    score: game.score,
    direct: game.direct,
    chain: game.chain,
    best: game.best,
    quartets: game.quartets,
    doubles: game.doubles,
    longestChain: game.longestChain,
    rackPlays: game.rackPlays,
    startRack: game.startRack.map((t) => ({ color: t.color, value: t.value, joker: t.special === 'comodi' })),
    startJokers: game.startJokers.map((p) => ({ ...p })),
    jokersIn: game.jokersIn.map((j) => ({ move: j.move, pos: { ...j.pos } })),
    helps: game.helpLog.map((h) => ({ ...h })),
    moves: game.record.map((m) => ({ ...m })),
    actions: game.actions.map((a) => ({ ...a })),
    at,
  };
}

/**
 * Desa la partida després d'una acció. La del dia, acabada, passa a ser el
 * resultat del dia (si encara no n'hi havia cap: mai se sobreescriu).
 */
export function storeGame(store: RcdStore, game: Game, at = new Date().toISOString()): RcdStore {
  const result = resultOf(game, at);
  if (game.kind === 'diari') {
    if (store.daily[game.day]) return { ...store, play: null };
    if (!result) return { ...store, play: savedPlay(game) };
    return { ...store, play: null, daily: { ...store.daily, [game.day]: result }, log: [result, ...store.log].slice(0, LOG_SIZE) };
  }
  if (!result) return { ...store, training: { ...store.training, play: savedPlay(game) } };
  return {
    ...store,
    training: { played: store.training.played + 1, best: Math.max(store.training.best, result.score), play: null },
    log: [result, ...store.log].slice(0, LOG_SIZE),
  };
}

/* ---------- Compartir ---------- */

/** «15/12/2026». */
export function shareDate(day: string): string {
  const [y, m, d] = day.split('-');
  return `${d}/${m}/${y}`;
}

/** El text per compartir: punts i fites, sense revelar el tauler. */
export function shareText(result: Result, url: string): string {
  const title = result.kind === 'diari' ? `🧩 RemiCrack del dia · ${shareDate(result.day)}` : '🧩 RemiCrack del dia · Entrenament';
  const lines = [
    title,
    `⭐ ${result.score} punts en ${TOTAL_MOVES} jugades`,
    `🏅 Millor jugada: ${result.best} · Quartets: ${result.quartets} · Dobles: ${result.doubles} · Cadena més llarga: ${result.longestChain}`,
    '',
    `Em superes? ${url}`,
  ];
  return lines.join('\n');
}

/* ---------- Historial ---------- */

/** L'historial complet, per baixar-lo en JSON. */
export function historyData(store: RcdStore, today: string) {
  return {
    joc: 'RemiCrack del dia',
    version: RULES_VERSION,
    exported: new Date().toISOString(),
    today,
    rules: { moves: MOVES, jokers: JOKERS, helps: HELPS, points: POINTS, multipliers: DAILY_MULTIPLIERS, chainBoost: CHAIN_BOOST, shapes: SHAPES },
    training: { played: store.training.played, best: store.training.best },
    games: store.log,
  };
}

export function exportHistory(store: RcdStore, today: string): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(historyData(store, today), null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `remicrack-del-dia-historial-${today}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
