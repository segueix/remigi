import type { PuzzleOutcome } from '../game/missedChances';

/**
 * Les estrelles de la Remigi TV. Només es guanyen fent els jeroglífics que la
 * TV ofereix durant la repetició d'una partida (vegeu `tv/jeroglifics.ts`):
 *
 * - 3 estrelles: resolt sense cap pista (un jeroglífic **perfecte**);
 * - 2 estrelles: resolt amb la primera pista (on van les fitxes);
 * - 1 estrella: resolt amb les dues pistes (també quines fitxes de la taula cal moure);
 * - 0 estrelles: no resolt (jugada curta, solució mirada o deixat a mitges).
 *
 * El «Ho veus?» (una jugada petita, amb rellotge) en dona com a molt 2:
 * 2 sense la pista, 1 amb la pista i 0 si no es resol.
 *
 * Es porta el compte de les estrelles, dels jeroglífics fets i dels
 * perfectes, la **ratxa** de perfectes seguits i el **rècord** de ratxa. Viu a
 * `localStorage` (si falla, es queda en memòria i no passa res) i, amb el
 * compte de Google, es puja a la classificació d'estrelles (`estrelles/{uid}`).
 */
export const STARS_KEY = 'remigi:estrelles';

/** Les pistes que es poden demanar: 0, 1 (on van) o 2 (i què cal moure). */
export const MAX_HINTS = 2;

/** Les insígnies: jeroglífics perfectes acumulats. */
export const STAR_BADGES: readonly number[] = [5, 10, 25];

/** Una ratxa ha de ser com a mínim d'aquests perfectes per celebrar-ne el rècord. */
export const MIN_RECORD_STREAK = 2;

export interface StarState {
  /** Estrelles guanyades en total. */
  stars: number;
  /** Jeroglífics de la TV fets (resolts o no). */
  puzzles: number;
  /** Jeroglífics perfectes (3 estrelles). */
  perfect: number;
  /** Perfectes seguits ara mateix. */
  streak: number;
  /** La ratxa més llarga de perfectes seguits. */
  bestStreak: number;
}

export const EMPTY_STARS: StarState = { stars: 0, puzzles: 0, perfect: 0, streak: 0, bestStreak: 0 };

/** Què s'ha fet: un jeroglífic (fins a 3 estrelles) o un «Ho veus?» (fins a 2). */
export type PuzzleKind = 'jeroglific' | 'repte';

/** El màxim d'estrelles de cada cosa. */
export const MAX_STARS: Record<PuzzleKind, number> = { jeroglific: 3, repte: 2 };

/**
 * Les estrelles segons com ha acabat i quantes pistes s'han fet servir: el
 * màxim sense pistes, una menys per pista i, resolt, com a mínim 1.
 */
export function starsFor(outcome: PuzzleOutcome, hints: number, kind: PuzzleKind = 'jeroglific'): number {
  if (outcome !== 'resolt') return 0;
  return Math.max(1, MAX_STARS[kind] - Math.min(Math.max(hints, 0), MAX_HINTS));
}

export interface StarResult {
  state: StarState;
  /** Les estrelles d'aquest jeroglífic. */
  earned: number;
  /** La ratxa de perfectes ha superat el rècord d'abans (i val la pena dir-ho). */
  newRecord: boolean;
  /** Insígnia aconseguida ara (5, 10 o 25 perfectes), si n'hi ha. */
  badge: number | null;
}

/**
 * Apunta un jeroglífic (o un «Ho veus?») fet. Només un jeroglífic de 3
 * estrelles és **perfecte** (i suma a la ratxa): així es compleix sempre
 * `perfect * 3 <= stars`, que la classificació (`firestore.rules`) comprova.
 * Un «Ho veus?» amb el màxim (`max`, 2 estrelles) no trenca la ratxa, però
 * tampoc no la fa créixer; amb menys, la trenca com qualsevol altre resultat.
 */
export function recordPuzzle(state: StarState, earned: number, max = 3): StarResult {
  const perfect = earned === 3;
  const keeps = !perfect && max < 3 && earned > 0 && earned === max;
  const streak = perfect ? state.streak + 1 : keeps ? state.streak : 0;
  const next: StarState = {
    stars: state.stars + earned,
    puzzles: state.puzzles + 1,
    perfect: state.perfect + (perfect ? 1 : 0),
    streak,
    bestStreak: Math.max(state.bestStreak, streak),
  };
  return {
    state: next,
    earned,
    newRecord: perfect && streak > state.bestStreak && streak >= MIN_RECORD_STREAK,
    badge: perfect && STAR_BADGES.includes(next.perfect) ? next.perfect : null,
  };
}

/** Les insígnies ja aconseguides. */
export function badgesOf(state: StarState): number[] {
  return STAR_BADGES.filter((count) => state.perfect >= count);
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 1_000_000;

export function parseStars(value: unknown): StarState {
  if (typeof value !== 'object' || value === null) return { ...EMPTY_STARS };
  const v = value as Record<string, unknown>;
  const pick = (key: keyof StarState) => (isCount(v[key]) ? (v[key] as number) : 0);
  const streak = pick('streak');
  return {
    stars: pick('stars'),
    puzzles: pick('puzzles'),
    perfect: pick('perfect'),
    streak,
    bestStreak: Math.max(pick('bestStreak'), streak),
  };
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function loadStars(store: Store | null): StarState {
  try {
    return parseStars(JSON.parse(store?.getItem(STARS_KEY) ?? 'null'));
  } catch {
    return { ...EMPTY_STARS };
  }
}

export function saveStars(store: Store | null, state: StarState): void {
  try {
    store?.setItem(STARS_KEY, JSON.stringify(state));
  } catch {
    // Sense emmagatzematge: les estrelles d'aquesta sessió es perden, el joc continua.
  }
}

/** «★★☆»: les estrelles guanyades d'un jeroglífic, de 0 a 3. */
export function starText(earned: number, max = 3): string {
  const n = Math.min(Math.max(earned, 0), max);
  return '★'.repeat(n) + '☆'.repeat(max - n);
}

/**
 * Ajunta les estrelles d'aquest aparell amb les del compte (`estrelles/{uid}`),
 * camp a camp, quedant-se el més alt: així, un aparell nou o un navegador
 * esborrat no rebaixa mai el que ja hi havia a la classificació. (Dos aparells
 * no se sumen: el compte porta el més alt de tots dos.)
 */
export function mergeStars(
  local: StarState,
  remote: { stars: number; perfect: number; bestStreak: number } | null,
): StarState {
  if (!remote) return local;
  const perfect = Math.max(local.perfect, remote.perfect);
  return {
    stars: Math.max(local.stars, remote.stars),
    puzzles: Math.max(local.puzzles, perfect),
    perfect,
    streak: local.streak,
    bestStreak: Math.max(local.bestStreak, remote.bestStreak, local.streak),
  };
}
