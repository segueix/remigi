import { createSeries, type Effort } from '../series/progress';
import { LEVELS as SLIDES, previousSound } from '../togans/progress';
import { LEVELS } from './progress';
import type { Paths } from './puzzle';

export interface Snapshot {
  rows: Paths;
  history: Paths[];
}
/** Si hi ha una prova, `rows` i `history` guarden el tauler d’abans de començar-la. */
export interface Play extends Effort, Snapshot {
  trial: Snapshot | null;
}

const shaped = ({ rows, history }: Partial<Play>) => Array.isArray(rows) && Array.isArray(history);
export const stairs = createSeries<Play>('remigraons', shaped, { levels: LEVELS });
export const slides = createSeries<Play>('togans', shaped, { levels: SLIDES, version: 'v3', sound: (): boolean => previousSound().sound });
