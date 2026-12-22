import levels from './levels';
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

/**
 * Un nivell: vint taulers de cada grau, de 5 × 5 amb cinc números fixos a
 * 6 × 6 amb tres. La data és fixa perquè la partida desada no depengui del dia.
 */
export function levelSpec(index: number): GameSpec {
  const grade = Math.floor(index / 20);
  return { day: '2026-12-23', level: grade < 3 ? 'normal' : 'dificil', seed: levels[index],
    label: 'Nivell ' + (index + 1), options: { clues: 5 - grade % 3 } };
}
