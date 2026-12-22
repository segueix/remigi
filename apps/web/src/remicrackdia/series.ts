import { createSeries, type Effort } from '../series/progress';
import { parseActions } from './desat';
import levels from './levels';
import type { Action } from './motor';
import { levelStart, playLevel } from './nivells';

/** Les accions fetes. El tauler surt de tornar-les a jugar. */
export interface LevelPlay extends Effort {
  actions: Action[];
}
export const series = createSeries<LevelPlay>('remicrack-dia:nivells', ({ actions }) => !!parseActions(actions), { levels: levels.length });
export const goalOf = (index: number) => levels[index][1];

export function openLevel(index: number, play?: LevelPlay) {
  const start = levelStart(index, levels[index][0]);
  const game = play && playLevel(start, play.actions);
  if (game && game.score < goalOf(index)) return { game, spent: { hints: play.hints, undos: play.undos, elapsed: play.elapsed } };
  return { game: playLevel(start, [])!, spent: { hints: 0, undos: 0, elapsed: 0 } };
}
/** El tauler després de treure la darrera acció, o totes. */
export const replayLevel = (index: number, actions: Action[]) => playLevel(levelStart(index, levels[index][0]), actions)!;
