import { describe, expect, it } from 'vitest';
import { isCode, tileHints } from '../remicodi/codi';
import { EXAMPLE_GUESS, EXAMPLE_SECRET } from './RemicodiAjuda';

describe('l’exemple de «Com es juga»', () => {
  it('és matemàticament correcte: verd, blau, vermell i verd, en aquest ordre', () => {
    expect(isCode([...EXAMPLE_SECRET])).toBe(true);
    expect(isCode([...EXAMPLE_GUESS])).toBe(true);
    // Pas 1: la primera és al seu lloc; pas 2: la segona hi és en un altre lloc; pas 3: la tercera no hi és.
    expect(tileHints(EXAMPLE_SECRET, EXAMPLE_GUESS)).toEqual(['green', 'blue', 'red', 'green']);
  });
});
