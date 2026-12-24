/**
 * La dificultat de RemiCrack s'adapta al jugador, nivell a nivell:
 *
 * - Un «grau» (`step`) mou les palanques alhora: l'ajuda de les peces noves
 *   (quantes surten encaixant amb les veïnes), la fracció del que fa un
 *   jugador automàtic que cal fer (l'objectiu) i, al final, els moviments.
 * - L'objectiu és una fracció (del 50 % al 90 %) del que fa de mitjana un
 *   jugador automàtic senzill amb aquella ajuda (`BOT_MEAN`): és assolible
 *   jugant bé, sense haver de ser perfecte, i s’ajusta als moviments de base disponibles.
 *
 * - Cada família de formes (`nivells.ts`) multiplica l'objectiu per un factor
 *   (`FAMILY_FACTOR`): les formes que donen menys punts el tenen més baix. I
 *   els elements del nivell (`elements.ts`), pel seu (`elementsFactor`).
 *
 * Calibratge: `remicrack.test.ts`, `calibratge.test.ts` (i `docs/REMICRACK.md`).
 */
import { boardSizeOf, familyCells, type Family } from './nivells';
import { elementsFactor, type ElementId } from './elements';
import { CALIBRAT } from './calibrat';

/** Moviments de cada nivell. */
export const BASE_MOVES = 20;
/** Moviments de més després de dos intents fallats seguits. */
export const EXTRA_MOVES = 3;

/**
 * Quant puja el grau en guanyar, segons les estrelles (★, ★★, ★★★). Des del
 * desembre del 2026 les estrelles són més fàcils (`STAR_FACTORS`) i una
 * partida excepcional no fa saltar el nivell següent: entre ★ i ★★★ hi ha
 * poca diferència (abans, 0,6, 1 i 1,4). Pesa més la tendència
 * (`TREND_STEP`). Perdre'l el baixa.
 */
export const STEP_UP = [0, 0.5, 0.6, 0.7] as const;
export const STEP_DOWN = 1.4;
/** Si perds sovint, cada derrota baixa una mica més. */
export const RHYTHM_STEP = 0.4;
/**
 * La tendència: si de les darreres partides n'has guanyat més del 85 %, cada
 * victòria puja una mica més, segons les estrelles de mitjana d'aquelles
 * victòries (per estrella, 0,15: de 0,15 a 0,45).
 */
export const TREND_STEP = 0.15;
/** Quantes partides recorda el ritme i el percentatge de victòries que es busca (el 75–80 %). */
export const RECENT = 5;
export const WIN_RATE_HIGH = 0.85;
export const WIN_RATE_LOW = 0.6;
/**
 * Punts de mitjana en 20 moviments d'un jugador automàtic que tria a l'atzar
 * entre les jugades que combinen (un jugador poc expert), segons l'ajuda de
 * les peces noves, al quadrat de 9×9 de referència. Es mesura sol cada vegada
 * que canvia el motor del joc (`calibrat.ts`, `tools/recalibra-remicrack.ts`).
 * Des del desembre del 2026 (taulers rics, jugades dobles ×2/×3,5 i la cadena
 * fins a ×3) la mitjana i la mediana gairebé coincideixen, i el jugador que
 * tria la jugada amb més línies en fa un 60 % més sense ajuda.
 */
export const BOT_MEAN: readonly (readonly [help: number, points: number])[] = CALIBRAT.botMean;

/**
 * La fracció del que fa el jugador automàtic a l'atzar que cal fer: el 50 %
 * al grau 0 i el 90 % a partir del grau 24 (`SHARE_STEPS`). Amb l'1–3 i les
 * peces calmades, el 115 % d'abans era massa: als nivells reals, des del grau
 * 16 el de l'atzar en passava del 0 al 70 % i el que tria bé gairebé no feia
 * ★★★; una persona, entremig, costava que arribés a una estrella. Abans (amb
 * la cadena que multiplicava fins a ×13), el 32 % i el 55 %.
 */
export const START_SHARE = 0.5;
export const MAX_SHARE = 0.9;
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

/** La fracció del que fa el jugador automàtic que es demana a un grau (del 50 % al 90 %). */
export const targetShare = (step: number) => START_SHARE + (MAX_SHARE - START_SHARE) * Math.min(1, step / SHARE_STEPS);

const rawTarget = (step: number) => targetShare(step) * botMean(helpFor(step));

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

export function rhythmOf(level: number, numbers = 3): Rhythm {
  const k = level % 6;
  // Un nivell Supercrack (més números) no és mai de descans.
  return k === 5 ? 'dificil' : k === 0 && numbers <= 3 ? 'descans' : 'normal';
}

