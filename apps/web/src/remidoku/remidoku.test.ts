import { describe, expect, it } from 'vitest';
import { dailySpec, puzzleFor } from './modes';
import { nextHint } from './pistes';
import { dayKey } from '../dia/daily';
import {
  COPIES,
  RACK,
  checkBoard,
  maximalRuns,
  moveTile,
  rackIds,
  runStatus,
  sameTile,
  tileKey,
  type Puzzle,
  type RTile,
} from './remidoku';

const t = (c: RTile['c'], n: number): RTile => ({ c, n });

describe('combinacions', () => {
  it('reconeix trios, quartets i escales que pugen', () => {
    expect(runStatus([t('red', 5), t('blue', 5), t('orange', 5)], 9)).toBe('ok');
    expect(runStatus([t('red', 7), t('blue', 7), t('orange', 7), t('black', 7)], 9)).toBe('ok');
    expect(runStatus([t('blue', 3), t('blue', 4), t('blue', 5)], 9)).toBe('ok');
    expect(runStatus([t('red', 5), t('red', 6), t('red', 7), t('red', 8)], 9)).toBe('ok');
  });

  it('les escales han d’anar en ordre i els trios no poden repetir color', () => {
    expect(runStatus([t('blue', 5), t('blue', 3), t('blue', 4)], 9)).toBe('error');
    expect(runStatus([t('blue', 5), t('blue', 4), t('blue', 3)], 9)).toBe('error');
    expect(runStatus([t('red', 5), t('red', 5), t('blue', 5)], 9)).toBe('error');
  });

  it('una tira a mig fer és vàlida si encara pot acabar en combinació', () => {
    expect(runStatus([t('blue', 3), null, t('blue', 5)], 9)).toBe('partial');
    expect(runStatus([t('red', 4), null, t('orange', 4)], 9)).toBe('partial');
    expect(runStatus([t('blue', 3), null, t('red', 4)], 9)).toBe('error');
    // Una escala que s'hauria de sortir dels números del tauler.
    expect(runStatus([null, null, t('blue', 1)], 9)).toBe('partial'); // pot ser un trio
    expect(runStatus([null, t('blue', 2), t('blue', 1)], 9)).toBe('error');
    expect(runStatus([t('red', 8), null, null], 9)).toBe('partial');
    expect(runStatus([t('red', 8), t('red', 9), null], 9)).toBe('error');
  });

  it('una tira de cinc només pot ser escala', () => {
    expect(runStatus([t('red', 5), t('blue', 5), t('orange', 5), t('black', 5), null], 9)).toBe('error');
  });
});

/** Totes les solucions (fins a `limit`) repartint el faristol per les caselles buides. */
function countSolutions(p: Puzzle, limit = 2): number {
  // Completa tires connectades abans d’obrir-ne de noves per podar la cerca.
  const order = new Set<number>();
  const pending = [...p.runs];
  while (pending.length) {
    const overlap = (run: number[]) => run.filter(c => order.has(c)).length;
    pending.sort((a, b) => overlap(b) - overlap(a) || b.length - a.length);
    pending.shift()!.forEach(c => order.add(c));
  }
  const empty = [...order];
  expect(empty).toHaveLength(p.pool.length);
  const values: (RTile | null)[] = p.open.map(() => null);
  const left = new Map<string, number>();
  for (const tile of p.pool) left.set(tileKey(tile), (left.get(tileKey(tile)) ?? 0) + 1);
  const keys = [...left.keys()];
  const cellRuns = p.open.map((_, c) => p.runs.filter((r) => r.includes(c)));
  let found = 0;
  const rec = (k: number) => {
    if (found >= limit) return;
    if (k === empty.length) return void found++;
    const cell = empty[k];
    for (const key of keys) {
      if (!left.get(key)) continue;
      const [c, n] = key.split(':');
      values[cell] = { c: c as RTile['c'], n: Number(n) };
      if (cellRuns[cell].every((run) => runStatus(run.map((x) => values[x]), p.maxN) !== 'error')) {
        left.set(key, left.get(key)! - 1);
        rec(k + 1);
        left.set(key, left.get(key)! + 1);
      }
      values[cell] = null;
    }
  };
  rec(0);
  return found;
}

