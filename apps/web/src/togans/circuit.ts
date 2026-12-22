import type { Level } from '../remigraons/puzzle';
import { LEVELS } from '../series/progress';
import levels from './levels';

// Sense cap arribada a la vista, tots aquests taulers són d’expert. Al circuit
// se’n veuen dues fins a la meitat i després una, i així queden de dificultat
// mitjana i mitjana-difícil.
const HALF = LEVELS / 2;
const circuit: Level[] = levels.slice(0, LEVELS).map(({ paths }, i) => {
  const color = i % paths.length;
  return { paths, visible: i < HALF ? [color, (color + 3) % paths.length].sort() : [color] };
});
export default circuit;
