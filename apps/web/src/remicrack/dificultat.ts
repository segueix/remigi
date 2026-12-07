/**
 * La dificultat de RemiCrack s'adapta al jugador, nivell a nivell:
 *
 * - Un «grau» (`step`) mou tres palanques alhora: l'objectiu de punts, l'ajuda
 *   de les peces noves (quantes surten encaixant amb les veïnes) i, si cal,
 *   moviments de més.
 * - Passar un nivell puja el grau (+1: l'objectiu, un 5 % més amunt, i una mica
 *   menys d'ajuda); no passar-lo el baixa (−1,4: un 7 % més avall). Després de
 *   dos intents fallats seguits, 2 moviments de més. Cap salt no passa del 8 %.
 * - L'objectiu sempre queda per sota del que fa un jugador automàtic senzill
 *   amb aquella ajuda (vegeu `BOT_MEAN`): és assolible jugant bé, sense haver
 *   de ser perfecte.
 *
 * - Cada família de formes (`nivells.ts`) multiplica l'objectiu per un factor
 *   (`FAMILY_FACTOR`): les formes que donen menys punts el tenen més baix.
 *
 * Calibratge: `remicrack.test.ts`, `calibratge.test.ts` (i `docs/REMICRACK.md`).
 */
import type { Family } from './nivells';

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
/** Cada grau, l'objectiu creix un 5 %. */
export const GROWTH = 1.05;

/**
 * Punts de mitjana en 20 moviments d'un jugador automàtic que tria a l'atzar
 * entre les jugades que combinen (un jugador poc expert), segons l'ajuda de
 * les peces noves. Simulació de 24 partides per valor (desembre del 2026,
 * amb el multiplicador de cadena de Fibonacci i més daus després de les
 * cadenes). Les puntuacions tenen una cua molt llarga (alguna partida passa
 * dels 100.000), per això el sostre de l'objectiu és només una fracció petita
 * de la mitjana (`MAX_SHARE`).
 */
export const BOT_MEAN: readonly (readonly [help: number, points: number])[] = [
  [0, 58400],
  [0.05, 71200],
  [0.1, 82900],
  [0.15, 139400],
];

/** L'objectiu del primer nivell (grau 0): gairebé tothom el passa. */
export const BASE_TARGET = 6000;
/**
 * L'objectiu no passa mai d'aquesta fracció del que fa el jugador automàtic
 * sense ajuda: unes 20.400. Simulat: amb 20.000 i sense ajuda, el jugador a
 * l'atzar passa 21 de 24 nivells (el mateix 87 % que abans amb 10.200).
 */
export const MAX_SHARE = 0.35;

/** L'ajuda: del 15 % al primer nivell fins a cap ajuda al grau 30. */
export function helpFor(step: number): number {
  return Math.max(0, 0.15 - 0.005 * step);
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
  return Math.max(0, 3 - Math.floor(step / 4));
}

/**
 * Sense replà: quan l'objectiu ja és al sostre (cap al grau 26), cada 6 graus
 * hi ha un moviment menys, fins a 16.
 */
export function movesFor(step: number): number {
  return BASE_MOVES - (step < 26 ? 0 : Math.min(4, 1 + Math.floor((step - 26) / 6)));
}

/**
 * L'objectiu de cada forma, en vegades el del quadrat de 9×9 amb què es va
 * calibrar el grau: la mediana de punts de la forma sense ajuda (dos jugadors
 * automàtics, 60 partides) dividida per la del 9×9, arrodonida a 0,05.
 * Les formes de 8×8 fan menys punts, i molt diferents entre elles: el
 * rellotge (dos embuts) encadena molt; l'escala, poc. Vegeu `docs/REMICRACK.md`.
 */
export const FAMILY_FACTOR: Record<Family, number> = {
  quadrat: 0.45,
  octagon: 0.4,
  cercle: 0.3,
  piramide: 0.3,
  rectangle: 0.4,
  rombe: 0.45,
  creu: 0.4,
  copa: 0.4,
  marc: 0.4,
  pont: 0.65,
  embut: 0.4,
  arc: 0.5,
  finestres: 0.55,
  te: 0.75,
  rellotge: 1.2,
  ziga: 0.25,
  escaire: 0.3,
  escala: 0.15,
};

/**
 * Els paràmetres d'un nivell segons el grau, els intents fallats seguits, la
 * forma i el número de nivell (el ritme en dents de serra). Dos intents
 * fallats seguits donen 3 moviments de més; el tercer, a més, un objectiu un
 * 20 % més baix: ningú no es queda encallat.
 */
export function levelParams(step: number, fails = 0, family?: Family, level?: number): LevelParams {
  const help = helpFor(step);
  const moves = movesFor(step) + (fails >= 2 ? EXTRA_MOVES : 0);
  /*
   * Sostre: la fracció del que fa el jugador automàtic sense cap ajuda (el cas
   * més difícil), perquè l'objectiu no baixi mai en pujar de grau. Més enllà,
   * la dificultat la posen l'ajuda, que va minvant, i els moviments.
   */
  const reachable = botMean(0) * MAX_SHARE;
  const base = Math.min(BASE_TARGET * Math.pow(GROWTH, step), reachable);
  const rhythm = level ? rhythmOf(level) : 'normal';
  const factor = (family ? FAMILY_FACTOR[family] : 1) * RHYTHM_FACTOR[rhythm] * (fails >= 3 ? 0.8 : 1);
  return { target: round10(base * factor), moves, help, hints: hintsFor(step), rhythm };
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
  const recent = [...(progress.recent ?? []), won ? Math.max(1, Math.min(3, stars)) : 0].slice(-RECENT);
  const rate = recent.filter((s) => s > 0).length / recent.length;
  const full = recent.length >= 4;
  if (won) {
    const up = STEP_UP[Math.max(1, Math.min(3, stars))] + (full && rate > WIN_RATE_HIGH ? RHYTHM_STEP : 0);
    return { step: progress.step + up, fails: 0, level: progress.level + 1, best, recent };
  }
  const down = STEP_DOWN + (full && rate < WIN_RATE_LOW ? RHYTHM_STEP : 0);
  return { step: Math.max(0, progress.step - down), fails: progress.fails + 1, level: progress.level, best, recent };
}
