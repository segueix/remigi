/**
 * El que el Remidoku desa a l'aparell: el progrés de cada modalitat, els
 * resultats del diari, les preferències i la partida a mitges de cada mode
 * (es reprèn tal com es va deixar).
 *
 * La partida es desa amb la seva especificació (mode, nivell i llavor): el
 * trencaclosques es torna a generar igual. Si el generador canvia, la versió
 * ja no coincideix i la partida es descarta.
 */
import type { Placement } from './remidoku';
import type { GameSpec, ModeId } from './modes';

export const STORE_KEY = 'remigi:remidoku';
/** Puja-la quan el generador canviï: les partides a mitges d'abans es descarten. */
export const GENERATOR_VERSION = 1;

export interface SavedPlay {
  v: number;
  spec: GameSpec;
  placed: Placement;
  /** Candidats apuntats: casella → claus de fitxa. */
  notes: Record<number, string[]>;
  ms: number;
  hints: number;
  moves: number;
}

export interface DailyResult {
  ms: number;
  hints: number;
}

export interface RemidokuStore {
  /** Nivells de l'aventura superats (el següent és aquest + 1). */
  adventure: number;
  daily: Record<string, DailyResult>;
  /** El millor temps de l'exprés, en mil·lisegons. */
  expressBest: number | null;
  relaxSolved: number;
  masterSolved: number;
  sound: boolean;
  saved: Partial<Record<ModeId, SavedPlay>>;
}

export const EMPTY_STORE: RemidokuStore = {
  adventure: 0,
  daily: {},
  expressBest: null,
  relaxSolved: 0,
  masterSolved: 0,
  sound: true,
  saved: {},
};

const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback);

function validPlay(v: unknown): SavedPlay | null {
  if (!v || typeof v !== 'object') return null;
  const play = v as SavedPlay;
  if (play.v !== GENERATOR_VERSION || !play.spec || typeof play.spec.seed !== 'number') return null;
  if (!play.placed || typeof play.placed !== 'object') return null;
  return {
    v: play.v,
    spec: play.spec,
    placed: Object.fromEntries(
      Object.entries(play.placed).filter(([k, id]) => Number.isInteger(Number(k)) && Number.isInteger(id)),
    ) as Placement,
    notes: play.notes && typeof play.notes === 'object' ? play.notes : {},
    ms: num(play.ms),
    hints: num(play.hints),
    moves: num(play.moves),
  };
}

export function parseStore(raw: string | null): RemidokuStore {
  if (!raw) return { ...EMPTY_STORE, daily: {}, saved: {} };
  try {
    const data = JSON.parse(raw) as Partial<RemidokuStore>;
    const saved: Partial<Record<ModeId, SavedPlay>> = {};
    for (const [mode, play] of Object.entries(data.saved ?? {})) {
      const ok = validPlay(play);
      if (ok) saved[mode as ModeId] = ok;
    }
    const daily: Record<string, DailyResult> = {};
    for (const [day, r] of Object.entries(data.daily ?? {}))
      if (/^\d{4}-\d{2}-\d{2}$/.test(day) && r && typeof r === 'object') daily[day] = { ms: num(r.ms), hints: num(r.hints) };
    return {
      adventure: Math.floor(num(data.adventure)),
      daily,
      expressBest: typeof data.expressBest === 'number' && data.expressBest > 0 ? data.expressBest : null,
      relaxSolved: Math.floor(num(data.relaxSolved)),
      masterSolved: Math.floor(num(data.masterSolved)),
      sound: data.sound !== false,
      saved,
    };
  } catch {
    return { ...EMPTY_STORE, daily: {}, saved: {} };
  }
}

export function loadStore(): RemidokuStore {
  try {
    return parseStore(localStorage.getItem(STORE_KEY));
  } catch {
    return parseStore(null);
  }
}

export function saveStore(store: RemidokuStore): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // Sense espai o sense permís: es juga igual, però no es desa.
  }
}

/** Dies seguits resolts fins avui (o fins ahir, si avui encara no). */
export function dailyStreak(daily: Record<string, DailyResult>, today: string): number {
  const prev = (day: string) => {
    const [y, m, d] = day.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d - 1));
    return date.toISOString().slice(0, 10);
  };
  let day = daily[today] ? today : prev(today);
  let n = 0;
  while (daily[day]) {
    n++;
    day = prev(day);
  }
  return n;
}
