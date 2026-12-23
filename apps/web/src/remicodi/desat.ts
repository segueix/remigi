import { saveLocal } from '../storage/progress';
import { previousDay } from '../dia/daily';
import {
  CODE_LENGTH,
  MAX_SECONDS,
  MAX_TRIES,
  RULES,
  dailyCode,
  dailyRulesVersion,
  diceCode,
  formatDuration,
  gameStatus,
  isCode,
  seedCode,
  tileHints,
  validCopies,
  CODE_COLORS,
  type Mark,
  type RulesVersion,
} from './codi';
import { cluesOf, isLegalRow, knowledgeOf, sanitizeRow } from './regles';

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
 *
 * Cada partida porta la versió de les regles amb què es va començar
 * (`GameSpec.rules`): la 2 (10 fitxes) o la 3 (15 fitxes i la regla de
 * deducció), o la 4 (dau amb una parella opcional). Una partida no es reinterpreta mai amb unes altres regles.
 *
 * Des de les regles de 15 fitxes es desa a `remigi:remicodi:v3`. El desat
 * `v2` (16 de desembre de 2026, 10 fitxes) es passa sencer al nou: tot el que
 * no porta versió de regles és de la 2. Del desat `v1` (8, 10 o 12 fitxes)
 * només se'n conserven el so i els resultats del repte de cada dia
 * (`previous`), perquè la ratxa i les estadístiques continuïn. Els desats
 * vells no es toquen.
 */

export const STORE_KEY = 'remigi:remicodi:v3';
/** El desat de les 10 fitxes (no s'hi escriu més). */
export const V2_STORE_KEY = 'remigi:remicodi:v2';
/** El desat de les regles d'abans de les 10 fitxes (no s'hi escriu). */
export const LEGACY_STORE_KEY = 'remigi:remicodi:v1';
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
  /** Les regles de la partida (2: 10 fitxes; 3: 15 fitxes; 4: dau amb parella opcional). */
  rules: RulesVersion;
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

/** Un repte del dia jugat amb les regles d'abans: només compta per a la ratxa i les estadístiques. */
export interface PastDay {
  solved: boolean;
  tries: number;
  seconds: number;
}

export interface RemicodiStore {
  sound: boolean;
  /** El resultat del repte de cada dia. */
  daily: Record<string, Result>;
  /** Els reptes del dia jugats amb les regles d'abans (8, 10 o 12 fitxes i un marc per fitxa). */
  previous: Record<string, PastDay>;
  /** El repte d'avui a mitges. */
  play: Play | null;
  random: RandomStats & { play: Play | null };
  /** Totes les partides acabades, de la més nova a la més antiga. */
  log: Result[];
}

/** El repte d'un dia, amb les regles d'aquell dia. */
export function dailySpec(day: string): GameSpec {
  return { kind: 'diari', day, seed: 0, rules: dailyRulesVersion(day) };
}

/** El dau nou admet una parella. Les llavors desades mantenen sempre les regles d'origen. */
export function randomSpec(day: string, seed = randomSeed(), rules: RulesVersion = dailyRulesVersion(day) === 3 ? 4 : 2): GameSpec {
  return { kind: 'atzar', day, seed: seed >>> 0, rules };
}

/** Les regles d'una partida. */
export const rulesOf = (spec: Pick<GameSpec, 'rules'>) => RULES[spec.rules];

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

export function secretOf(spec: GameSpec): number[] {
  const tiles = rulesOf(spec).tiles;
  if (spec.kind === 'diari') return dailyCode(spec.day, tiles);
  return spec.rules === 4 ? diceCode(spec.seed) : seedCode(spec.seed, tiles);
}

/** Els intents segueixen les regles de la partida, un per un (només amb les pistes que es veien en cada moment). */
export function legalGuesses(spec: GameSpec, guesses: readonly number[][]): boolean {
  const rules = rulesOf(spec);
  if (!rules.deduction) return true;
  const secret = secretOf(spec);
  return guesses.every((g, i) => isLegalRow(knowledgeOf(cluesOf(secret, guesses.slice(0, i)), rules), g));
}

export function newPlay(spec: GameSpec): Play {
  return { spec, guesses: [], row: new Array(CODE_LENGTH).fill(null), marks: {}, undo: [], elapsedMs: 0, started: false };
}

export function emptyStore(): RemicodiStore {
  return { sound: true, daily: {}, previous: {}, play: null, random: { played: 0, won: 0, dist: new Array(MAX_TRIES).fill(0), play: null }, log: [] };
}

/* ---------- Validació del que es llegeix ---------- */

const dateKey = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const count = (n: unknown, max = Number.MAX_SAFE_INTEGER): n is number => Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) <= max;

/** Una especificació desada. Sense versió de regles, és de les 10 fitxes (la 2): així es va desar. */
function parseSpec(raw: unknown): GameSpec | null {
  const s = raw as Partial<GameSpec> | null;
  if (!s || (s.kind !== 'diari' && s.kind !== 'atzar') || !dateKey(s.day) || !count(s.seed, 0xffffffff)) return null;
  if (s.rules !== undefined && s.rules !== 2 && s.rules !== 3 && !(s.rules === 4 && s.kind === 'atzar')) return null;
  return { kind: s.kind, day: s.day, seed: s.kind === 'diari' ? 0 : s.seed, rules: s.rules ?? 2 };
}

function parseRow(raw: unknown, size: number, pair = false): (number | null)[] | null {
  if (!Array.isArray(raw) || raw.length !== CODE_LENGTH) return null;
  const tiles = raw.filter((v) => v !== null);
  if (!tiles.every((v) => count(v, size - 1)) || !validCopies(tiles, pair)) return null;
  return raw as (number | null)[];
}