describe('un sol repte per dia', () => {
  it('canvia segons Barcelona a l’estiu i a l’hivern', () => {
    expect(dayKey(new Date('2027-07-01T22:00:00Z'))).toBe('2027-07-02');
    expect(dayKey(new Date('2026-12-14T22:59:59Z'))).toBe('2026-12-14');
    expect(dayKey(new Date('2026-12-14T23:00:00Z'))).toBe('2026-12-15');
  });
  it.each([14, 16, 18, 19])('dia %i, solució única, una pista per fila com a màxim i pistes legals', (day) => {
    const spec = dailySpec('2026-12-' + day);
    const p = puzzleFor(spec);
    expect(puzzleFor(spec)).toEqual(p);
    expect(countSolutions(p)).toBe(1);
    expect(p.pool.every(t => p.pool.filter(o => sameTile(o, t)).length <= COPIES)).toBe(true);
    expect(maximalRuns(p.open, p.size).every(r => [1,3,4].includes(r.length))).toBe(true);
    const minimum = p.pool.length;
    const rows = Object.keys(p.clues).map(c => Math.floor(+c / p.size));
    expect(new Set(rows).size).toBe(rows.length);
    expect(rows.length).toBeLessThanOrEqual(spec.options.clues);
    expect(rackIds(p, p.start)).toHaveLength(minimum);
    for (const [k, n] of Object.entries(p.clues)) {
      expect(n).toBe(p.solution[+k]!.n);
      p.pool.forEach((tile, id) => {
        expect(moveTile(p, p.start, id, +k) !== p.start).toBe(tile.n === n);
      });
    }
    let a = p.start;
    for (let i = 0; i < minimum; i++) {
      expect(checkBoard(p, a).solved).toBe(false);
      const h = nextHint(p, a)!;
      expect(h.from).toBeNull();
      a = moveTile(p, a, h.id, h.to);
    }
    expect(checkBoard(p, a).solved).toBe(true);
    expect(rackIds(p, a)).toHaveLength(0);
  }, 15000);
  it('respecta totes dues caselles en intercanviar i retorna al faristol', () => {
    const p = puzzleFor(dailySpec('2026-12-14'));
    const a = moveTile(p, {}, 0, 0);
    const b = moveTile(p, a, 1, 3);
    expect(moveTile(p, b, 0, 3)).toBe(b);
    expect(moveTile(p, b, 1, 0)).toBe(b);
    expect(moveTile(p, b, 2, 3)).toBe(b);
    expect(moveTile(p, b, 0, RACK)).toEqual({ 3: 1 });
    const moved = moveTile(p, b, 0, 7);
    expect(moved).toEqual({ 3: 1, 7: 0 });
    let state = moved;
    for (let i = 0; i < 50 && !checkBoard(p, state).solved; i++) {
      const h = nextHint(p, state)!;
      state = moveTile(p, state, h.id, h.to);
    }
    expect(checkBoard(p, state).solved).toBe(true);
  });
});

describe('revisió del tauler ple', () => {
  function board(pool: RTile[], runs: number[][]): Puzzle {
    return {
      size: 3, maxN: 7, colors: ['red', 'orange', 'blue', 'black'],
      open: pool.map(() => true), pool, runs, clues: {}, start: {},
      get solution(): RTile[] { throw new Error('No consultis la solució'); },
    };
  }

  it('amaga els conflictes fins a la darrera fitxa i en retirar-ne una', () => {
    const p = board([t('orange', 4), t('blue', 4), t('orange', 4), t('red', 4),
      t('blue', 5), t('blue', 6)], [[0, 1, 2, 3], [1, 4, 5]]);
    const partial = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4 };
    expect(checkBoard(p, partial).errorCells.size).toBe(0);
    const full = moveTile(p, partial, 5, 5);
    expect(checkBoard(p, full).errorCells).toEqual(new Set([0, 2]));
    expect(checkBoard(p, moveTile(p, full, 5, RACK)).errorCells.size).toBe(0);
  });

  it('assenyala només els números desordenats o la fitxa incompatible', () => {
    const check = (ns: number[]) => checkBoard(board(ns.map(n => t('blue', n)), [[0, 1, 2, 3]]),
      { 0: 0, 1: 1, 2: 2, 3: 3 });
    expect(check([1, 3, 2, 4]).errorCells).toEqual(new Set([1, 2]));
    expect(check([1, 2, 6, 4]).errorCells).toEqual(new Set([2]));
    expect(check([1, 2, 3, 4]).solved).toBe(true);
  });
});
