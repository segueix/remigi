import { cleanAlias } from '../cloud/ranking';
import type { RawRow } from '../cloud/firebase';
import type { DailyResult } from './desat';

export function formatTime(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** 10.000 punts teòrics al mínim de moviments, amb 10 segons per moviment. */
export function scoreFor({ moves, minimum, seconds }: DailyResult): number | undefined {
  if (!minimum || seconds === undefined || moves < minimum || seconds < 0) return undefined;
  return Math.floor(100000 * minimum / (10 * moves + seconds));
}

export function dailyEntry(name: string, result: DailyResult) {
  const { moves, hints, minimum, seconds } = result;
  const score = scoreFor(result);
  if (!Number.isInteger(moves) || moves > 99999 || !Number.isInteger(hints) || hints < 0 || hints > 99999 ||
      !minimum || !Number.isInteger(minimum) || minimum < 7 || minimum > 36 ||
      seconds === undefined || !Number.isInteger(seconds) || seconds < 1 || seconds > 9999999 ||
      score === undefined) throw new Error('Resultat invàlid');
  return { alias: cleanAlias(name), moves, hints, minimum, seconds, score };
}

/** Mateix índex, mateixa plaça. No barregem resultats de diferents taulers. */
export function dailyRanking(rows: RawRow[], minimum: number) {
  const entries = rows.flatMap(({ id, data }) => {
    const d = data as ReturnType<typeof dailyEntry>;
    if (!d || typeof d.alias !== 'string' || d.minimum !== minimum) return [];
    try {
      const entry = dailyEntry(d.alias, d);
      return entry.score === d.score ? [{ id, ...entry }] : [];
    } catch { return []; }
  }).sort((a, b) => b.score - a.score || a.alias.localeCompare(b.alias, 'ca'));
  let rank = 0;
  return entries.map((row, i) => {
    if (row.score !== entries[i - 1]?.score) rank = i + 1;
    return { ...row, rank };
  });
}
