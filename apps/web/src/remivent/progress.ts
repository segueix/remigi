import { createSeries, type Effort } from '../series/progress';
import type { Wind } from './puzzle';

export { LEVELS } from '../series/progress';
export interface Play extends Effort {
  /** Els vents que han bufat, per ordre. */
  route: Wind[];
}
export const series = createSeries<Play>('remivent', play => Array.isArray(play.route));
export const { STORE_KEY, readProgress, loadStore } = series;
