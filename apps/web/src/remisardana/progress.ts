import { createSeries, type Effort } from '../series/progress';

export interface Play extends Effort {
  /** Els grups i les escales que han marxat, per ordre. */
  route: number[][];
}
export const series = createSeries<Play>('remisardana', play => Array.isArray(play.route) && play.route.every(Array.isArray));
