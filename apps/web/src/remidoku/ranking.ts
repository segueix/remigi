import { cleanAlias } from '../cloud/ranking';
import type { RawRow } from '../cloud/firebase';
import type { DailyResult } from './desat';

export function dailyEntry(name: string, result: DailyResult) {
  const { moves, hints } = result;
  if (!Number.isInteger(moves) || moves < 7 || moves > 99999 ||
      !Number.isInteger(hints) || hints < 0 || hints > 99999) throw new Error('Resultat invàlid');
  return { alias: cleanAlias(name), moves, hints, score: hints * 100000 + moves };
}

/** Mateix nombre de pistes i moviments, mateixa plaça. No compten els segons. */
export function dailyRanking(rows: RawRow[]) {
  const entries = rows.flatMap(({ id, data }) => {
    const d = data as ReturnType<typeof dailyEntry>;
    if (!d || typeof d.alias !== 'string') return [];
    try {
      const entry = dailyEntry(d.alias, d);
      return entry.score === d.score ? [{ id, ...entry }] : [];
    } catch { return []; }
  }).sort((a, b) => a.score - b.score || a.alias.localeCompare(b.alias, 'ca'));
  let rank = 0;
  return entries.map((row, i) => {
    if (row.score !== entries[i - 1]?.score) rank = i + 1;
    return { ...row, rank };
  });
}
