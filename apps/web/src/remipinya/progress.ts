import { createSeries, type Effort } from '../series/progress';

export { LEVELS } from '../series/progress';
export interface Play extends Effort {
  /** Les fitxes agafades de la pinya, per ordre. */
  route: number[];
}
export const series = createSeries<Play>('remipinya', play => Array.isArray(play.route));
export const { STORE_KEY, readProgress, loadStore } = series;
