import { describe, expect, it } from 'vitest';
import { LEVELS, PER_SERIES } from '../series/progress';
import levels from './levels';
import { candidates, countSolutions, decode, deductions, encode, extend, sameColla, valid } from './puzzle';

const boards = levels.map(decode);

describe('RemiColles', () => {
  it('accepta grups i escales, i res més', () => {
    expect(valid([3, 13, 23])).toBe(true);
    expect(valid([3, 13, 23, 33])).toBe(true);
    expect(valid([3, 4, 5, 6])).toBe(true);
    expect(valid([15, 14, 13])).toBe(true);
    expect(valid([3, 13, 3])).toBe(false);
    expect(valid([3, 4, 3])).toBe(false);
    expect(valid([3, 5, 4])).toBe(false);
    expect(valid([3, 4, 14])).toBe(false);
    expect(valid([3, 13, 14])).toBe(false);
  });

  it('el traç només passa per caselles que es toquen i no fa la volta al tauler', () => {
    const level = { cols: 3, tiles: [1, 2, 3, 4, 14, 24], solution: [] };
    expect(extend(level, [0, 1], 2)).toEqual([0, 1, 2]);
    expect(extend(level, [0, 1, 2], 3)).toBeNull();
    expect(extend(level, [3], 5)).toBeNull();
    expect(candidates(level)).toHaveLength(2);
    expect(countSolutions(level)).toBe(1);
  });

  it('té 120 reptes diferents que cobreixen tot el tauler d’una única manera', () => {
    expect(levels).toHaveLength(LEVELS);
    expect(new Set(levels).size).toBe(LEVELS);
    boards.forEach((level, i) => {
      const { tiles, solution } = level;
      const name = 'repte ' + (i + 1);
      expect(encode(level)).toBe(levels[i]);
      expect(solution.flat().sort((a, b) => a - b), name).toEqual([...tiles.keys()]);
      expect(tiles.every(t => tiles.filter(other => other === t).length <= 2), name).toBe(true);
      const all = candidates(level);
      solution.forEach(colla => expect(all.some(c => sameColla(c, colla)), name).toBe(true));
      expect(countSolutions(level), name).toBe(1);
      expect(deductions(level), name + ' sense hipòtesis encadenades').not.toBeNull();
    });
  });

  it('els taulers creixen i cada sèrie té més colles falses al final que al principi', () => {
    for (let s = 0; s < LEVELS / PER_SERIES; s++) {
      const series = boards.slice(s * PER_SERIES, (s + 1) * PER_SERIES);
      if (s) expect(series[0].tiles.length).toBeGreaterThanOrEqual(boards[s * PER_SERIES - 1].tiles.length);
      const decoys = series.map(level => candidates(level).length - level.solution.length);
      expect(decoys[PER_SERIES - 1]).toBeGreaterThan(decoys[0]);
    }
  });
});
