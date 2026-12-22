import { describe, expect, it } from 'vitest';
import { LEVELS, MILESTONE } from '../series/progress';
import levels from './levels';
import { blow, canClear, decode, encode, search, sets, tilesLeft, type Board } from './puzzle';

const boards = levels.map(decode);
/** Un tauler quadrat a partir de les fitxes d’una fila, a dalt de tot. */
const top = (...row: number[]): Board => [...row, ...Array(row.length * (row.length - 1)).fill(0)];

describe('RemiVent', () => {
  it('fa marxar grups i escales de tres fitxes o més en línia recta', () => {
    expect([...sets(top(3, 13, 23, 0))]).toEqual([0, 1, 2]);
    expect(sets(top(3, 13, 23, 33)).size).toBe(4);
    expect(sets(top(3, 4, 5, 0)).size).toBe(3);
    expect(sets(top(5, 4, 3, 2)).size).toBe(4);
    expect(sets(top(3, 5, 4, 0)).size).toBe(0);
    expect(sets(top(3, 14, 5, 0)).size).toBe(0);
    expect(sets(top(3, 13, 0, 23)).size).toBe(0);
    expect(sets(top(3, 13, -1, 23)).size).toBe(0);
    // Una fila no continua a la fila de sota.
    expect(sets([0, 3, 13, 23, 0, 0, 0, 0, 0]).size).toBe(0);
  });

  it('una fitxa pot servir alhora per a una fila i una columna', () => {
    expect([...sets([1, 2, 3, 11, 0, 0, 21, 0, 0])].sort()).toEqual([0, 1, 2, 3, 6]);
  });

  it('el vent empeny totes les fitxes fins a la vora, una pedra o una altra fitxa', () => {
    const board = [1, 0, 12, 0, -1, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0];
    expect(blow(board, 1).board).toEqual([0, 0, 1, 12, -1, 0, 0, 0, 0, 0, 0, 5, 0, 0, 0, 0]);
    expect(blow(board, 3).board).toEqual([1, 12, 0, 0, -1, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0]);
    // A la primera columna, la pedra atura l’1 i el 5 baixa.
    expect(blow(board, 2).board).toEqual([1, 0, 0, 0, -1, 0, 0, 0, 0, 0, 0, 0, 5, 0, 12, 0]);
    expect(blow(board, 0).board).toEqual(board.map((tile, i) => i === 8 ? 5 : tile));
    expect(blow(board, 0).moved).toBe(false);
  });

  it('les combinacions marxen després de moure’s totes les fitxes', () => {
    const next = blow([3, 0, 13, 23, ...Array(12).fill(0)], 1);
    expect(next.landed.slice(0, 4)).toEqual([0, 3, 13, 23]);
    expect(tilesLeft(next.board)).toBe(0);
  });

  it('sap quan les fitxes ja no es poden ajuntar', () => {
    expect(canClear(top(3, 0, 13, 23))).toBe(true);
    expect(canClear(top(3, 14, 25, 0))).toBe(false);
    expect(search(top(3, 13, 0, 0)).path).toBeNull();
  });

  it('té 140 nivells diferents, sense fitxes repetides ni combinacions fetes', () => {
    expect(new Set(levels).size).toBe(LEVELS);
    boards.forEach((level, i) => {
      const tiles = level.board.filter(tile => tile > 0);
      expect(new Set(tiles).size, 'nivell ' + (i + 1)).toBe(tiles.length);
      expect(Number.isInteger(level.size)).toBe(true);
      expect(sets(level.board).size).toBe(0);
      expect(encode(level)).toBe(levels[i]);
    });
  });

  // Repartits de deu en deu: els últims tenen milers de posicions.
  for (let first = 0; first < LEVELS; first += MILESTONE) {
    it(`els nivells ${first + 1}–${first + MILESTONE} es resolen amb el mínim de vents que diuen`, () => {
      for (let i = first; i < first + MILESTONE; i++) {
        const { path } = search(boards[i].board, 15_000);
        expect(path, 'nivell ' + (i + 1)).toHaveLength(boards[i].shortest);
        expect(tilesLeft(path!.reduce((board, wind) => blow(board, wind).board, boards[i].board))).toBe(0);
      }
    }, 20_000);
  }

  it('cap tram del mapa demana menys vents que l’anterior, i tots són prou llargs', () => {
    const sums = Array.from({ length: LEVELS / MILESTONE }, (_, s) =>
      boards.slice(s * MILESTONE, (s + 1) * MILESTONE).reduce((sum, level) => sum + level.shortest, 0));
    sums.slice(1).forEach((n, i) => expect(n).toBeGreaterThanOrEqual(sums[i]));
    expect(Math.min(...boards.map(level => level.shortest))).toBeGreaterThanOrEqual(5);
  });
});
