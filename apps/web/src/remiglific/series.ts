import { createSeries, type Effort } from '../series/progress';
import type { SingleCatalog } from './cataleg';
import levels from './levels';
import type { Play } from './partida';

/** La partida d’un nivell. `undos` compta els moviments de més. */
export interface LevelPlay extends Effort {
  /** Es comprova amb `parsePlay` quan ja s’ha baixat el catàleg. */
  play: Play;
}
export const series = createSeries<LevelPlay>('remiglific:nivells', ({ play }) => !!play && typeof play === 'object');

/** El registre de `RemiGlific-dau.json` de cada nivell. */
export const levelId = (index: number) => levels[index];
export const levelCatalog = () => import('./cataleg/RemiGlific-dau.json').then(m => m.default as SingleCatalog);
