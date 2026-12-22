import { createDice, type Effort } from '../series/progress';
import { soundOf } from '../series/store';

export interface Play extends Effort {
  /** Les colles que hi ha al tauler, per ordre. */
  colles: number[][];
}
/** El so d’abans, quan el RemiColles tenia nivells. */
export const previousSound = () => soundOf('remigi:remicolles:v1');
/** Les partides a l’atzar. El repte del dia es desa a `diari.ts`. */
export const series = createDice<Play>('remicolles', play => Array.isArray(play.colles) && play.colles.every(Array.isArray),
  () => previousSound().sound);
