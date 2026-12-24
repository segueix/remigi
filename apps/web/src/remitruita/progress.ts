import { createSeries, type Effort } from '../series/progress';

export interface Play extends Effort {
  /** Quantes fitxes s'han girat cada vegada, per ordre. */
  route: number[];
}
export const series = createSeries<Play>('remitruita', play => Array.isArray(play.route));
