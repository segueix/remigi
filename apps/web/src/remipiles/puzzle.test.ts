import { describe, expect, it } from 'vitest';
import { LEVELS, PER_SERIES } from '../series/progress';
import levels from './levels';
import { apply, canMove, decode, encode, HEIGHT, isDone, moves, solve, solved, type Move } from './puzzle';

const boards = levels.map(([piles, path]) => ({ piles: decode(piles), path: path.match(/../g)!.map(m => [Number(m[0]), Number(m[1])] as Move) }));

describe('RemiPiles', () => {
  it('una pila feta és un grup o una escala per ordre', () => {
    expect(isDone([3, 13, 23])).toBe(true);
    expect(isDone([6, 5, 4, 3])).toBe(true);
    expect(isDone([3, 13])).toBe(false);
    expect(isDone([3, 5, 4])).toBe(false);
    expect(isDone([3, 13, 14])).toBe(false);
  });

  it('només deixa posar una fitxa en un lloc buit o on lliga', () => {
    const piles = [[1, 5], [4], [15], [], [1, 2, 3, 4]];
    expect(canMove(piles, 0, 1)).toBe(true);
    expect(canMove(piles, 0, 2)).toBe(true);
    expect(canMove(piles, 0, 3)).toBe(true);
    expect(canMove(piles, 1, 2)).toBe(false);
    expect(canMove(piles, 0, 4)).toBe(false);
    expect(canMove(piles, 3, 1)).toBe(false);
    expect(canMove(piles, 0, 0)).toBe(false);
    expect(apply(piles, [0, 1])).toEqual([[1], [4, 5], [15], [], [1, 2, 3, 4]]);
    // Moure una fitxa sola a un lloc buit no canvia res.
    expect(moves(piles)).not.toContainEqual([1, 3]);
  });

  it('el cercador distingeix una posició sense sortida', () => {
    expect(solve([[1, 2], [3]])).toEqual([[1, 0]]);
    expect(solve([[1], [12], [23]])).toBeNull();
  });

  it('té 120 reptes diferents que es poden endreçar', () => {
    expect(levels).toHaveLength(LEVELS);
    expect(new Set(levels.map(([piles]) => piles)).size).toBe(LEVELS);
    boards.forEach(({ piles, path }, i) => {
      const name = 'repte ' + (i + 1);
      const tiles = piles.flat();
      expect(encode(piles)).toBe(levels[i][0]);
      expect(piles.some(isDone), name).toBe(false);
      expect(tiles.length % HEIGHT, name).toBe(0);
      expect(tiles.every(t => tiles.filter(other => other === t).length <= 2), name).toBe(true);
      const end = path.reduce((state, move) => {
        expect(canMove(state, ...move), name).toBe(true);
        expect(solved(state), name).toBe(false);
        return apply(state, move);
      }, piles);
      expect(solved(end), name).toBe(true);
    });
  });

  it('els reptes tenen cada vegada més fitxes', () => {
    for (let i = PER_SERIES; i < LEVELS; i++) {
      expect(boards[i].piles.flat().length).toBeGreaterThanOrEqual(boards[i - 1].piles.flat().length);
    }
  });
});
