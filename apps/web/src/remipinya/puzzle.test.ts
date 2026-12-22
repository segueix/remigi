import { describe, expect, it } from 'vitest';
import { LEVELS, MILESTONE } from '../series/progress';
import levels from './levels';
import { decode, encode, freeScales, isDone, isFull, sets, solve, start, take, type Level } from './puzzle';

const boards = levels.map(decode);
const play = (level: Level, route: number[]) => route.reduce((state, i) => take(level, state, i).state, start);

describe('RemiPinya', () => {
  it('fa marxar el grup i l’escala de la fitxa que arriba al faristol', () => {
    expect([...sets([3, 13, 23], 23)]).toEqual([3, 13, 23]);
    expect(sets([3, 13], 13).size).toBe(0);
    // No cal que hagin arribat per ordre, i l’escala marxa sencera.
    expect(sets([5, 7, 4, 8, 6], 6).size).toBe(5);
    expect(sets([5, 7, 9, 6], 6).size).toBe(3);
    expect(sets([5, 16, 7], 7).size).toBe(0);
    // El 5 blau tanca alhora l’escala 3-4-5 i el grup de cincs.
    expect(sets([3, 4, 15, 25, 31, 5], 5)).toEqual(new Set([15, 25, 5, 3, 4]));
  });

  it('només es poden agafar les fitxes que no en tenen cap a sobre', () => {
    // Dues fitxes a dalt i una a baix que les tapa totes dues.
    const level = decode('4:0.1/.2');
    expect(level).toMatchObject({ slots: 4, cols: 2, rows: 2, covers: [[2], [2], []] });
    expect(freeScales(level, start)).toEqual([2]);
    expect(freeScales(level, play(level, [2]))).toEqual([0, 1]);
    expect(isDone(level, play(level, [2, 0, 1]))).toBe(true);
    expect(encode(level)).toBe('4:0.1/.2');
  });

  it('el faristol ple atura la partida', () => {
    const level = decode('3:0.9.a.2');
    expect(isFull(level, play(level, [0, 1]))).toBe(false);
    expect(isFull(level, play(level, [0, 1, 3]))).toBe(true);
    expect(solve(level, start)).toMatchObject({ path: null, complete: true });
  });

  it('té 140 nivells diferents, simètrics i sense fitxes repetides', () => {
    expect(new Set(levels).size).toBe(LEVELS);
    boards.forEach((level, i) => {
      const name = 'nivell ' + (i + 1);
      const { scales, cols, rows, covers } = level;
      expect(new Set(scales.map(s => s.tile)).size, name).toBe(scales.length);
      expect(encode(level), name).toBe(levels[i]);
      expect(rows, name).toBeLessThanOrEqual(7);
      expect(cols, name).toBeLessThanOrEqual(6);
      for (const { row, x } of scales) {
        expect(scales.some(s => s.row === row && s.x === 2 * cols - 2 - x), name).toBe(true);
      }
      expect(covers.every(c => c.length <= 2), name).toBe(true);
    });
  });

  it('tots els nivells es poden buidar amb poca cerca', () => {
    boards.forEach((level, i) => {
      const { path, nodes } = solve(level, start, 5_000);
      expect(path, 'nivell ' + (i + 1)).toHaveLength(level.scales.length);
      expect(nodes).toBeLessThanOrEqual(5_000);
      expect(isDone(level, play(level, path!))).toBe(true);
    });
  });

  it('cada tram del mapa té almenys tantes fitxes com l’anterior', () => {
    const sums = Array.from({ length: LEVELS / MILESTONE }, (_, s) =>
      boards.slice(s * MILESTONE, (s + 1) * MILESTONE).reduce((sum, level) => sum + level.scales.length, 0));
    sums.slice(1).forEach((n, i) => expect(n).toBeGreaterThanOrEqual(sums[i]));
  });
});
