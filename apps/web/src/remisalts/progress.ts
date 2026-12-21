import { createSeries, type Effort } from '../series/progress';

export { LEVELS } from '../series/progress';
export interface Play extends Effort {
  /** Les caselles visitades, per ordre. */
  route: number[];
}
export const series = createSeries<Play>('remisalts', play => Array.isArray(play.route));
export const { STORE_KEY, readProgress, loadStore } = series;
