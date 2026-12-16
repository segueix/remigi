import { previousDay } from '../dia/daily';
import {
  CODE_LENGTH,
  MAX_SECONDS,
  MAX_TRIES,
  dailyCode,
  tileHints,
  formatDuration,
  gameStatus,
  isCode,
  seedCode,
  TILE_COUNT,
  TILE_OPTIONS,
  isTileCount,
  type TileCount,
  type Mark,
} from './codi';

/*
 * El desat local del RemiCodi: la partida en curs (es desa després de cada
 * acció, amb les anotacions), els resultats del repte de cada dia, les
 * estadístiques de les partides a l'atzar (a part, sense ratxa ni
 * classificació) i un historial que es pot exportar en JSON.
 *
 * El faristol d'una partida surt sempre de la seva especificació (`GameSpec`):
 * el del dia, de la data; el de l'atzar, d'una llavor. Una llavor compartida
 * podrà servir més endavant per als desafiaments entre amics sense canviar
 * res d'aquí.
 */

export const STORE_KEY = 'remigi:remicodi:v1';
/** Resultats guardats a l'historial (els més recents). */
export const LOG_SIZE = 300;
/** Passos de «Desfés» que es conserven. */
export const UNDO_SIZE = 60;

export type GameKind = 'diari' | 'atzar';

export interface GameSpec {
  kind: GameKind;
  /** El dia del repte (o el dia en què es va treure la partida a l'atzar). */
  day: string;
  /** La llavor del faristol a l'atzar (0 al repte del dia). */
  seed: number;
  /** Les fitxes del joc: 8, 10 o 12 (les partides desades abans eren de 8). */
  tiles: TileCount;
}

export interface Play {
  spec: GameSpec;
  /** Els intents validats (no es poden tocar). */
  guesses: number[][];
  /** La fila que s'està omplint. */
  row: (number | null)[];
  marks: Record<number, Mark>;
  /** Les files anteriors, per a «Desfés» (només de la fila activa). */
  undo: (number | null)[][];
  /** Temps de joc acumulat (només amb la pantalla visible). */
  elapsedMs: number;
  /** El rellotge comença amb la primera acció. */
  started: boolean;
}

export interface Result {
  spec: GameSpec;
  solved: boolean;
  tries: number;
  seconds: number;
  guesses: number[][];
  secret: number[];
  /** Quan es va acabar (ISO). */
  at: string;
}

export interface RandomStats {
  played: number;
  won: number;
  /** Victòries per intents: la posició 0 és en 1 intent. */
  dist: number[];
}

export interface RemicodiStore {
  sound: boolean;
  /** La mida triada per a les partides noves (8, 10 o 12 fitxes). */
  tiles: TileCount;
  /** El resultat del repte de cada dia. */
  daily: Record<string, Result>;
  /** El repte d'avui a mitges. */
  play: Play | null;
  random: RandomStats & { play: Play | null };
  /** Totes les partides acabades, de la més nova a la més antiga. */
  log: Result[];
}

export function dailySpec(day: string, tiles: TileCount = TILE_COUNT): GameSpec {
  return { kind: 'diari', day, seed: 0, tiles };
}

export function randomSpec(day: string, tiles: TileCount = TILE_COUNT, seed = randomSeed()): GameSpec {
  return { kind: 'atzar', day, seed: seed >>> 0, tiles };
}

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

export function secretOf(spec: GameSpec): number[] {
  return spec.kind === 'diari' ? dailyCode(spec.day, spec.tiles) : seedCode(spec.seed, spec.tiles);
}

export function newPlay(spec: GameSpec): Play {
  return { spec, guesses: [], row: new Array(CODE_LENGTH).fill(null), marks: {}, undo: [], elapsedMs: 0, started: false };
}

export function emptyStore(): RemicodiStore {
  return { sound: true, tiles: TILE_COUNT, daily: {}, play: null, random: { played: 0, won: 0, dist: new Array(MAX_TRIES).fill(0), play: null }, log: [] };
}

/* ---------- Validació del que es llegeix ---------- */

const dateKey = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const count = (n: unknown, max = Number.MAX_SAFE_INTEGER): n is number => Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) <= max;

function parseSpec(raw: unknown): GameSpec | null {
  const s = raw as GameSpec | null;
  if (!s || (s.kind !== 'diari' && s.kind !== 'atzar') || !dateKey(s.day) || !count(s.seed, 0xffffffff)) return null;
  if (s.tiles !== undefined && !isTileCount(s.tiles)) return null;
  return { kind: s.kind, day: s.day, seed: s.kind === 'diari' ? 0 : s.seed, tiles: s.tiles ?? TILE_COUNT };
}

