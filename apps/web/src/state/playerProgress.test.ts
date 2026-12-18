import { expect, test } from 'vitest';
import { dailyActivity, medalProgress, periodActivity, recentComparison, type Goal } from './playerProgress';

test('es compten els reptes una vegada per joc, i un sol dia per a la ratxa', () => {
  const a = dailyActivity('2026-03-02', [
    { name: 'A', days: { '2026-02-28': 'fet', '2026-03-01': 'fet', '2026-03-03': 'futur', '2026-02-30': 'erroni' } },
    { name: 'B', days: { '2026-03-01': 'perdut', '2026-02-21': 'fet' } },
  ]);
  expect(a).toMatchObject({ total: 4, full: 1, streak: 2, best: 2, seasonDays: 1 });
  const week = periodActivity(a.days, '2026-03-02', 7);
  expect(week).toMatchObject({ total: 3, previous: 1 });
  expect(week.period[5].results).toEqual(['A · fet', 'B · perdut']);
});

test('la insígnia d’hivern travessa el canvi d’any i es conserva a la primavera', () => {
  const days = Object.fromEntries(['12-29','12-30','12-31','01-01','01-02','01-03','01-04']
    .map(d => [(d.startsWith('12') ? '2026-' : '2027-') + d, 'fet']));
  const games = [{ name: 'A', days }];
  expect(dailyActivity('2027-01-03', games).badges).toEqual([]);
  expect(dailyActivity('2027-03-01', games)).toMatchObject({ badges: ['Hivern 2026–2027'], best: 7, streak: 0, seasonDays: 0 });
});

test('la tercera medalla puja el nivell, sense sobrepassar l’or', () => {
  const goal: Goal = { game: 'A', metric: 'dies', value: 0, targets: [1, 5, 20] };
  expect(medalProgress([goal])).toMatchObject({ level: 1, count: 0 });
  expect(medalProgress([{ ...goal, value: 5 }, { ...goal, value: 4 }])).toMatchObject({ level: 2, count: 3, closest: { value: 4 } });
  expect(medalProgress([{ ...goal, value: 999 }])).toMatchObject({ level: 2, count: 3, closest: undefined });
});

test('les comparacions no inventen mitjanes anteriors quan falten dades', () => {
  expect(recentComparison([])).toBeNull();
  expect(recentComparison([0,5,5,5,5])).toEqual({ now: 4, before: null });
  expect(recentComparison([0,5,5,5,5,1,1,1,1,1,80])).toEqual({ now: 4, before: 1 });
});
