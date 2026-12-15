import { generatePuzzle, LEVELS, hashSeed, type GenerateOptions, type LevelId } from './remidoku';
import { dailyPlan } from './diari';

export interface GameSpec {
  day: string;
  seed: number;
  level: LevelId;
  label: string;
  options: GenerateOptions;
}

/** Un sol nivell i repartiment per data, igual per a tothom (vegeu `dailyPlan`). */
export function dailySpec(day: string): GameSpec {
  const { level, clues, label } = dailyPlan(day);
  return { day, level, label, options: { clues }, seed: hashSeed(`remidoku-marc-v3-${day}`) };
}

export function puzzleFor(spec: GameSpec) {
  return generatePuzzle(LEVELS[spec.level], spec.seed, spec.options);
}

/** El nom del tauler a l'atzar. No diu el nivell: el dau sempre en treu un dels exigents. */
export const RANDOM_LABEL = 'Tauler a l’atzar';

/** Fitxes mínimes del tauler a l'atzar: tres de cada quatre taulers de 6 × 6 en tenen 20 o més. */
export const RANDOM_MIN_TILES = 20;

/**
 * El dau (el mateix del camí del RemiCrack): un tauler nou amb una llavor a
 * l'atzar, sempre del nivell més exigent, amb tres números fixos com els caps
 * de setmana i com a mínim `RANDOM_MIN_TILES` fitxes per posar.
 */
export function randomSpec(day: string): GameSpec {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  return { day, level: 'dificil', seed, label: RANDOM_LABEL, options: { clues: 3, minTiles: RANDOM_MIN_TILES } };
}
