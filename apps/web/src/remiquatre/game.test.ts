import { describe, expect, it } from 'vitest';
import { cells, change, color, COUNT, dailyId, newPlay, numberOf, puzzle, randomId, solutions, validBoard, type Play } from './game';
import { loadStore, record, type Store } from './desat';

const day = '2026-12-19';
const id = dailyId(day);
const initial = newPlay(id);
const start = initial.board;

describe('RemiQuatre', () => {
  it('recorre els 55.296 inicis sense repeticions ni pistes a la mateixa línia, número o color', () => {
    const seen = new Set<string>();
    for (let i = 0; i < COUNT; i++) {
      const board = puzzle(i);
      const clues = cells.filter(k => board[k] !== -1);
      const groups = [clues.map(k => k >> 2), clues.map(k => k % 4), clues.map(k => numberOf(board[k])), clues.map(k => color(board[k]))];
      if (clues.length !== 3 || groups.some(g => new Set(g).size !== 3)) throw Error('Pistes incorrectes al tauler ' + i);
      seen.add(board.join(','));
    }
    expect(seen.size).toBe(55296);
    expect(dailyId(day)).not.toBe(dailyId('2026-12-18'));
    expect([id, id+1]).not.toContain(randomId(id, id+1));
  });

  it('accepta totes dues solucions i en comprova els encreuaments', () => {
    for (let i = 0; i < COUNT; i += 83) {
      const p = puzzle(i);
      const found = solutions(p);
      expect(found).toHaveLength(2);
      for (const board of found) expect(validBoard(board, p)).toBe(true);
    }
    for (const answer of solutions(start)) {
      let play = initial;
      for (const i of cells) {
        if (start[i] >= 0) continue;
        play = change(play, { from: { rack: answer[i] }, to: i }) as Play;
      }
      expect(play.board).toEqual(answer);
      expect(play.moves).toBe(13);
      const store: Store = loadStore(day);
      expect(record(store, day, play, false).daily[day].board).toEqual(answer);
      expect(record(store, day, play, true).daily).toEqual({});
    }
  });

  it('bloqueja les pistes, permet desfer i detecta un carreró sense sortida', () => {
    const fixed = start.findIndex(t => t >= 0);
    const empty = start.indexOf(-1);
    const from = { rack: solutions(start)[0][empty] };
    expect(change(initial, { from, to: fixed })).toMatch(/marc blanc/);
    expect(change(initial, { from: { cell: fixed }, to: null })).toMatch(/marc blanc/);
    const placed = change(initial, { from, to: empty }) as Play;
    expect(change(placed, 'undo')).toMatchObject({ board: start, moves: 1 });
    expect(change(placed, { from, to: start.indexOf(-1, empty+1) })).toBe(placed);
    const candidates = cells.map(rack => change(initial, { from: { rack }, to: empty }));
    expect(candidates.some(p => typeof p !== 'string' && !solutions(p.board).length)).toBe(true);
    expect(candidates.some(p => typeof p === 'string')).toBe(true);
  });
});
