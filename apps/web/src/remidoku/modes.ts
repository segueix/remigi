import { generatePuzzle, hashSeed, LEVELS, type GenerateOptions, type LevelId } from './remidoku';

export interface GameSpec {
  day: string;
  seed: number;
  level: LevelId;
  label: string;
  options: GenerateOptions;
}

const DAYS = ['Diumenge', 'Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte'];

/** El mínim depèn dels intercanvis i dels buits. No depèn del jugador ni del dispositiu. */
export function dailySpec(day: string): GameSpec {
  const wd = new Date(day + 'T00:00:00Z').getUTCDay();
  const weekend = wd === 0 || wd === 6;
  const level = weekend || wd === 5 ? 'dificil' : 'normal';
  const options = weekend ? { swaps: 6, blanks: 5 }
    : wd === 5 ? { swaps: 5, blanks: 5 }
    : wd >= 3 ? { swaps: 4, blanks: 4 }
    : { swaps: 3, blanks: 4 };
  return {
    day, level, options,
    label: `${DAYS[wd]} ${Number(day.slice(8))}/${Number(day.slice(5, 7))} · ${LEVELS[level].name}`,
    seed: hashSeed(`remidoku-veines-v2-${day}`),
  };
}

export function puzzleFor(spec: GameSpec) {
  return generatePuzzle(LEVELS[spec.level], spec.seed, spec.options);
}
