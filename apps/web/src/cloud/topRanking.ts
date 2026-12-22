import type { RawRow } from './firebase';
import type { RankRow } from './ranking';

interface Entry { alias: string; score: number }
/** Torna a fer el document amb els camps llegits. Falla si algun no és vàlid. */
type Parse<E> = (alias: string, data: E) => E;

/** Ordena les files llegides i hi posa la posició (els empats exactes la comparteixen). */
export function rankRows<E extends Entry>(rows: readonly RawRow[], parse: Parse<E>) {
  const entries = rows
    .flatMap(({ id, data }) => {
      const d = data as E | null;
      if (!d || typeof d.alias !== 'string') return [];
      try {
        const entry = parse(d.alias, d);
        return entry.score === d.score ? [{ id, entry }] : [];
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.entry.score - a.entry.score || a.entry.alias.localeCompare(b.entry.alias, 'ca'));
  let rank = 0;
  return entries.map((row, i) => {
    if (row.entry.score !== entries[i - 1]?.entry.score) rank = i + 1;
    return { ...row, rank };
  });
}

/**
 * Els `size` primers i, si hi has jugat amb el compte i no hi surts, la teva
 * fila a sota (amb la posició si l'has publicat i és entre els llegits).
 */
export function topRanking<E extends Entry>(
  rows: readonly RawRow[], parse: Parse<E>, you: string | null, mine: (() => E) | null, size: number, own: RawRow | null = null,
): RankRow<E>[] {
  const ranked = rankRows(rows, parse);
  const out: RankRow<E>[] = ranked.slice(0, size).map(({ id, rank, entry }) => ({ id, place: rank, entry, you: id === you }));
  if (!you || out.some((row) => row.you)) return out;
  const published = ranked.find((row) => row.id === you);
  const ownEntry = own && own.id === you ? rankRows([own], parse)[0] : undefined;
  if (published) out.push({ id: you, place: published.rank, entry: published.entry, you: true, gap: true });
  else if (ownEntry) out.push({ id: you, place: 0, entry: ownEntry.entry, you: true, gap: true });
  else if (mine) {
    try {
      out.push({ id: you, place: 0, entry: mine(), you: true, gap: true });
    } catch {
      // Un resultat local que no es pot publicar no hi surt.
    }
  }
  return out;
}
