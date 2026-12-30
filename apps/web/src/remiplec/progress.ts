import { createSeries, type Effort } from '../series/progress';

export interface Play extends Effort {
  /** Les ratlles per on s'ha plegat, per ordre. */
  moves: number[];
}
export const series = createSeries<Play>('remiplec', play => Array.isArray(play.moves));
