import { cleanAlias, type RankRow } from '../cloud/ranking';
import type { RawRow } from '../cloud/firebase';
import { MAX_SECONDS, MAX_TRIES, codeScore, type DailyRulesVersion } from './codi';
import type { Result } from './desat';

/*
 * La classificació del RemiCodi d'un dia, com la del RemiDoku: un document per
 * compte i dia amb l'àlies, els intents, el temps i l'índex. Mai el faristol ni
 * els intents: només els faristols resolts hi poden sortir.
 *
 * Els reptes de 15 fitxes (regles 3) porten `rules: 3`; els de 10, cap camp.
 * Cada dia té unes sols regles (`dailyRulesVersion`) i només es llegeixen els
 * documents d'aquelles regles: la classificació mai no barreja 10 i 15 fitxes.
 */

export interface RemicodiEntry {
  alias: string;
  tries: number;
  seconds: number;
  score: number;
  /** 3 als reptes de 15 fitxes; sense camp als de 10. */
  rules?: 3;
}

/** El document que es publica. Falla si el resultat no és una victòria vàlida. */
export function remicodiEntry(name: string, result: Pick<Result, 'solved' | 'tries' | 'seconds'>, rules: DailyRulesVersion = 2): RemicodiEntry {
  const { solved, tries, seconds } = result;
  if (!solved || !Number.isInteger(tries) || tries < 1 || tries > MAX_TRIES ||
      !Number.isInteger(seconds) || seconds < 1 || seconds > MAX_SECONDS) throw new Error('Resultat invàlid');
  const entry: RemicodiEntry = { alias: cleanAlias(name), tries, seconds, score: codeScore(tries, seconds) };
  return rules === 3 ? { ...entry, rules: 3 } : entry;
}

/** Ordre: menys intents i, amb els mateixos, menys temps. Empat exacte, mateixa plaça. Només els documents de les regles del dia. */
export function remicodiRanking(rows: readonly RawRow[], rules: DailyRulesVersion = 2) {
  const entries = rows.flatMap(({ id, data }) => {
    const d = data as RemicodiEntry | null;
    if (!d || typeof d.alias !== 'string') return [];
    if ((rules === 3) !== (d.rules === 3)) return [];
    try {
      const entry = remicodiEntry(d.alias, { solved: true, tries: d.tries, seconds: d.seconds }, rules);
      return entry.score === d.score ? [{ id, ...entry }] : [];
    } catch {
      return [];
    }
  }).sort((a, b) => b.score - a.score || a.alias.localeCompare(b.alias, 'ca'));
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
export function remicodiTopRanking(
  rows: readonly RawRow[],
  you: string | null,
  mine: Result | null,
  alias: string,
  size: number,
  own: RawRow | null = null,
  rules: DailyRulesVersion = 2,
): RankRow<RemicodiEntry>[] {
  const ranked = remicodiRanking(rows, rules);
  const out: RankRow<RemicodiEntry>[] = ranked.slice(0, size).map(({ id, rank, ...entry }) => ({ id, place: rank, entry, you: id === you }));
  if (!you || out.some((row) => row.you)) return out;
  const published = ranked.find((row) => row.id === you);
  if (published) {
    const { id, rank, ...entry } = published;
    out.push({ id, place: rank, entry, you: true, gap: true });
    return out;
  }
  const ownEntry = own && own.id === you ? remicodiRanking([own], rules)[0] : undefined;
  if (ownEntry) {
    const { id, rank: _rank, ...entry } = ownEntry;
    out.push({ id, place: 0, entry, you: true, gap: true });
    return out;
  }
  if (mine?.solved && mine.spec.rules === rules) {
    try {
      out.push({ id: you, place: 0, entry: remicodiEntry(alias, mine, rules), you: true, gap: true });
    } catch {
      // Un resultat local que no es pot publicar no hi surt.
    }
  }
  return out;
}
