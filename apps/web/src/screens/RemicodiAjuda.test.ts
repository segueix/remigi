import { describe, expect, it } from 'vitest';
import { RULES, feedback, isCode, tileHints } from '../remicodi/codi';
import { cluesOf, isLegalRow, knowledgeOf } from '../remicodi/regles';
import { EXAMPLE4_GUESSES, EXAMPLE4_SECRET, EXAMPLE3_GUESSES, EXAMPLE3_SECRET, EXAMPLE_GUESS, EXAMPLE_SECRET } from './RemicodiAjuda';

describe('l’exemple de «Com es juga»', () => {
  it('és matemàticament correcte: 2 al lloc, 1 en un altre lloc i 1 que no hi és', () => {
    expect(isCode([...EXAMPLE_SECRET], 10)).toBe(true);
    expect(isCode([...EXAMPLE_GUESS], 10)).toBe(true);
    expect(feedback(EXAMPLE_SECRET, EXAMPLE_GUESS)).toEqual({ green: 2, blue: 1, red: 1 });
    // Els passos ressalten, per ordre, les del seu lloc (1 vermell i 2 negre), la del lloc canviat (1 lila) i la que no hi és (2 groc).
    expect(tileHints(EXAMPLE_SECRET, EXAMPLE_GUESS)).toEqual(['green', 'blue', 'red', 'green']);
  });

  it('l’exemple fa servir el lila', () => {
    expect(EXAMPLE_SECRET).toContain(4);
  });
});

describe('l’exemple de les regles de 15 fitxes', () => {
  it('cada intent compleix la regla i l’intent 3 és l’excepció de les tres', () => {
    const secret = [...EXAMPLE3_SECRET];
    const guesses = EXAMPLE3_GUESSES.map((g) => [...g]);
    guesses.forEach((g, i) => expect(isLegalRow(knowledgeOf(cluesOf(secret, guesses.slice(0, i)), RULES[3]), g)).toBe(true));
    expect(tileHints(secret, guesses[0])).toEqual(['blue', 'blue', 'red', 'red']);
    expect(tileHints(secret, guesses[1])).toEqual(['green', 'green', 'green', 'red']);
    // Deixa fora el 3 groc, que era verd, i prova dues fitxes noves.
    const k = knowledgeOf(cluesOf(secret, guesses.slice(0, 2)), RULES[3]);
    expect(k.discovered).toHaveLength(3);
    expect(guesses[2]).not.toContain(12);
    expect(guesses[2].filter((id) => k.fresh.includes(id))).toHaveLength(2);
    expect(guesses[3]).toEqual(secret);
  });
});

it('l’exemple del dau mostra una còpia sobrera i després una parella confirmada', () => {
  const guesses = EXAMPLE4_GUESSES;
  const secret = EXAMPLE4_SECRET;
  guesses.forEach((g, i) => expect(isLegalRow(knowledgeOf(cluesOf(secret, guesses.slice(0, i)), RULES[4]), g)).toBe(true));
  expect(guesses.map(g => tileHints(secret, g))).toEqual([
    ['red', 'green', 'red', 'red'],
    ['green', 'green', 'blue', 'blue'],
    ['green', 'green', 'green', 'green'],
  ]);
});
