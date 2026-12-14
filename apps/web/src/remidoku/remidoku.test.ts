import { describe, expect, it } from 'vitest';
import { dailySpec, puzzleFor } from './modes';
import { nextHint } from './pistes';
import { dayKey } from '../dia/daily';
import {
  COPIES,
  adjacent,
  neighbours,
  boardTiles,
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
  const empty = p.open.map((o, c) => (o ? c : -1)).filter((c) => c >= 0);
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
  it.each([7, 8, 10, 11])('moviments mínims %i, solució única i pistes legals', (minimum) => {
    const spec = dailySpec('2026-12-' + ({ 7: 14, 8: 16, 10: 18, 11: 19 } as Record<number, number>)[minimum]);
    const p = puzzleFor(spec);
    expect(puzzleFor(spec)).toEqual(p);
    expect(countSolutions(p)).toBe(1);
    expect(p.pool.every(t => p.pool.filter(o => sameTile(o, t)).length <= COPIES)).toBe(true);
    expect(maximalRuns(p.open, p.size).every(r => [1,3,4].includes(r.length))).toBe(true);
    expect(rackIds(p, p.start)).toHaveLength(spec.options.blanks);
    const tiles = boardTiles(p, p.start);
    expect(tiles.filter((t, i) => t && !sameTile(t, p.solution[i]))).toHaveLength(spec.options.swaps * 2);
    expect(tiles.some((t, i) => sameTile(t, p.solution[i]))).toBe(true);
    for (const [k, id] of Object.entries(p.start)) {
      expect(neighbours(p, +k).some(c => moveTile(p, p.start, id, c) !== p.start)).toBe(true);
    }
    let a = p.start;
    for (let i = 0; i < minimum; i++) {
      expect(checkBoard(p, a).solved).toBe(false);
      const h = nextHint(p, a)!;
      if (h.from !== null) expect(adjacent(p, h.from, h.to)).toBe(true);
      a = moveTile(p, a, h.id, h.to);
    }
    expect(checkBoard(p, a).solved).toBe(true);
    expect(rackIds(p, a)).toHaveLength(0);
  }, 15000);
  it('no es pot saltar ni tornar al faristol ni ocupar una casella plena des de fora', () => {
    const p = puzzleFor(dailySpec('2026-12-14'));
    const a = p.start;
    const c = +Object.keys(a)[0];
    const rack = rackIds(p, a)[0];
    expect(moveTile(p, a, rack, c)).toBe(a);
    for (let i = 0; i < p.open.length; i++) {
      const dr = Math.abs(Math.floor(i / p.size) - Math.floor(c / p.size));
      const dc = Math.abs(i % p.size - c % p.size);
      if (!p.open[i] || dr + dc !== 1) expect(moveTile(p, a, a[c], i)).toBe(a);
    }
    const empty = p.open.findIndex((o, i) => o && a[i] === undefined);
    const b = moveTile(p, a, rack, empty);
    expect(b[empty]).toBe(rack);
    expect(rackIds(p, b)).not.toContain(rack);
  });
});
