/**
 * La dificultat de RemiCrack s'adapta al jugador, nivell a nivell:
 *
 * - Un «grau» (`step`) mou les palanques alhora: l'ajuda de les peces noves
 *   (quantes surten encaixant amb les veïnes), la fracció del que fa un
 *   jugador automàtic que cal fer (l'objectiu) i, al final, els moviments.
 * - L'objectiu és una fracció (del 50 % al 115 %) del que fa de mitjana un
 *   jugador automàtic senzill amb aquella ajuda (`BOT_MEAN`): és assolible
 *   jugant bé, sense haver de ser perfecte, i no baixa mai en pujar de grau.
 *
 * - Cada família de formes (`nivells.ts`) multiplica l'objectiu per un factor
 *   (`FAMILY_FACTOR`): les formes que donen menys punts el tenen més baix. I
 *   els elements del nivell (`elements.ts`), pel seu (`elementsFactor`).
 *
 * Calibratge: `remicrack.test.ts`, `calibratge.test.ts` (i `docs/REMICRACK.md`).
 */
import type { Family } from './nivells';
import { elementsFactor, type ElementId } from './elements';

/** Moviments de cada nivell. */
export const BASE_MOVES = 20;
/** Moviments de més després de dos intents fallats seguits. */
export const EXTRA_MOVES = 3;

/**
 * Quant puja el grau en guanyar, segons les estrelles (★, ★★, ★★★): un nivell
 * passat just puja poc; un de passat de sobres, més. Perdre'l el baixa.
 */
export const STEP_UP = [0, 0.6, 1, 1.4] as const;
export const STEP_DOWN = 1.4;
/** El ritme de les darreres partides corregeix el grau: si guanyes gairebé sempre, puja més; si perds sovint, baixa més. */
export const RHYTHM_STEP = 0.4;
/** Quantes partides recorda el ritme i el percentatge de victòries que es busca (el 75–80 %). */
export const RECENT = 5;
export const WIN_RATE_HIGH = 0.85;
export const WIN_RATE_LOW = 0.6;
/**
 * Punts de mitjana en 20 moviments d'un jugador automàtic que tria a l'atzar
 * entre les jugades que combinen (un jugador poc expert), segons l'ajuda de
 * les peces noves, al quadrat de 9×9 de referència. Simulació de 60–80
 * partides per valor (desembre del 2026, amb els taulers rics, les jugades
 * dobles ×2/×3,5 i la cadena fins a ×3). Ara la mitjana i la mediana gairebé
 * coincideixen: la cadena ja no fa cues de més de 100.000 punts. El jugador
 * que tria la jugada amb més línies en fa un 60 % més sense ajuda.
 */
export const BOT_MEAN: readonly (readonly [help: number, points: number])[] = [
  [0, 30500],
  [0.05, 34900],
  [0.1, 39800],
  [0.15, 43000],
];

/**
 * La fracció del que fa el jugador automàtic a l'atzar que cal fer: el 50 %
 * al grau 0 (l'atzar passa 9 de cada 10 nivells) i el 115 % a partir del grau
 * 24 (`SHARE_STEPS`): llavors el que tria les jugades dobles en passa uns 8 de
 * cada 10 i l'atzar, gairebé cap. Al grau 12, uns 9 de 10 contra 5 o 6.
 * Abans (amb la cadena que multiplicava fins a ×13, la mitjana tenia una cua
 * molt llarga), el 32 % i el 55 %.
 */
export const START_SHARE = 0.5;
export const MAX_SHARE = 1.15;
export const SHARE_STEPS = 24;

/** L'ajuda: del 10 % al primer nivell fins a cap ajuda al grau 20. */
export function helpFor(step: number): number {
  return Math.max(0, 0.1 - 0.005 * step);
}

/** Interpola la taula del jugador automàtic per a una ajuda. */
export function botMean(help: number): number {
  const table = BOT_MEAN;
  if (help <= table[0]![0]) return table[0]![1];
  for (let i = 1; i < table.length; i++) {
    const [h1, p1] = table[i]!;
    const [h0, p0] = table[i - 1]!;
    if (help <= h1) return p0 + ((help - h0) / (h1 - h0)) * (p1 - p0);
  }
  return table[table.length - 1]![1];
}

const round10 = (n: number) => Math.round(n / 10) * 10;

const rawTarget = (step: number) => (START_SHARE + (MAX_SHARE - START_SHARE) * Math.min(1, step / SHARE_STEPS)) * botMean(helpFor(step));

/** L'objectiu del quadrat de 9×9 de referència a un grau: no baixa mai en pujar de grau. */
export function baseTarget(step: number): number {
  let best = rawTarget(step);
  for (let k = 0; k < step; k++) best = Math.max(best, rawTarget(k));
  return best;
}

/**
 * El ritme en dents de serra: a cada tanda de sis nivells, el cinquè és
 * difícil (objectiu un 10 % més alt) i el sisè, de descans (un 15 % més baix).
 * Després d'un nivell que costa, un premi.
 */
export type Rhythm = 'normal' | 'dificil' | 'descans';

export function rhythmOf(level: number): Rhythm {
  const k = level % 6;
  return k === 5 ? 'dificil' : k === 0 ? 'descans' : 'normal';
}

