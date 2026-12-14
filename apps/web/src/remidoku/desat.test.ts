import { describe, it, expect } from 'vitest';
import { parseStore, restoreBoard, streaks } from './desat';
import { dailySpec, puzzleFor } from './modes';
import { dailyEntry, dailyRanking, scoreFor, formatTime } from './ranking';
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

  it('compara temps i moviments, amb empats i sense barrejar els nivells', () => {
    const row = (id: string, seconds: number, moves: number, minimum = 10) =>
      ({ id, data: dailyEntry(id, { hints: 0, moves, seconds, minimum }) });
    const data = [row('C', 110, 10), row('B', 100, 11), row('D', 110, 12), row('A', 99, 11),
      row('E', 1, 15, 15), { id: 'X', data: null }];
    expect(dailyRanking(data, 10).map(r => [r.id, r.rank])).toEqual([['A', 1], ['B', 2], ['C', 2], ['D', 4]]);
    expect(scoreFor({ hints: 0, moves: 10, minimum: 10, seconds: 100 })).toBe(5000);
    expect(scoreFor({ hints: 0, moves: 10 })).toBeUndefined();
    expect(formatTime(3672)).toBe('61:12');
    expect(() => row('Z', 0, 10)).toThrow();
    expect(() => row('Z', 5, 6)).toThrow();
  });
});
