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
 * Calibratge: `remicrack.test.ts` (i `docs/REMICRACK.md`).
 */

/** Moviments de cada nivell. */
export const BASE_MOVES = 20;
/** Moviments de més després de dos intents fallats seguits. */
export const EXTRA_MOVES = 2;

/** Quant puja i baixa el grau. */
export const STEP_UP = 1;
export const STEP_DOWN = 1.4;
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

export interface LevelParams {
  target: number;
  moves: number;
  help: number;
  /** Pistes que es poden demanar en aquest nivell. */
  hints: number;
}

/**
 * Les pistes es demanen amb un botó (no surten soles) i n'hi ha menys com més
 * amunt és el grau: 3 als primers graus, després 2 i 1, i cap a partir del
 * grau 12. Allà depèn només de l'habilitat.
 */
export function hintsFor(step: number): number {
  return Math.max(0, 3 - Math.floor(step / 4));
}

/** Els paràmetres d'un nivell segons el grau i els intents fallats seguits. */
export function levelParams(step: number, fails = 0): LevelParams {
  const help = helpFor(step);
  const moves = BASE_MOVES + (fails >= 2 ? EXTRA_MOVES : 0);
  /*
   * Sostre: la fracció del que fa el jugador automàtic sense cap ajuda (el cas
   * més difícil), perquè l'objectiu no baixi mai en pujar de grau. Més enllà,
   * la dificultat la posa l'ajuda, que va minvant. Els moviments de més no
   * canvien l'objectiu: el fan més fàcil.
   */
  const reachable = botMean(0) * MAX_SHARE;
  const target = Math.min(BASE_TARGET * Math.pow(GROWTH, step), reachable);
  return { target: round10(target), moves, help, hints: hintsFor(step) };
}

/** El progrés del jugador a RemiCrack (es desa a l'aparell). */
export interface Progress {
  step: number;
  fails: number;
  /** El nivell que toca jugar (1, 2, 3…). */
  level: number;
  /** La millor puntuació d'un nivell. */
  best: number;
}

export const START_PROGRESS: Progress = { step: 0, fails: 0, level: 1, best: 0 };

/** Després d'un nivell: guanyat, una mica més difícil; perdut, una mica més fàcil. */
export function afterLevel(progress: Progress, won: boolean, score: number): Progress {
  const best = Math.max(progress.best, score);
  if (won) return { step: progress.step + STEP_UP, fails: 0, level: progress.level + 1, best };
  return { step: Math.max(0, progress.step - STEP_DOWN), fails: progress.fails + 1, level: progress.level, best };
}
