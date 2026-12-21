import { createSeries, type Effort } from '../series/progress';
import type { Move } from './puzzle';

export { LEVELS } from '../series/progress';
export interface Play extends Effort {
  /** Els moviments fets, per ordre. */
  history: Move[];
}
export const series = createSeries<Play>('remipiles', play => Array.isArray(play.history) && play.history.every(Array.isArray));
export const { STORE_KEY, readProgress, loadStore } = series;
