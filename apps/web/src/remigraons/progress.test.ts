import { afterEach, expect, it, vi } from 'vitest';
import { dayStreak } from '../state/playerProgress';
import { readProgress, recordFinish, saveProgress } from './progress';
import levels from './levels';

afterEach(() => vi.unstubAllGlobals());

it('compta una ratxa per dates, conserva el millor resultat i permet veure les repeticions', () => {
  let saved = '{';
  vi.stubGlobal('localStorage', { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } });
  const progress = readProgress();
  const first = { day: '2026-12-31', level: 0, seconds: 61, hints: 0, tiles: 18 };
  recordFinish(progress, first);
  recordFinish(progress, { ...first, seconds: 25, hints: 1 });
  recordFinish(progress, { ...first, day: '2027-01-01', level: 1 });
  saveProgress(progress);
  const loaded = readProgress();
  expect(loaded.best[0]).toEqual(first);
  expect(loaded.recent.map(r => r.seconds)).toEqual([61, 25, 61]);
  expect(loaded.days).toEqual(['2026-12-31', '2027-01-01']);
  expect(dayStreak(loaded.days, '2027-01-02')).toEqual({ current: 2, best: 2 });
  expect(dayStreak(loaded.days, '2027-01-03')).toEqual({ current: 0, best: 2 });
});

it('els 60 taulers tenen escales contínues que cobreixen totes les caselles', () => {
  expect(levels).toHaveLength(60);
  for (const [i, { paths, visible }] of levels.entries()) {
    const n = 5 + Math.floor(i / 20);
    expect(visible).toHaveLength(i % 20 < 5 ? 2 : i % 20 < 10 ? 1 : 0);
    expect(paths.flat().sort((a,b) => a-b)).toEqual(Array.from({ length:n*n }, (_,j) => j));
    for (const p of paths) {
      expect(p).toHaveLength(n);
      expect(p.slice(1).every((x,j) => Math.abs(x%n - p[j]%n) + Math.abs(Math.floor(x/n) - Math.floor(p[j]/n)) === 1)).toBe(true);
    }
  }
});