function parseRow(raw: unknown, size: number): (number | null)[] | null {
  if (!Array.isArray(raw) || raw.length !== CODE_LENGTH) return null;
  const tiles = raw.filter((v) => v !== null);
  if (!tiles.every((v) => count(v, size - 1)) || new Set(tiles).size !== tiles.length) return null;
  return raw as (number | null)[];
}

export function parsePlay(raw: unknown): Play | null {
  const p = raw as Play | null;
  const spec = parseSpec(p?.spec);
  if (!p || !spec) return null;
  const row = parseRow(p.row, spec.tiles);
  if (!row || !Array.isArray(p.guesses) || !p.guesses.every((g) => isCode(g, spec.tiles))) return null;
  // Una partida acabada ja és un resultat: no es reprèn.
  if (gameStatus(secretOf(spec), p.guesses) !== 'jugant') return null;
  const marks: Record<number, Mark> = {};
  for (const [k, v] of Object.entries(p.marks ?? {})) {
    const id = Number(k);
    if (String(id) === k && count(id, spec.tiles - 1) && (v === 'no' || v === 'si')) marks[id] = v;
  }
  const undo = Array.isArray(p.undo) ? p.undo.map((r) => parseRow(r, spec.tiles)).filter((r): r is (number | null)[] => r !== null).slice(-UNDO_SIZE) : [];
  return {
    spec,
    guesses: p.guesses.map((g) => [...g]),
    row,
    marks,
    undo,
    elapsedMs: count(p.elapsedMs, MAX_SECONDS * 1000) ? p.elapsedMs : 0,
    started: p.started === true || p.guesses.length > 0,
  };
}

export function parseResult(raw: unknown): Result | null {
  const r = raw as Result | null;
  const spec = parseSpec(r?.spec);
  if (!r || !spec || typeof r.solved !== 'boolean' || !count(r.tries, MAX_TRIES) || r.tries < 1 || !count(r.seconds, MAX_SECONDS)) return null;
  if (!Array.isArray(r.guesses) || !r.guesses.every((g) => isCode(g, spec.tiles)) || r.guesses.length !== r.tries) return null;
  const secret = secretOf(spec);
  const status = gameStatus(secret, r.guesses);
  if (status === 'jugant' || (status === 'guanyada') !== r.solved) return null;
  return { spec, solved: r.solved, tries: r.tries, seconds: r.seconds, guesses: r.guesses.map((g) => [...g]), secret, at: typeof r.at === 'string' ? r.at : '' };
}

/** Llegeix el desat. Només es conserva la partida del dia si és la d'avui. */
export function parseStore(raw: string | null, today: string): RemicodiStore {
  const out = emptyStore();
  try {
    const data = JSON.parse(raw ?? '{}') as Partial<RemicodiStore>;
    out.sound = data.sound !== false;
    if (isTileCount(data.tiles)) out.tiles = data.tiles;
    for (const [day, value] of Object.entries(data.daily ?? {})) {
      const result = parseResult(value);
      if (result && result.spec.kind === 'diari' && result.spec.day === day) out.daily[day] = result;
    }
    const play = parsePlay(data.play);
    if (play && play.spec.kind === 'diari' && play.spec.day === today && !out.daily[today]) out.play = play;
    const r = data.random;
    if (r && count(r.played) && count(r.won) && r.won <= r.played && Array.isArray(r.dist) && r.dist.length === MAX_TRIES && r.dist.every((n) => count(n))) {
      out.random = { played: r.played, won: r.won, dist: [...r.dist], play: null };
    }
    const randomPlay = parsePlay(r?.play);
    if (randomPlay?.spec.kind === 'atzar') out.random.play = randomPlay;
    out.log = (Array.isArray(data.log) ? data.log : []).map(parseResult).filter((x): x is Result => x !== null).slice(0, LOG_SIZE);
  } catch {
    // Sense dades llegibles es comença de zero.
  }
  return out;
}

export function loadStore(today: string): RemicodiStore {
  try {
    return parseStore(localStorage.getItem(STORE_KEY), today);
  } catch {
    return emptyStore();
  }
}

export function saveStore(store: RemicodiStore): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // La partida continua en memòria.
  }
}

/* ---------- Acabar una partida ---------- */

/** El resultat d'una partida acabada (o `null` si encara es juga). */
export function resultOf(play: Play, seconds: number, at = new Date().toISOString()): Result | null {
  const secret = secretOf(play.spec);
  const status = gameStatus(secret, play.guesses);
  if (status === 'jugant') return null;
  return {
    spec: play.spec,
    solved: status === 'guanyada',
    tries: play.guesses.length,
    seconds: Math.min(MAX_SECONDS, Math.max(1, Math.round(seconds))),
    guesses: play.guesses.map((g) => [...g]),
    secret,
    at,
  };
}

