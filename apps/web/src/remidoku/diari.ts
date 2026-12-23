import { saveLocal } from '../storage/progress';
import { previousDay } from '../dia/daily';
import type { LevelId, Placement } from './remidoku';

/*
 * El RemiDoku del dia sense el generador: el pla de cada data i el desat
 * local. L'inici (el bàner «RemiDoku del dia») només necessita això, i així
 * el generador continua dins del tros que es baixa en obrir el joc.
 */

// La versió amb intercanvis té un tauler diferent. Conservem intacte el desat anterior.
export const STORE_KEY = 'remigi:remidoku:diari:v4';

export interface DailyResult {
  hints: number;
  moves: number;
  minimum?: number;
  seconds?: number;
}

export interface SavedPlay extends DailyResult {
  day: string;
  seed: number;
  elapsedMs?: number;
  placed: Placement;
  notes: Record<number, string[]>;
}

export interface RemidokuStore {
  daily: Record<string, DailyResult>;
  sound: boolean;
  games: Record<string, SavedPlay>;
  archive: Record<string, DailyResult>;
}

/** El nom de cada nivell, tal com surt a la partida del dia. */
export const LEVEL_NAMES: Record<LevelId, string> = { normal: 'Mitjà', dificil: 'Difícil' };

/** La mida del tauler de cada nivell (quadrat). */
export const LEVEL_SIZES: Record<LevelId, number> = { normal: 5, dificil: 6 };

const DAYS = ['Diumenge', 'Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte'];

export interface DailyPlan {
  level: LevelId;
  /** Màxim de números fixos (un per fila com a molt). */
  clues: number;
  size: number;
  weekday: string;
  /** «Dimarts 15/12 · Mitjà». */
  label: string;
}

/**
 * El nivell de cada dia, igual per a tothom: mitjà de dilluns a dijous i
 * difícil de divendres a diumenge, amb menys números fixos cap al cap de setmana.
 */
export function dailyPlan(day: string): DailyPlan {
  const wd = new Date(day + 'T00:00:00Z').getUTCDay();
  const weekend = wd === 0 || wd === 6;
  const level: LevelId = weekend || wd === 5 ? 'dificil' : 'normal';
  return {
    level,
    clues: weekend ? 3 : wd >= 3 ? 4 : 5,
    size: LEVEL_SIZES[level],
    weekday: DAYS[wd],
    label: `${DAYS[wd]} ${Number(day.slice(8))}/${Number(day.slice(5, 7))} · ${LEVEL_NAMES[level]}`,
  };
}

const count = (n: unknown) => Number.isSafeInteger(n) && Number(n) >= 0;
const dateKey = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

export function parseStore(raw: string | null): RemidokuStore {
  const out: RemidokuStore = { daily: {}, archive: {}, games: {}, sound: true };
  try {
    const data = JSON.parse(raw ?? '{}') as RemidokuStore;
    out.sound = data.sound !== false;
    for (const group of ['daily', 'archive'] as const) {
      for (const [k, r] of Object.entries(data[group] ?? {})) {
        if (dateKey(k) && r && count(r.hints) && count(r.moves))
          out[group][k] = { hints: r.hints, moves: r.moves, seconds: count(r.seconds) ? r.seconds : undefined, minimum: count(r.minimum) ? r.minimum : undefined };
      }
    }
    for (const [day, s] of Object.entries(data.games ?? {})) {
      if (s && dateKey(day) && day === s.day && count(s.seed) && count(s.moves) && count(s.hints)
          && s.placed && typeof s.placed === 'object' && !out.daily[day] && !out.archive[day]) out.games[day] = s;
    }
  } catch {
    // Sense dades llegibles es comença de zero.
  }
  return out;
}

export function loadStore(today: string): RemidokuStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw !== null) return parseStore(raw);
    const previous = localStorage.getItem('remigi:remidoku:diari:v3') ?? localStorage.getItem('remigi:remidoku:diari:v2');
    if (previous !== null) return { ...parseStore(previous), games: {} };
    const old = JSON.parse(localStorage.getItem('remigi:remidoku') ?? '{}');
    const data = parseStore(null);
    data.sound = old.sound !== false;
    // Els dies anteriors sumen a la ratxa. No competeixen amb les regles noves.
    for (const day of Object.keys(old.daily ?? {})) {
      if (dateKey(day) && day < today) data.daily[day] = { moves: 0, hints: 0 };
    }
    return data;
  } catch {
    return parseStore(null);
  }
}

export function saveStore(store: RemidokuStore): void {
  try {
    saveLocal(STORE_KEY, store);
  } catch {
    // La partida continua en memòria.
  }
}

export function streaks(daily: RemidokuStore['daily'], today: string) {
  let best = 0, run = 0, last = '';
  for (const day of Object.keys(daily).filter((d) => d <= today).sort()) {
    run = last === previousDay(day) ? run + 1 : 1;
    best = Math.max(best, run);
    last = day;
  }
  return { current: last === today || last === previousDay(today) ? run : 0, best };
}

/** 10.000 punts teòrics al mínim de moviments, amb 10 segons per moviment. */
export function scoreFor({ moves, minimum, seconds }: DailyResult): number | undefined {
  if (!minimum || seconds === undefined || moves < minimum || seconds < 0) return undefined;
  return Math.floor(100000 * minimum / (10 * moves + seconds));
}

export function formatTime(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** El que diu el bàner de l'inici del RemiDoku d'avui. */
export interface DailySummary {
  plan: DailyPlan;
  result: DailyResult | null;
  /** La partida d'avui és a mitges: els moviments que porta. */
  inProgress: number | null;
  streak: number;
  best: number;
  score: number | undefined;
}

export function dailySummary(today: string, store: RemidokuStore = loadStore(today)): DailySummary {
  const result = store.daily[today] ?? null;
  const saved = store.games[today];
  const { current, best } = streaks(store.daily, today);
  return {
    plan: dailyPlan(today),
    result,
    inProgress: !result && saved ? saved.moves : null,
    streak: current,
    best,
    score: result ? scoreFor(result) : undefined,
  };
}
