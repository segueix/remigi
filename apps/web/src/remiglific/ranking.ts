import { cleanAlias } from '../cloud/ranking';
import { rankRows, topRanking } from '../cloud/topRanking';
import type { RawRow } from '../cloud/firebase';
import { MAX_MOVES, MAX_SECONDS } from './partida';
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

/** Contracte de Firestore per a les dues versions. La v2 només ofereix dues pistes. */
export const MAX_HINTS = 6;
export const MIN_MOVES = 6;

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
export const remiglificRanking = (rows: readonly RawRow[]) =>
  rankRows(rows, remiglificEntry).map(({ id, rank, entry }) => ({ id, ...entry, rank }));

export const remiglificTopRanking = (rows: readonly RawRow[], you: string | null, mine: Result | null, alias: string, size: number, own: RawRow | null = null) =>
  topRanking(rows, remiglificEntry, you, mine && (() => remiglificEntry(alias, mine)), size, own);
