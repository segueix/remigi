import { createSeries, type Effort } from '../series/progress';

export interface Play extends Effort {
  /** Les caselles per on ha passat el cap, per ordre. */
  route: number[];
}
export const series = createSeries<Play>('remieruga', play => Array.isArray(play.route));
