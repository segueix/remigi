import { describe, expect, it } from 'vitest';
import { feedback, isCode } from '../remicodi/codi';
import { EXAMPLE_GUESS, EXAMPLE_SECRET } from './RemicodiAjuda';

describe('l’exemple de «Com es juga»', () => {
  it('és matemàticament correcte: dues verdes, una taronja i una grisa', () => {
    expect(isCode([...EXAMPLE_SECRET])).toBe(true);
    expect(isCode([...EXAMPLE_GUESS])).toBe(true);
    expect(feedback(EXAMPLE_SECRET, EXAMPLE_GUESS)).toEqual({ green: 2, orange: 1, grey: 1 });
    // Pas 1: la primera és verda; pas 2: la segona és al faristol en un altre lloc; pas 3: la tercera no hi és.
    expect(EXAMPLE_GUESS[0]).toBe(EXAMPLE_SECRET[0]);
    expect(EXAMPLE_SECRET.indexOf(EXAMPLE_GUESS[1])).not.toBe(1);
    expect(EXAMPLE_SECRET).toContain(EXAMPLE_GUESS[1]);
    expect(EXAMPLE_SECRET).not.toContain(EXAMPLE_GUESS[2]);
    expect(EXAMPLE_GUESS[3]).toBe(EXAMPLE_SECRET[3]);
  });
});
