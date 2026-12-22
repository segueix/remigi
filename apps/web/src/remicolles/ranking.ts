import type { RawRow } from '../cloud/firebase';
import { cleanAlias } from '../cloud/ranking';
import { topRanking } from '../cloud/topRanking';
import { MAX_HINTS, MAX_SECONDS, type Result } from './diari';

/*
 * La classificació del RemiColles d'un dia. Passa davant qui ha fet servir
 * menys pistes i, després, qui ha trigat menys. L'índex ho resumeix en un sol
 * enter perquè Firestore pugui ordenar per un sol camp:
 *
 *   score = (100 − pistes) × 100.000 − segons
 *
 * Una pista val més que qualsevol temps (com a molt, 86.399 s).
 */
export interface RemicollesEntry {
  alias: string;
  hints: number;
  seconds: number;
  score: number;
}

export const collesScore = (hints: number, seconds: number) => (100 - hints) * 100_000 - seconds;

/** El document que es publica. Falla si el resultat no és vàlid. */
export function remicollesEntry(name: string, { hints, seconds }: Pick<Result, 'hints' | 'seconds'>): RemicollesEntry {
  if (!Number.isInteger(hints) || hints < 0 || hints > MAX_HINTS ||
      !Number.isInteger(seconds) || seconds < 1 || seconds > MAX_SECONDS) throw new Error('Resultat invàlid');
  return { alias: cleanAlias(name), hints, seconds, score: collesScore(hints, seconds) };
}

export const remicollesTopRanking = (rows: readonly RawRow[], you: string | null, mine: Result | null, alias: string, size: number, own: RawRow | null = null) =>
  topRanking(rows, remicollesEntry, you, mine && (() => remicollesEntry(alias, mine)), size, own);
