import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import levels from './levels';
import { isOpen, LEVELS, nextLevel, PER_SERIES, starsFor } from '../series/progress';
import { loadStore, STORE_KEY } from './progress';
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

  it('té 120 reptes diferents, sense fitxes repetides i amb una única solució', () => {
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

  it('cada sèrie demana un mínim de cruïlles amb camins falsos', () => {
    const minimum = [1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7];
    boards.forEach((level, i) => {
      if (i < 2) return;
      const forks = level.path.filter((_, n) => n > 0 && jumps(level, level.path.slice(0, n)).length > 1).length;
      expect(forks, 'repte ' + (i + 1)).toBeGreaterThanOrEqual(minimum[Math.floor(i / PER_SERIES)]);
    });
  });

  it('cada sèrie té més fitxes que l’anterior', () => {
    const average = Array.from({ length: LEVELS / PER_SERIES }, (_, s) =>
      boards.slice(s * PER_SERIES, (s + 1) * PER_SERIES).reduce((sum, level) => sum + level.path.length, 0));
    average.slice(1).forEach((n, i) => expect(n).toBeGreaterThan(average[i]));
  });
});

describe('progrés del RemiSalts', () => {
  const finish = { day: '2026-12-21', level: 0, seconds: 1, hints: 0, tiles: 4 };
  const solved = (...ids: number[]) => ({ best: Object.fromEntries(ids.map(level => [level, { ...finish, level }])) });

  it('manté tres reptes pendents oberts i en proposa el següent', () => {
    const open = (p: ReturnType<typeof solved>) => boards.flatMap((_, i) => isOpen(p, i) ? [i] : []);
    expect(open(solved())).toEqual([0, 1, 2]);
    expect(open(solved(0, 2))).toEqual([0, 1, 2, 3, 4]);
    expect(nextLevel(solved(0, 2), 2)).toBe(3);
    expect(nextLevel(solved(...boards.keys()), 5)).toBe(-1);
    const last = solved(...Array.from(boards.keys()).filter(i => i !== 7));
    expect(nextLevel(last, 119)).toBe(7);
    expect(isOpen(solved(...boards.keys()), 120)).toBe(false);
  });

  it('dona les estrelles per no fer servir pistes ni tornar enrere', () => {
    expect([[0, 0], [1, 0], [0, 2], [3, 3]].map(([hints, undos]) => starsFor({ hints, undos }))).toEqual([3, 2, 2, 1]);
  });

  describe('desat', () => {
    const data = new Map<string, string>();
    beforeEach(() => vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null }));
    afterEach(() => { data.clear(); vi.unstubAllGlobals(); });
    it('ignora dades malmeses i accepta un desat que només tingui el so', () => {
      data.set(STORE_KEY, '{');
      expect(loadStore()).toEqual({ sound: true, plays: {}, stars: {} });
      data.set(STORE_KEY, '{"sound":false}');
      expect(loadStore()).toEqual({ sound: false, plays: {}, stars: {} });
      const play = { route: [1], hints: 0, undos: 0, elapsed: 5 };
      data.set(STORE_KEY, JSON.stringify({ stars: { 0: 3, 1: 9 }, plays: { 0: play, 1: null, 2: { route: 'x' } } }));
      expect(loadStore()).toEqual({ sound: true, plays: { 0: play }, stars: { 0: 3 } });
    });
  });
});
