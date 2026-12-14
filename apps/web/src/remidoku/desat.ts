import { previousDay } from '../dia/daily';
import { tileKey, type Puzzle, type Placement } from './remidoku';
import type { GameSpec } from './modes';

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

export function restoreBoard(p: Puzzle, spec: GameSpec, saved?: SavedPlay): SavedPlay {
  const fresh = { day: spec.day, seed: spec.seed, placed: p.start, notes: {}, hints: 0, moves: 0 };
  if (!saved || saved.day !== spec.day || saved.seed !== spec.seed) return fresh;
  const placed: Placement = {};
  const used = new Set<number>();
  for (const [k, id] of Object.entries(saved.placed)) {
    const c = Number(k);
    if (!p.open[c] || String(c) !== k || !count(id) || !p.pool[id] || used.has(id) || (p.clues[c] && p.clues[c] !== p.pool[id].n)) return fresh;
    placed[c] = id;
    used.add(id);
  }
  if (Object.values(p.start).some((id) => !used.has(id))) return fresh;
  const keys = new Set(p.pool.map(tileKey));
  const notes: SavedPlay['notes'] = {};
  for (const [k, list] of Object.entries(saved.notes ?? {})) {
    const c = Number(k);
    if (!p.open[c] || placed[c] !== undefined || !Array.isArray(list)) continue;
    const valid = [...new Set(list.filter((key) => keys.has(key)))].slice(0, 6);
    if (valid.length) notes[c] = valid;
  }
  return { ...fresh, placed, notes, moves: saved.moves, hints: saved.hints, elapsedMs: count(saved.elapsedMs) ? saved.elapsedMs : undefined };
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
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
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
