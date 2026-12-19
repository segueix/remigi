import { describe, expect, it, vi } from 'vitest';
import { completions, digits, discrepancies, generate, hint, initialValues, reserve, solved, type Puzzle } from './puzzle';
import { load, play, save, start } from './game';

// Verificador independent del generador. Combina les 24 permutacions de cada fila.
function permutations(left: number[]): number[][] {
  return left.length === 0 ? [[]] : left.flatMap(n =>
    permutations(left.filter(k => k !== n)).map(rest => [n, ...rest]));
}

const rows = permutations(digits);
function latin(board: number[]): number[][] {
  if (board.length === 16) return [board];
  return rows.filter(row => board.every((n, i) => row[i % 4] !== n))
    .flatMap(row => latin([...board, ...row]));
}

const squares = latin([]);
function validBoards(p: Puzzle) {
  return squares.filter(b => b[p.given] === p.value &&
    new Set(b.map((n, i) => p.zones[i] * 10 + n)).size === 16);
}

function checkPuzzle(p: Puzzle) {
  const boards = validBoards(p);
  expect(p.sums).toHaveLength(6);
  expect(new Set(p.sums.map(s => s.a * 16 + s.b)).size).toBe(6);
  for (const { a, b } of p.sums) {
    expect(b - a === 4 || (b - a === 1 && b % 4 !== 0)).toBe(true);
  }
  const scores = boards.map(b => p.sums.map(s => b[s.a] + b[s.b] === s.total));
  const candidates = scores.filter(row => row.filter(Boolean).length >= 5);
  expect(candidates).toHaveLength(1);
  expect(candidates[0].filter(Boolean)).toHaveLength(5);
  expect(p.sums.every((_, i) => p.sums.every((_, j) =>
    scores.some(row => row[i] && row[j])))).toBe(true);
}

describe('RemiSospita', () => {
  const p = generate('2026-12-19');
  it('té una única solució i cap parella de pistes delata la mentida', () => {
    expect(squares).toHaveLength(576);
    checkPuzzle(reserve);
    const cases = new Set<string>();
    for (let i = 0; i < 365; i++) {
      const day = new Date(Date.UTC(2026, 11, 19 + i)).toISOString().slice(0, 10);
      const puzzle = generate(day);
      cases.add(JSON.stringify(puzzle));
      checkPuzzle(puzzle);
    }
    expect(cases.size).toBe(365);
    expect(generate('2026-12-19')).toEqual(p);
  });

  it('la sospita és imprescindible i les pistes es dedueixen sense conèixer-la', () => {
    const values = initialValues(p);
    expect(completions(p.zones, values)).toEqual(validBoards(p));
    const answer = validBoards(p).find(b => discrepancies(b, p.sums).length === 1)!;
    for (let i = 0; i < 15; i++) {
      const step = hint(p, values);
      expect(step.cells).toHaveLength(1);
      const cell = step.cells[0];
      expect(values[cell]).toBe(0);
      expect(step.text).toContain('el ' + answer[cell]);
      values[cell] = answer[cell];
    }
    const [lie] = discrepancies(values, p.sums);
    expect(solved(p, values, null)).toBe(false);
    expect(solved(p, values, (lie + 1) % 6)).toBe(false);
    expect(solved(p, values, lie)).toBe(true);
  });

  it('recupera les notes i la sospita anteriors, permet desfer i conserva les proves acceptades', () => {
    const cell = (p.given + 1) % 16;
    const initial = start(p);
    expect(play(p, initial, { type: 'write', cell: p.given, n: 1 })).toBe(initial);
    const notes = play(p, initial, { type: 'note', cell, n: 3 });
    const before = play(p, notes, { type: 'suspect', sum: 3 });
    const trial = play(p, before, { type: 'try' });
    const after = play(p, play(p, trial, { type: 'write', cell, n: 4 }), { type: 'suspect', sum: 0 });
    const discarded = play(p, after, { type: 'discard' });
    expect(discarded.current).toEqual(before.current);
    expect(discarded.current.notes[cell]).toBe(4);
    expect(play(p, discarded, { type: 'undo' })).toEqual(after);
    expect(play(p, after, { type: 'keep' })).toMatchObject({ current: after.current, base: null, trials: 1 });
  });

  it('reprèn la hipòtesi del dia i ignora dades antigues o malmeses', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: store.get.bind(store), setItem: store.set.bind(store) });
    try {
      const game = play(p, start(p), { type: 'try' });
      save('avui', game);
      expect(load('avui', p)).toEqual(game);
      expect(load('demà', p)).toEqual(start(p));
      save('avui', { ...game, current: { ...game.current, values: [] } });
      expect(load('avui', p)).toEqual(start(p));
    } finally { vi.unstubAllGlobals(); }
  });
});