export function parsePlay(raw: unknown): Play | null {
  const p = raw as Play | null;
  const spec = parseSpec(p?.spec);
  if (!p || !spec) return null;
  // Un repte a mitges amb unes regles que no són les del seu dia (una data d'activació canviada) no es reprèn.
  if (spec.kind === 'diari' && spec.rules !== dailyRulesVersion(spec.day)) return null;
  const rules = rulesOf(spec);
  const row = parseRow(p.row, rules.tiles, rules.pair);
  if (!row || !Array.isArray(p.guesses) || !p.guesses.every((g) => isCode(g, rules.tiles, CODE_LENGTH, rules.pair))) return null;
  // Una partida acabada ja és un resultat: no es reprèn. Uns intents que les regles no permeten, tampoc.
  const secret = secretOf(spec);
  if (gameStatus(secret, p.guesses) !== 'jugant' || !legalGuesses(spec, p.guesses)) return null;
  const marks: Record<number, Mark> = {};
  for (const [k, v] of Object.entries(p.marks ?? {})) {
    const id = Number(k);
    if (String(id) === k && count(id, rules.tiles - 1) && (v === 'no' || v === 'si')) marks[id] = v;
  }
  // La fila a mig fer, passada per les regles (per exemple, una verda que s'havia apartat continua fora).
  const k = knowledgeOf(cluesOf(secret, p.guesses), rules);
  const undo = Array.isArray(p.undo) ? p.undo.map((r) => parseRow(r, rules.tiles, rules.pair)).filter((r): r is (number | null)[] => r !== null).map((r) => sanitizeRow(k, r)).slice(-UNDO_SIZE) : [];
  return {
    spec,
    guesses: p.guesses.map((g) => [...g]),
    row: sanitizeRow(k, row),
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
  const rules = rulesOf(spec);
  if (!Array.isArray(r.guesses) || !r.guesses.every((g) => isCode(g, rules.tiles, CODE_LENGTH, rules.pair)) || r.guesses.length !== r.tries) return null;
  if (!legalGuesses(spec, r.guesses)) return null;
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
    out.previous = parsePrevious(data.previous);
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

function parsePrevious(raw: unknown): Record<string, PastDay> {
  const out: Record<string, PastDay> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [day, value] of Object.entries(raw as Record<string, PastDay>)) {
    if (!dateKey(day) || !value || typeof value.solved !== 'boolean' || !count(value.tries, MAX_TRIES) || value.tries < 1 || !count(value.seconds, MAX_SECONDS)) continue;
    out[day] = { solved: value.solved, tries: value.tries, seconds: value.seconds };
  }
  return out;
}

/**
 * El desat d'abans (`v1`), passat a les regles noves: el so i el resultat del
 * repte de cada dia (per a la ratxa). Les partides a mitges, les partides a
 * l'atzar i l'historial eren d'unes altres regles i no es conserven.
 */
export function migrateLegacy(raw: string | null): RemicodiStore {
  const out = emptyStore();
  try {
    const data = JSON.parse(raw ?? '{}') as { sound?: unknown; daily?: Record<string, PastDay> };
    out.sound = data.sound !== false;
    out.previous = parsePrevious(data.daily);
  } catch {
    // Sense dades llegibles es comença de zero.
  }
  return out;
}

/**
 * Llegeix el desat: el `v3` o, si encara no n'hi ha, el `v2` sencer (tot de
 * les regles de 10 fitxes) o el que es pugui aprofitar del `v1`.
 */
export function loadStore(today: string): RemicodiStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw !== null) return parseStore(raw, today);
    const v2 = localStorage.getItem(V2_STORE_KEY);
    if (v2 !== null) return parseStore(v2, today);
    return migrateLegacy(localStorage.getItem(LEGACY_STORE_KEY));
  } catch {
    return emptyStore();
  }
}

export function saveStore(store: RemicodiStore): void {
  try {
    saveLocal(STORE_KEY, store);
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

/**
 * Les estadístiques del repte del dia: ratxa de dies resolts seguits. Hi
 * compten també els reptes jugats amb les regles d'abans (`previous`).
 */
export function dailyStats(played: RemicodiStore['daily'], today: string, previous: RemicodiStore['previous'] = {}): Stats {
  const daily: Record<string, PastDay> = { ...previous, ...played };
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
  const title = result.spec.kind === 'diari' ? `🔐 RemiCodi · ${shareDate(result.spec.day)}` : '🔐 RemiCodi · Partida a l’atzar';
  const score = `🎯 ${result.solved ? result.tries : 'X'}/${MAX_TRIES} · ${formatDuration(result.seconds)}`;
  const rows = result.guesses.map((g) => tileHints(result.secret, g).map((h) => HINT_EMOJI[h]).join(''));
  const lines = [title, score, '', ...rows, ''];
  if (result.spec.kind === 'diari' && streak > 0) lines.push(`🔥 ${streak} ${streak === 1 ? 'dia' : 'dies seguits'}`);
  lines.push(`Em superes? ${url}`);
  return lines.join('\n');
}

/* ---------- Historial ---------- */

/** L'historial complet, per baixar-lo en JSON. */
export function historyData(store: RemicodiStore, today: string) {
  return {
    joc: 'RemiCodi',
    version: 3,
    exported: new Date().toISOString(),
    today,
    // Cada partida de `games` porta la versió de les regles a `spec.rules`.
    rules: Object.values(RULES).map((r) => ({
      version: r.version,
      tiles: r.tiles,
      colors: [...CODE_COLORS],
      numbers: r.numbers,
      length: CODE_LENGTH,
      maxTries: MAX_TRIES,
      hints: 'per fitxa',
      deduction: r.deduction,
      ...(r.pair && { maxPairs: 1 }),
    })),
    daily: dailyStats(store.daily, today, store.previous),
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
