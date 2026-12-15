import { cleanAlias, type RankRow } from '../cloud/ranking';
import type { RawRow } from '../cloud/firebase';
import { scoreFor, type DailyResult } from './diari';

export { formatTime, scoreFor } from './diari';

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

export type RemidokuEntry = ReturnType<typeof dailyEntry>;

/**
 * El mínim del tauler d'avui segons els resultats publicats: tothom juga el
 * mateix tauler, i el que hi surt més vegades és el bo (si algú n'hi hagués
 * posat un altre, queda fora).
 */
export function commonMinimum(rows: readonly RawRow[]): number | undefined {
  const counts = new Map<number, number>();
  for (const { data } of rows) {
    const minimum = (data as { minimum?: unknown } | null)?.minimum;
    if (typeof minimum === 'number' && Number.isInteger(minimum)) counts.set(minimum, (counts.get(minimum) ?? 0) + 1);
  }
  let best: number | undefined;
  for (const [minimum, n] of counts) if (best === undefined || n > (counts.get(best) ?? 0)) best = minimum;
  return best;
}

/**
 * La classificació del RemiDoku d'avui a la pantalla de les classificacions,
 * al costat de la de la partida del dia: els `size` primers per índex i, si
 * hi has jugat amb el compte i no hi surts, la teva fila a sota: amb la teva
 * posició si és entre els resultats llegits; sense, si l'has publicat però
 * queda més avall (`own`, el teu document) o si encara no l'has publicat.
 */
export function remidokuTopRanking(
  rows: readonly RawRow[],
  you: string | null,
  mine: DailyResult | null,
  alias: string,
  size: number,
  own: RawRow | null = null,
): RankRow<RemidokuEntry>[] {
  const minimum = mine?.minimum ?? commonMinimum(rows);
  if (minimum === undefined) return [];
  const ranked = dailyRanking([...rows], minimum);
  const out: RankRow<RemidokuEntry>[] = ranked.slice(0, size).map(({ id, rank, ...entry }) => ({
    id,
    place: rank,
    entry,
    you: id === you,
  }));
  if (!you || out.some((row) => row.you)) return out;
  const published = ranked.find((row) => row.id === you);
  if (published) {
    const { id, rank, ...entry } = published;
    out.push({ id, place: rank, entry, you: true, gap: true });
    return out;
  }
  const ownEntry = own && own.id === you ? dailyRanking([own], minimum)[0] : undefined;
  if (ownEntry) {
    const { id, rank: _rank, ...entry } = ownEntry;
    out.push({ id, place: 0, entry, you: true, gap: true });
    return out;
  }
  if (mine?.seconds) {
    try {
      out.push({ id: you, place: 0, entry: dailyEntry(alias, mine), you: true, gap: true });
    } catch {
      // Un resultat local que no es pot publicar (d'abans del rellotge) no hi surt.
    }
  }
  return out;
}
