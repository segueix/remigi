import { describe, expect, it } from 'vitest';
import { feedback, isCode, tileHints } from '../remicodi/codi';
import { EXAMPLE_GUESS, EXAMPLE_SECRET } from './RemicodiAjuda';

describe('l’exemple de «Com es juga»', () => {
  it('és matemàticament correcte: 2 al lloc, 1 en un altre lloc i 1 que no hi és', () => {
    expect(isCode([...EXAMPLE_SECRET])).toBe(true);
    expect(isCode([...EXAMPLE_GUESS])).toBe(true);
    expect(feedback(EXAMPLE_SECRET, EXAMPLE_GUESS)).toEqual({ green: 2, blue: 1, red: 1 });
    // Els passos ressalten, per ordre, les del seu lloc (1 vermell i 2 negre), la del lloc canviat (1 lila) i la que no hi és (2 groc).
    expect(tileHints(EXAMPLE_SECRET, EXAMPLE_GUESS)).toEqual(['green', 'blue', 'red', 'green']);
  });

  it('l’exemple fa servir el lila', () => {
    expect(EXAMPLE_SECRET).toContain(4);
  });
});
