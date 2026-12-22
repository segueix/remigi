import { describe, expect, it } from 'vitest';
import levels from './levels';
import { LEVELS, MILESTONE } from '../series/progress';
import { decode, encode, goodJumps, jumps, links, search } from './puzzle';

const boards = levels.map(decode);

describe('RemiSalts', () => {
  it('lliga grups i escales com al Remigi', () => {
    expect(links(3, 13)).toBe(true);
    expect(links(3, 4)).toBe(true);
    expect(links(14, 13)).toBe(true);
    expect(links(3, 5)).toBe(false);
    expect(links(3, 14)).toBe(false);
  });

  it('salta a la primera fitxa i obre camí quan en desapareix una', () => {
    // 1 blau · 2 blau · 1 vermell a la mateixa fila.
    const level = { size: 3, path: [1, 0, 2], tiles: [1, 2, 11, 0, 0, 0, 0, 0, 0] };
    expect(jumps(level, [0])).toEqual([1]);
    expect(jumps(level, [1])).toEqual([0]);
    expect(jumps(level, [1, 0])).toEqual([2]);
    expect(goodJumps(level, [1, 0])).toBe(1);
    expect(goodJumps(level, [1, 2])).toBe(0);
  });

  it('té 140 reptes diferents, sense fitxes repetides i amb una única solució', () => {
    expect(levels).toHaveLength(LEVELS);
    expect(new Set(levels).size).toBe(LEVELS);
    boards.forEach((level, i) => {
      const tiles = level.tiles.filter(Boolean);
      expect(new Set(tiles).size, 'repte ' + (i + 1)).toBe(level.path.length);
      expect(tiles).toHaveLength(level.path.length);
      expect(encode(level)).toBe(levels[i]);
      level.path.slice(1).forEach((cell, n) => expect(jumps(level, level.path.slice(0, n + 1))).toContain(cell));
      expect(search(level, [level.path[0]]).solutions, 'repte ' + (i + 1)).toBe(1);
    });
  });

  it('tots demanen triar camí unes quantes vegades', () => {
    boards.forEach((level, i) => {
      const forks = level.path.filter((_, n) => n > 0 && jumps(level, level.path.slice(0, n)).length > 1).length;
      expect(forks, 'repte ' + (i + 1)).toBeGreaterThanOrEqual(2);
    });
  });

  it('cap tram del mapa té menys fitxes que l’anterior', () => {
    const sums = Array.from({ length: LEVELS / MILESTONE }, (_, s) =>
      boards.slice(s * MILESTONE, (s + 1) * MILESTONE).reduce((sum, level) => sum + level.path.length, 0));
    sums.slice(1).forEach((n, i) => expect(n).toBeGreaterThanOrEqual(sums[i]));
  });
});
