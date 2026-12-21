import { createSeries, type Effort } from '../series/progress';

export { LEVELS } from '../series/progress';
export interface Play extends Effort {
  /** Les colles que hi ha al tauler, per ordre. */
  colles: number[][];
}
export const series = createSeries<Play>('remicolles', play => Array.isArray(play.colles) && play.colles.every(Array.isArray));
export const { STORE_KEY, readProgress, loadStore } = series;