const RHYTHM_FACTOR: Record<Rhythm, number> = { normal: 1, dificil: 1.1, descans: 0.85 };

export interface LevelParams {
  target: number;
  moves: number;
  help: number;
  /** Pistes que es poden demanar en aquest nivell. */
  hints: number;
  rhythm: Rhythm;
}

/**
 * Les pistes es demanen amb un botó (no surten soles) i n'hi ha menys com més
 * amunt és el grau: 3 als primers graus, després 2 i 1, i cap a partir del
 * grau 12. Allà depèn només de l'habilitat.
 */
export function hintsFor(step: number): number {
  return Math.max(0, 2 - Math.floor(step / 4));
}

/**
 * Sense replà: quan l'objectiu ja és al sostre (grau 24), cada 6 graus
 * hi ha un moviment menys, fins a 16.
 */
export function movesFor(step: number): number {
  return BASE_MOVES - (step < SHARE_STEPS ? 0 : Math.min(4, 1 + Math.floor((step - SHARE_STEPS) / 6)));
}

/**
 * L'objectiu de cada forma, en vegades el del quadrat de 9×9 amb què es va
 * calibrar el grau: la mediana de punts de la forma sense ajuda (dos jugadors
 * automàtics, 60 partides) dividida per la del 9×9, arrodonida a 0,05.
 * Les formes de 8×8 fan punts molt diferents entre elles: el quadrat (1–5)
 * i el pont (1–4) en fan més; l'escala, poc. Recalculat al desembre del 2026
 * amb els taulers rics i les jugades dobles (abans, amb la cadena fins a ×13,
 * anaven del 0,2 a l'1,15). Vegeu `docs/REMICRACK.md`.
 */
export const FAMILY_FACTOR: Record<Family, number> = {
  quadrat: 0.9,
  octagon: 0.75,
  cercle: 0.65,
  piramide: 0.5,
  rectangle: 0.6,
  rombe: 0.55,
  creu: 0.55,
  copa: 0.6,
  marc: 0.55,
  pont: 0.8,
  embut: 0.55,
  arc: 0.6,
  finestres: 0.65,
  te: 0.75,
  rellotge: 0.6,
  ziga: 0.4,
  escaire: 0.5,
  escala: 0.3,
};

/**
 * Els paràmetres d'un nivell segons el grau, els intents fallats seguits, la
 * forma i el número de nivell (el ritme en dents de serra). Dos intents
 * fallats seguits donen 3 moviments de més; el tercer, a més, un objectiu un
 * 20 % més baix: ningú no es queda encallat.
 */
export function levelParams(step: number, fails = 0, family?: Family, level?: number, elements: readonly ElementId[] = []): LevelParams {
  const help = helpFor(step);
  const moves = movesFor(step) + (fails >= 2 ? EXTRA_MOVES : 0);
  const rhythm = level ? rhythmOf(level) : 'normal';
  const factor =
    (family ? FAMILY_FACTOR[family] : 1) * RHYTHM_FACTOR[rhythm] * elementsFactor(elements) * (fails >= 3 ? 0.8 : 1);
  return { target: round10(baseTarget(step) * factor), moves, help, hints: hintsFor(step), rhythm };
}

/** El progrés del jugador a RemiCrack (es desa a l'aparell). */
export interface Progress {
  step: number;
  fails: number;
  /** El nivell que toca jugar (1, 2, 3…). */
  level: number;
  /** La millor puntuació d'un nivell. */
  best: number;
  /** Les darreres partides (la més nova al final): les estrelles, o 0 si es va perdre. */
  recent: number[];
}

export const START_PROGRESS: Progress = { step: 0, fails: 0, level: 1, best: 0, recent: [] };

/**
 * Després d'un nivell, la dificultat s'adapta perquè el jugador guanyi al
 * voltant del 75–80 % de les vegades i sempre tingui ganes de fer el següent:
 *
 * - Guanyar puja el grau segons les estrelles (+0,6, +1 o +1,4); perdre el
 *   baixa (−1,4).
 * - El ritme de les darreres cinc partides ho corregeix: si n'has guanyat més
 *   del 85 %, cada victòria puja 0,4 més; si menys del 60 %, cada derrota
 *   baixa 0,4 més.
 * - Repetir un nivell ja superat no canvia res, només el rècord.
 */
export function afterLevel(progress: Progress, won: boolean, score: number, played = progress.level, stars = won ? 1 : 0): Progress {
  const best = Math.max(progress.best, score);
  if (played < progress.level) return { ...progress, best };
  // Només es passa de nivell amb una estrella com a mínim (arribar a l'objectiu).
  const passed = won && stars >= 1;
  const recent = [...(progress.recent ?? []), passed ? Math.min(3, stars) : 0].slice(-RECENT);
  const rate = recent.filter((s) => s > 0).length / recent.length;
  const full = recent.length >= 4;
  if (passed) {
    const up = STEP_UP[Math.min(3, stars)] + (full && rate > WIN_RATE_HIGH ? RHYTHM_STEP : 0);
    return { step: progress.step + up, fails: 0, level: progress.level + 1, best, recent };
  }
  const down = STEP_DOWN + (full && rate < WIN_RATE_LOW ? RHYTHM_STEP : 0);
  return { step: Math.max(0, progress.step - down), fails: progress.fails + 1, level: progress.level, best, recent };
}