/** Desa un resultat: el del dia, al seu dia; el de l'atzar, a les estadístiques a part. */
export function recordResult(store: RemicodiStore, result: Result): RemicodiStore {
  const log = [result, ...store.log].slice(0, LOG_SIZE);
  if (result.spec.kind === 'diari') {
    if (store.daily[result.spec.day]) return store;
    return { ...store, daily: { ...store.daily, [result.spec.day]: result }, play: null, log };
  }
  const dist = [...store.random.dist];
  if (result.solved) dist[result.tries - 1]++;
  return {
    ...store,
    random: { played: store.random.played + 1, won: store.random.won + (result.solved ? 1 : 0), dist, play: null },
    log,
  };
}

/* ---------- Estadístiques ---------- */

export interface Stats {
  played: number;
  won: number;
  /** Percentatge de victòries, arrodonit. */
  winRate: number;
  dist: number[];
  /** Repte del dia: dies seguits resolts (fins avui o ahir). */
  current: number;
  best: number;
}

/** Les estadístiques del repte del dia: ratxa de dies resolts seguits. */
export function dailyStats(daily: RemicodiStore['daily'], today: string): Stats {
  const days = Object.keys(daily).filter((d) => d <= today).sort();
  const dist = new Array(MAX_TRIES).fill(0);
  let won = 0, best = 0, run = 0, last = '';
  for (const day of days) {
    const r = daily[day];
    if (!r.solved) {
      run = 0;
      last = '';
      continue;
    }
    won++;
    dist[r.tries - 1]++;
    run = last && last === previousDay(day) ? run + 1 : 1;
    best = Math.max(best, run);
    last = day;
  }
  const current = last === today || last === previousDay(today) ? run : 0;
  return { played: days.length, won, winRate: days.length ? Math.round((100 * won) / days.length) : 0, dist, current, best };
}

export function randomStats(random: RandomStats): Stats {
  return {
    played: random.played,
    won: random.won,
    winRate: random.played ? Math.round((100 * random.won) / random.played) : 0,
    dist: [...random.dist],
    current: 0,
    best: 0,
  };
}

/* ---------- Compartir ---------- */

const HINT_EMOJI = { green: '🟩', blue: '🟦', red: '🟥' } as const;

/** «15/12/2026». */
export function shareDate(day: string): string {
  const [y, m, d] = day.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * El text per compartir: el marc de cada fitxa de cada intent en emojis, en
 * ordre, sense cap fitxa (no revela el faristol), el temps, la ratxa i l'enllaç.
 */
export function shareText(result: Result, streak: number, url: string): string {
  const size = result.spec.tiles === TILE_COUNT ? '' : ` · ${result.spec.tiles} fitxes`;
  const title = (result.spec.kind === 'diari' ? `🔐 RemiCodi · ${shareDate(result.spec.day)}` : '🔐 RemiCodi · Partida a l’atzar') + size;
  const score = `🎯 ${result.solved ? result.tries : 'X'}/${MAX_TRIES} · ${formatDuration(result.seconds)}`;
  const rows = result.guesses.map((g) => tileHints(result.secret, g).map((h) => HINT_EMOJI[h]).join(''));
  const lines = [title, score, '', ...rows, ''];
  if (result.spec.kind === 'diari' && streak > 0) lines.push(`🔥 ${streak} ${streak === 1 ? 'dia' : 'dies seguits'}`);
  lines.push(`Em superes? ${url}`);
  return lines.join('\n');
}

export interface SizeStats {
  tiles: TileCount;
  played: number;
  won: number;
  /** Mitjana d'intents de les victòries (null si no n'hi ha cap). */
  meanTries: number | null;
  /** Mitjana de segons de les victòries. */
  meanSeconds: number | null;
}

/**
 * La comparativa de les tres mides amb totes les partides acabades (repte del
 * dia i atzar): per triar amb dades quina mida convé.
 */
export function sizeStats(log: readonly Result[]): SizeStats[] {
  return TILE_OPTIONS.map((tiles) => {
    const games = log.filter((r) => r.spec.tiles === tiles);
    const wins = games.filter((r) => r.solved);
    const mean = (f: (r: Result) => number) => (wins.length ? wins.reduce((a, r) => a + f(r), 0) / wins.length : null);
    return { tiles, played: games.length, won: wins.length, meanTries: mean((r) => r.tries), meanSeconds: mean((r) => r.seconds) };
  });
}

/* ---------- Historial ---------- */

/** L'historial complet, per baixar-lo en JSON. */
export function historyData(store: RemicodiStore, today: string) {
  return {
    joc: 'RemiCodi',
    version: 1,
    exported: new Date().toISOString(),
    today,
    rules: { tiles: store.tiles, tileOptions: [...TILE_OPTIONS], length: CODE_LENGTH, maxTries: MAX_TRIES },
    daily: dailyStats(store.daily, today),
    random: randomStats(store.random),
    games: store.log,
  };
}

export function exportHistory(store: RemicodiStore, today: string): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(historyData(store, today), null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `remicodi-historial-${today}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
