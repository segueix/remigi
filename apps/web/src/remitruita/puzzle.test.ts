import { describe, expect, it } from 'vitest';
import { LEVELS, MILESTONE } from '../series/progress';
import levels from './levels';
import { atLeast, canServe, decode, encode, flip, flipped, replay, served, solve, SPARE, type Pile } from './puzzle';

const all = levels.map(decode);

/** El mínim de girs mirant totes les piles, sense cap drecera. */
function shortest(pile: Pile, most: number) {
  let layer = [pile];
  const seen = new Set([pile.join()]);
  for (let girs = 0; girs <= most; girs++) {
    if (layer.some(now => !now.length)) return girs;
    layer = layer.flatMap(now => now.slice(1).map((_, i) => flipped(now, i + 2))).filter(next => {
      const key = next.join();
      return !seen.has(key) && seen.add(key);
    });
  }
  return Infinity;
}

describe('RemiTruita', () => {
  it('troba les fitxes de seguides que fan un grup o una escala per ordre', () => {
    expect(served([5, 13, 12, 11, 28])).toEqual([13, 12, 11]);
    expect(served([1, 2, 3, 4, 28])).toEqual([1, 2, 3, 4]);
    expect(served([7, 27, 17, 5])).toEqual([7, 27, 17]);
    // Desordenades no valen, ni tampoc dues.
    expect(served([1, 3, 2, 14, 24, 5])).toEqual([]);
    // Una fitxa pot ser el final d'una combinació i el principi d'una altra.
    expect(served([1, 2, 3, 13, 23])).toEqual([1, 2, 3, 13, 23]);
  });

  it('capgira les de sobre de la pala i les que cauen poden fer combinacions noves', () => {
    expect(flip([1, 2, 13, 24], 3)).toEqual([[13, 2, 1, 24]]);
    // Marxen els nous i les escales de sobre i de sota es toquen.
    expect(flip([19, 9, 3, 29, 39, 4, 5], 3)).toEqual([[3, 9, 19, 29, 39, 4, 5], [3, 4, 5], []]);
    expect(flipped([1, 2, 13, 24], 4)).toEqual([24, 13, 2, 1]);
  });

  it('sap quan les fitxes ja no es poden repartir totes', () => {
    expect(canServe([])).toBe(true);
    expect(canServe([3, 1, 2])).toBe(true);
    expect(canServe([3, 1, 2, 14])).toBe(false);
    // El 5 blau només pot anar amb els cincs, i l'escala es queda amb tres.
    expect(canServe([5, 15, 25, 2, 3, 4])).toBe(true);
    // Cinc de seguides no poden marxar mai juntes.
    expect(canServe([1, 2, 3, 4, 5])).toBe(false);
  });

  it('la cerca troba el mínim de girs de debò', () => {
    const small = all.filter(level => level.pile.length < 10 && level.shortest < 5);
    expect(small.length).toBeGreaterThan(10);
    for (const { pile, shortest: least } of small) expect(shortest(pile, 5)).toBe(least);
    // La cota no pot passar mai del mínim.
    for (const { pile, shortest: least } of all) expect(atLeast(pile)).toBeLessThanOrEqual(least);
    // Sense prou girs, no hi ha camí.
    expect(solve(all[0].pile, all[0].shortest - 1).path).toBeNull();
  });

  it('té 140 nivells diferents, sense fitxes repetides ni cap combinació feta', () => {
    expect(new Set(levels).size).toBe(LEVELS);
    all.forEach(({ pile, shortest: least, limit }, i) => {
      const name = 'nivell ' + (i + 1);
      expect(encode(pile, least), name).toBe(levels[i]);
      expect(new Set(pile).size, name).toBe(pile.length);
      expect(pile.every(tile => tile % 10 > 0 && tile < 40), name).toBe(true);
      expect(served(pile), name).toEqual([]);
      expect(limit, name).toBe(least + SPARE);
    });
  });

  it('tots els nivells es poden buidar amb el mínim que diuen i la pista no fa esperar', () => {
    all.forEach(({ pile, shortest: least, limit }, i) => {
      const { path, states } = solve(pile, limit);
      expect(path, 'nivell ' + (i + 1)).toHaveLength(least);
      expect(replay(pile, path!)).toEqual([]);
      expect(states, 'nivell ' + (i + 1)).toBeLessThan(10_000);
    });
  });

  it('cada tram del mapa demana almenys tants girs com l’anterior', () => {
    const sums = Array.from({ length: LEVELS / MILESTONE }, (_, s) =>
      all.slice(s * MILESTONE, (s + 1) * MILESTONE).reduce((sum, level) => sum + level.shortest, 0));
    sums.slice(1).forEach((n, i) => expect(n).toBeGreaterThanOrEqual(sums[i]));
  });
});
