import { generatePuzzle, hashSeed, LEVELS, type GenerateOptions, type LevelId } from './remidoku';

export interface GameSpec {
  day: string;
  seed: number;
  level: LevelId;
  label: string;
  options: GenerateOptions;
}

const DAYS = ['Diumenge', 'Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte'];

/** Un sol nivell i repartiment per data, igual per a tothom. */
export function dailySpec(day: string): GameSpec {
  const wd = new Date(day + 'T00:00:00Z').getUTCDay();
  const weekend = wd === 0 || wd === 6;
  const level = weekend || wd === 5 ? 'dificil' : 'normal';
  const options = { clues: weekend ? 3 : wd >= 3 ? 4 : 5 };
  return {
    day, level, options,
    label: `${DAYS[wd]} ${Number(day.slice(8))}/${Number(day.slice(5, 7))} · ${LEVELS[level].name}`,
    seed: hashSeed(`remidoku-marc-v3-${day}`),
  };
}

export function puzzleFor(spec: GameSpec) {
  return generatePuzzle(LEVELS[spec.level], spec.seed, spec.options);
}

export function practiceSpec(day: string, level: LevelId): GameSpec {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  return { day, level, seed, label: LEVELS[level].name,
    options: { clues: level === 'normal' ? 4 : 3 } };
}