export const RHYTHM_FACTOR: Record<Rhythm, number> = { normal: 1, dificil: 1.1, descans: 0.85 };

/**
 * La fracció per als objectius dels nivells (`objectius.ts`): la del grau,
 * amb el ritme del nivell i, al tercer intent fallat, un 20 % menys (com
 * l'objectiu de punts).
 */
export function objectiveShare(step: number, fails = 0, level?: number, numbers = 3, family?: Family): number {
  // Amb més números (els nivells molt difícils) es combina menys: l'objectiu baixa com els punts.
  return targetShare(step) * RHYTHM_FACTOR[level ? rhythmOf(level, numbers) : 'normal'] * (fails >= 3 ? 0.8 : 1) * numbersFactor(numbers, family);
}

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
 * automàtics, 60 partides) dividida per la del 9×9, arrodonida a 0,05. Es
 * mesura sol (`calibrat.ts`). Les formes de 8×8 fan punts molt diferents
 * entre elles: el quadrat i el pont en fan més; l'escala, poc.
 */
export const FAMILY_FACTOR = CALIBRAT.familyFactor as Readonly<Record<Family, number>>;
/** Una forma nova que encara no s'ha calibrat: un factor mitjà. */
const NEW_FAMILY_FACTOR = 0.6;

/**
 * L'objectiu amb més números (els nivells Supercrack, `isSupercrack`): els punts que fan els robots amb fitxes de
 * l'1 a N, en vegades els de l'1 al 3, per a la mida del tauler (`calibrat.ts`, claus `petit4`, `gran6`…).
 */
export function numbersFactor(numbers: number, family?: Family): number {
  if (numbers <= 3) return 1;
  const size = boardSizeOf(family ? familyCells(family) : 64);
  return CALIBRAT.numbersFactor[`${size}${numbers}`] ?? 0.7;
}

/**
 * Els paràmetres d'un nivell segons el grau, els intents fallats seguits, la
 * forma i el número de nivell (el ritme en dents de serra). Dos intents
 * fallats seguits donen 3 moviments de més; el tercer, a més, un objectiu un
 * 20 % més baix: ningú no es queda encallat.
 */
export function levelParams(
  step: number,
  fails = 0,
  family?: Family,
  level?: number,
  elements: readonly ElementId[] = [],
  numbers = 3,
): LevelParams {
  const help = helpFor(step);
  const moves = movesFor(step) + (fails >= 2 ? EXTRA_MOVES : 0);
  const rhythm = level ? rhythmOf(level, numbers) : 'normal';
  // Les cadenes addicionals dels Supercrack ja recuperen part dels punts.
  // A l’escala estreta amb quatre números hi ha poques cadenes. Apliquem
  // tota la reducció de moviments als punts i conservem el ritme del nivell.
  const recuperaPunts = numbers > 3 && !(family === 'escala' && numbers === 4);
  const moveShare = 1 - (1 - movesFor(step) / BASE_MOVES) * (recuperaPunts ? 0.5 : 1);
  const factor =
    (family ? (FAMILY_FACTOR[family] ?? NEW_FAMILY_FACTOR) : 1) *
    RHYTHM_FACTOR[rhythm] *
    elementsFactor(elements) *
    numbersFactor(numbers, family) *
    (fails >= 3 ? 0.8 : 1);
  return { target: round10(baseTarget(step) * factor * moveShare), moves, help, hints: hintsFor(step), rhythm };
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
 * - Guanyar puja el grau segons les estrelles (+0,5, +0,6 o +0,7); perdre el
 *   baixa (−1,4). Amb el sistema en equilibri, es guanya un 70–75 % de les
 *   vegades.
 * - La tendència de les darreres cinc partides pesa més que un resultat
 *   aïllat: si n'has guanyat més del 85 %, cada victòria puja de 0,15 a 0,45
 *   més (segons les estrelles de mitjana); si menys del 60 %, cada derrota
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
    const wins = recent.filter((s) => s > 0);
    const meanStars = wins.reduce((sum, s) => sum + s, 0) / Math.max(1, wins.length);
    const up = STEP_UP[Math.min(3, stars)] + (full && rate > WIN_RATE_HIGH ? TREND_STEP * meanStars : 0);
    return { step: progress.step + up, fails: 0, level: progress.level + 1, best, recent };
  }
  const down = STEP_DOWN + (full && rate < WIN_RATE_LOW ? RHYTHM_STEP : 0);
  return { step: Math.max(0, progress.step - down), fails: progress.fails + 1, level: progress.level, best, recent };
}
