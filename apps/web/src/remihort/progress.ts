import { createSeries, type Effort } from '../series/progress';

export interface Play extends Effort {
  /** Els solcs sembrats, per ordre. */
  moves: number[];
}
export const series = createSeries<Play>('remihort', play => Array.isArray(play.moves));
