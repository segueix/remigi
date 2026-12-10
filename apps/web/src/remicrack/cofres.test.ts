import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHEST_EVERY,
  CHEST_MIN_MOVES,
  CHEST_SIZE,
  chestMask,
  chestOf,
  chestPrize,
  chestReached,
  chestsBetween,
  chestSwap,
  createChestBoard,
} from './cofres';
import { HELP_IDS, markChestOpened, readHelps, readOpenedChests, resetAll, START_HELPS } from './desat';
import { SIZE, createRng, emptyGrid, findMatches, moveKind, scoringMoves, type Grid, type Piece } from './remicrack';

let n = 0;
const t = (color: 'red' | 'blue' | 'black' | 'orange', value: number): Piece => ({ id: `t${++n}`, kind: 'tile', color, value });

describe('els cofres del camí', () => {
  it('un per cada tram de 5 nivells, entre dos nivells del tram', () => {
    for (let block = 0; block < 60; block++) {
      const chest = chestOf(block);
      expect(chest.after).toBeGreaterThanOrEqual(block * CHEST_EVERY + 1);
      expect(chest.after).toBeLessThanOrEqual(block * CHEST_EVERY + CHEST_EVERY - 1);
      // Sempre el mateix (el camí no canvia en tornar-hi).
      expect(chestOf(block)).toEqual(chest);
      // Sense repetir l'estil del tram d'abans.
      if (block > 0) expect(chest.style).not.toBe(chestOf(block - 1).style);
    }
  });

  it('surten tots els estils', () => {
    const styles = new Set(Array.from({ length: 40 }, (_, b) => chestOf(b).style));
    expect(styles.size).toBe(5);
  });

  it('els cofres d’un tros del camí', () => {
    const list = chestsBetween(1, 30);
    expect(list.map((c) => c.block)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(chestsBetween(11, 15).map((c) => c.block)).toEqual([2]);
  });

  it('s’obre en haver superat el nivell d’abans', () => {
    const chest = chestOf(0);
    expect(chestReached(chest, chest.after)).toBe(false);
    expect(chestReached(chest, chest.after + 1)).toBe(true);
  });
});

describe('el tauler del cofre', () => {
  it('5×5, de l’1 al 3, sense especials ni daus, sense combinacions fetes i amb 4 jugades com a mínim', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const grid = createChestBoard(createRng(seed));
      for (let row = 0; row < SIZE; row++)
        for (let col = 0; col < SIZE; col++) {
          const p = grid[row]![col];
          if (row >= CHEST_SIZE || col >= CHEST_SIZE) {
            expect(p).toBeNull();
            continue;
          }
          expect(p?.kind).toBe('tile');
          if (p?.kind !== 'tile') continue;
          expect(p.special).toBeUndefined();
          expect(p.guard).toBeUndefined();
          expect(p.value).toBeGreaterThanOrEqual(1);
          expect(p.value).toBeLessThanOrEqual(3);
        }
      expect(findMatches(grid)).toEqual([]);
      expect(scoringMoves(grid, chestMask()).length).toBeGreaterThanOrEqual(CHEST_MIN_MOVES);
    }
  });

  it('després de cada combinació, el tauler torna a ser ple i sense combinacions fetes', () => {
    for (let seed = 1; seed <= 150; seed++) {
      const rng = createRng(seed);
      let grid = createChestBoard(rng);
      for (let turn = 0; turn < 3; turn++) {
        const moves = scoringMoves(grid, chestMask());
        if (!moves.length) break;
        const move = chestSwap(grid, moves[0]![0], moves[0]![1], rng);
        expect(move.match).toBe(true);
        expect(findMatches(move.grid)).toEqual([]);
        expect(move.grid.flat().filter(Boolean).length).toBe(CHEST_SIZE * CHEST_SIZE);
        grid = move.grid;
      }
    }
  });

  it('una combinació desapareix i n’entren de noves; si no combina, res no canvia', () => {
    const grid = createChestBoard(createRng(5));
    const [a, b] = scoringMoves(grid, chestMask())[0]!;
    const move = chestSwap(grid, a, b, createRng(6));
    expect(move.match).toBe(true);
    expect(move.removed.length).toBeGreaterThanOrEqual(3);
    expect(findMatches(move.grid)).toEqual([]);
    expect(move.grid.flat().filter(Boolean).length).toBe(CHEST_SIZE * CHEST_SIZE);

    // Un intercanvi que no combina (o de fitxes no veïnes).
    const quiet: Grid = emptyGrid();
    const colors = ['red', 'blue', 'black', 'orange'] as const;
    for (let r = 0; r < CHEST_SIZE; r++) for (let c = 0; c < CHEST_SIZE; c++) quiet[r]![c] = t(colors[(r + 2 * c) % 4]!, ((r + c) % 3) + 1);
    const pair = [{ row: 0, col: 0 }, { row: 0, col: 1 }] as const;
    if (moveKind(quiet, pair[0], pair[1], chestMask()) !== 'match') {
      const none = chestSwap(quiet, pair[0], pair[1], createRng(1));
      expect(none.match).toBe(false);
      expect(none.grid).toBe(quiet);
    }
    expect(chestSwap(grid, { row: 0, col: 0 }, { row: 2, col: 2 }, createRng(1)).match).toBe(false);
  });

  it('el premi és una de les ajudes (també «Fitxes noves») o una pista', () => {
    const rng = createRng(3);
    const prizes = new Set(Array.from({ length: 200 }, () => chestPrize(rng)));
    expect([...prizes].sort()).toEqual([...HELP_IDS, 'pista'].sort());
    expect(HELP_IDS).toContain('noves');
  });
});

describe('cofres oberts i ajudes desades', () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
      clear: () => data.clear(),
    });
  });

  it('un cofre obert queda obert; començar de zero ho oblida', () => {
    expect(readOpenedChests().size).toBe(0);
    markChestOpened(3);
    markChestOpened(0);
    expect([...readOpenedChests()]).toEqual([0, 3]);
    resetAll();
    expect(readOpenedChests().size).toBe(0);
  });

  it('també es comença amb dues «Fitxes noves» (i les desades d’abans també les tenen)', () => {
    expect(readHelps().noves).toBe(START_HELPS);
    localStorage.setItem('remigi:remicrack:ajudes', JSON.stringify({ martell: 1, canvi: 0, moviments: 4 }));
    // Les pistes guardades comencen a zero.
    expect(readHelps()).toEqual({ martell: 1, canvi: 0, moviments: 4, noves: START_HELPS, cadenes: START_HELPS, pista: 0 });
  });
});
