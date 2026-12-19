import { isDayKey, previousDay } from '../dia/daily';

export interface Goal {
  game: string;
  metric: string;
  value: number;
  targets: [number, number, number];
}

export const metals = ['Bronze', 'Plata', 'Or'];

export function medalProgress(goals: Goal[]) {
  const medals = goals.map(goal => {
    const earned = goal.targets.filter(n => n <= goal.value).length;
    const target = goal.targets[earned] ?? goal.targets[2];
    return { ...goal, earned, target, progress: Math.min(1, goal.value / target) };
  });
  const count = medals.reduce((sum, m) => sum + m.earned, 0);
  const closest = medals.filter(m => m.earned < 3).sort((a, b) => b.progress - a.progress)[0];
  return { medals, count, level: 1 + Math.floor(count / 3), closest };
}

function season(day: string) {
  const [year, month] = day.split('-').map(Number);
  if (month === 12 || month < 3) {
    const start = month === 12 ? year : year - 1;
    return 'Hivern ' + start + '–' + (start + 1);
  }
  return ['', 'Primavera', 'Estiu', 'Tardor'][Math.floor(month / 3)] + ' ' + year;
}

export const SEASON_GOAL = 7;

export interface Results {
  name: string;
  days: Record<string, string>;
}

// Una data compta una sola vegada, encara que es resolguin diversos taulers.
export function dayStreak(dates: Iterable<string>, today: string) {
  let current = 0, best = 0, last = '';
  for (const day of [...new Set(dates)].filter(d => isDayKey(d) && d <= today).sort()) {
    current = last === previousDay(day) ? current + 1 : 1;
    best = Math.max(best, current);
    last = day;
  }
  if (last !== today && last !== previousDay(today)) current = 0;
  return { current, best };
}

/** Cada joc aporta una sola entrada per data oficial, encara que acabi l'endemà. */
export function dailyActivity(today: string, games: Results[], perDay = games.length) {
  const days = new Map<string, string[]>();
  for (const game of games) {
    for (const [day, result] of Object.entries(game.days)) {
      if (!isDayKey(day) || day > today) continue;
      const date = new Date(day);
      if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) continue;
      const entries = days.get(day) ?? [];
      entries.push(game.name + ' · ' + result);
      days.set(day, entries);
    }
  }
  const seasons = new Map<string, number>();
  const current = season(today);
  let total = 0, full = 0;
  const { current: streak, best } = dayStreak(days.keys(), today);
  for (const day of [...days.keys()].sort()) {
    const n = days.get(day)!.length;
    total += n;
    if (n === perDay) full++;
    const key = season(day);
    seasons.set(key, (seasons.get(key) ?? 0) + 1);
  }
  const badges = [...seasons].filter(([, n]) => n >= SEASON_GOAL).map(([label]) => label).reverse();
  return { days, total, full, streak, best, current, seasonDays: seasons.get(current) ?? 0, badges };
}

/** Dos períodes consecutius de la mateixa durada. */
export function periodActivity(days: Map<string, string[]>, today: string, length: number) {
  const period = [];
  let day = today, total = 0, previous = 0;
  for (let i = 0; i < length * 2; i++) {
    const results = days.get(day) ?? [];
    if (i < length) {
      period.unshift({ day, results });
      total += results.length;
    } else previous += results.length;
    day = previousDay(day);
  }
  return { period, total, previous };
}

/** Mitjanes de les últimes cinc partides i de les cinc anteriors. Nova primer. */
export function recentComparison(values: number[]) {
  const mean = (a: number[]) => Math.round(a.reduce((sum, n) => sum + n, 0) * 10 / a.length) / 10;
  if (values.length < 5) return null;
  return { now: mean(values.slice(0, 5)), before: values.length < 10 ? null : mean(values.slice(5, 10)) };
}
