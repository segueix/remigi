import { cleanAlias, type RankRow } from '../cloud/ranking';
import type { RawRow } from '../cloud/firebase';
import { HUMAN_TURNS, MAX_MOVES, MAX_SECONDS, PAIR } from './partida';
import type { Result } from './desat';

/*
 * La classificació del RemiGlífic d'un dia: un document per compte i dia amb
 * l'àlies, les pistes, els moviments, el temps i l'índex. Mai el tauler, els
 * faristols ni la solució.
 *
 * Ordre: menys pistes; després, menys moviments; després, menys temps actiu.
 * Si coincideixen tots tres, la mateixa posició. L'índex ho resumeix en un
 * sol enter (per ordenar a Firestore amb un sol camp):
 *
 *   score = (6 − pistes) × 100.000.000 + (999 − moviments) × 100.000 + (99.999 − segons)
 *
 * Una pista de menys sempre passa davant (100.000.000 és més que tota la
 * resta), un moviment de menys també (100.000 és més que qualsevol temps
 * fins a 86.399 s), i amb els mateixos, el temps.
 */

export const MAX_HINTS = HUMAN_TURNS * 2;
/** Com a mínim dos moviments per jugada (les dues fitxes). */
export const MIN_MOVES = HUMAN_TURNS * PAIR;

export interface RemiglificEntry {
  alias: string;
  hints: number;
  moves: number;
  seconds: number;
  score: number;
}

export function glyphScore(hints: number, moves: number, seconds: number): number {
  return (MAX_HINTS - hints) * 100_000_000 + (MAX_MOVES - moves) * 100_000 + (99_999 - seconds);
}

/** El document que es publica. Falla si el resultat no és vàlid. */
export function remiglificEntry(name: string, result: Pick<Result, 'hints' | 'moves' | 'seconds'>): RemiglificEntry {
  const { hints, moves, seconds } = result;
  const int = (n: unknown, min: number, max: number) => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;
  if (!int(hints, 0, MAX_HINTS) || !int(moves, MIN_MOVES, MAX_MOVES) || !int(seconds, 1, MAX_SECONDS)) throw new Error('Resultat invàlid');
  return { alias: cleanAlias(name), hints, moves, seconds, score: glyphScore(hints, moves, seconds) };
}

/** Ordena les files llegides i hi posa la posició (els empats exactes la comparteixen). */
export function remiglificRanking(rows: readonly RawRow[]) {
  const entries = rows
    .flatMap(({ id, data }) => {
      const d = data as RemiglificEntry | null;
      if (!d || typeof d.alias !== 'string') return [];
      try {
        const entry = remiglificEntry(d.alias, d);
        return entry.score === d.score ? [{ id, ...entry }] : [];
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.score - a.score || a.alias.localeCompare(b.alias, 'ca'));
  let rank = 0;
  return entries.map((row, i) => {
    if (row.score !== entries[i - 1]?.score) rank = i + 1;
    return { ...row, rank };
  });
}

/**
 * Els `size` primers i, si hi has jugat amb el compte i no hi surts, la teva
 * fila a sota (amb la posició si l'has publicat i és entre els llegits).
 */
export function remiglificTopRanking(
  rows: readonly RawRow[],
  you: string | null,
  mine: Result | null,
  alias: string,
  size: number,
  own: RawRow | null = null,
): RankRow<RemiglificEntry>[] {
  const ranked = remiglificRanking(rows);
  const out: RankRow<RemiglificEntry>[] = ranked.slice(0, size).map(({ id, rank, ...entry }) => ({ id, place: rank, entry, you: id === you }));
  if (!you || out.some((row) => row.you)) return out;
  const published = ranked.find((row) => row.id === you);
  if (published) {
    const { id, rank, ...entry } = published;
    out.push({ id, place: rank, entry, you: true, gap: true });
    return out;
  }
  const ownEntry = own && own.id === you ? remiglificRanking([own])[0] : undefined;
  if (ownEntry) {
    const { id, rank: _rank, ...entry } = ownEntry;
    out.push({ id, place: 0, entry, you: true, gap: true });
    return out;
  }
  if (mine) {
    try {
      out.push({ id: you, place: 0, entry: remiglificEntry(alias, mine), you: true, gap: true });
    } catch {
      // Un resultat local que no es pot publicar no hi surt.
    }
  }
  return out;
}
