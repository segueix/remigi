import { describe, it, expect } from 'vitest';
import { parseStore, restoreBoard, streaks } from './desat';
import { dailySpec, puzzleFor } from './modes';
import { dailyEntry, dailyRanking } from './ranking';
import { tileKey } from './remidoku';

describe('Remidoku diari', () => {
  const spec = dailySpec('2026-12-14');
  const p = puzzleFor(spec);
  const c = p.open.findIndex((o, i) => o && p.start[i] === undefined);
  const key = tileKey(p.pool[0]);
  const play = { day: spec.day, seed: spec.seed, placed: p.start, notes: { [c]: [key] }, moves: 8, hints: 1 };

  it('reprèn només el repte del dia, sense duplicar fitxes ni recuperar dades invàlides', () => {
    const saved = parseStore(JSON.stringify({ games: { [spec.day]: play } })).games[spec.day];
    expect(restoreBoard(p, spec, saved)).toEqual(play);
    expect(restoreBoard(p, spec, { ...play, day: '2026-12-13' }).moves).toBe(0);
    expect(restoreBoard(p, spec, { ...play, placed: { ...p.start, [c]: Object.values(p.start)[0] } }).moves).toBe(0);
    expect(restoreBoard(p, spec, { ...play, notes: { [c]: [key, 'blau:22', key] } }).notes).toEqual(play.notes);
  });

  it('manté la ratxa fins a mitjanit i conserva el rècord quan es trenca', () => {
    const r = { hints: 2, moves: 12 };
    const daily = { '2026-12-31': r, '2027-01-01': r };
    expect(streaks(daily, '2027-01-02')).toEqual({ current: 2, best: 2 });
    expect(streaks(daily, '2027-01-03')).toEqual({ current: 0, best: 2 });
    expect(streaks({ ...daily, '2027-01-03': r }, '2027-01-03')).toEqual({ current: 1, best: 2 });
  });

  it('prioritza les pistes, després els moviments i comparteix la posició en empat', () => {
    const row = (id: string, hints: number, moves: number) => ({ id, data: dailyEntry(id, { hints, moves }) });
    const data = [row('C', 0, 10), row('B', 0, 10), row('D', 0, 12), row('A', 1, 7), { id: 'X', data: null }];
    expect(dailyRanking(data).map((r) => [r.id, r.rank])).toEqual([['B', 1], ['C', 1], ['D', 3], ['A', 4]]);
    expect(() => dailyEntry('X', { hints: -1, moves: 8 })).toThrow();
    expect(() => dailyEntry('X', { hints: 2, moves: 6 })).toThrow();
  });
});
