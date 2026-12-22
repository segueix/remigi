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
 * Una partida a l’atzar: 40 taulers de 5 × 5 amb tres números fixos, 50 de
 * 6 × 6 amb cinc i 50 més amb quatre. La data és fixa perquè la partida desada
 * no depengui del dia.
 */
export function diceSpec(index: number): GameSpec {
  return { day: '2026-12-24', level: index < 40 ? 'normal' : 'dificil', seed: levels[index],
    label: 'A l’atzar', options: { clues: index < 40 ? 3 : index < 90 ? 5 : 4 } };
}
