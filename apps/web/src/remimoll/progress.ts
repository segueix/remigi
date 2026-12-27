import { createSeries, type Effort } from '../series/progress';
import type { Move } from './puzzle';

export interface Play extends Effort {
  /** Els moviments fets, per ordre. */
  moves: Move[];
}
export const series = createSeries<Play>('remimoll', play => Array.isArray(play.moves));
