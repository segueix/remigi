import { cleanAlias, type RankRow } from '../cloud/ranking';
import type { RawRow } from '../cloud/firebase';
import { MAX_POINTS } from './desat';

/*
 * La classificació del RemiCrack del dia, a part de la del mapa (nivells i
 * estrelles). Per punts, de més a menys; els empats comparteixen posició,
 * sense desempat per temps.
 *
 * - «Avui» i «Ahir»: un document per compte i dia (`remicrackdia/{AAAAMMDD}/resultats/{uid}`).
 * - «Setmana»: un document per compte i setmana, de dilluns a diumenge
 *   (hora de Barcelona), amb el resultat de cada dia i la suma
 *   (`remicrackdiaSetmana/{dillunsAAAAMMDD}/jugadors/{uid}`).
 */

export interface RcdEntry {
  alias: string;
  points: number;
}

export interface RcdWeekEntry {
  alias: string;
  /** Els punts de cada dia jugat de la setmana (clau AAAAMMDD). */
  days: Record<string, number>;
  total: number;
}

const validPoints = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) <= MAX_POINTS;

/** El document del dia que es publica. Falla si els punts no són vàlids. */
export function rcdEntry(name: string, points: number): RcdEntry {
  if (!validPoints(points)) throw new Error('Resultat invàlid');
  return { alias: cleanAlias(name), points };
}

/** «2026-12-16» → «20261216» (l'identificador dels documents). */
export const compactDay = (day: string) => day.replaceAll('-', '');

/** El dilluns de la setmana d'un dia (AAAA-MM-DD). */
export function weekStart(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(Date.UTC(y!, m! - 1, d!));
  const back = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - back);
  return date.toISOString().slice(0, 10);
}

/** El document de la setmana amb el resultat d'avui afegit (un sol resultat per dia; mai se sobreescriu). */
export function weekEntry(name: string, day: string, points: number, previous: RcdWeekEntry | null): RcdWeekEntry {
  const entry = rcdEntry(name, points);
  const key = compactDay(day);
  const days = { ...(previous?.days ?? {}) };
  if (key in days) return previous!;
  days[key] = entry.points;
  return { alias: entry.alias, days, total: (previous?.total ?? 0) + entry.points };
}

export function parseEntry(value: unknown): RcdEntry | null {
  const d = value as RcdEntry | null;
  if (!d || typeof d.alias !== 'string' || !validPoints(d.points)) return null;
  return { alias: cleanAlias(d.alias), points: d.points };
}

export function parseWeekEntry(value: unknown): RcdWeekEntry | null {
  const d = value as RcdWeekEntry | null;
  if (!d || typeof d.alias !== 'string' || !d.days || typeof d.days !== 'object' || !Number.isSafeInteger(d.total)) return null;
  const days: Record<string, number> = {};
  let sum = 0;
  for (const [k, v] of Object.entries(d.days)) {
    if (!/^\d{8}$/.test(k) || !validPoints(v)) return null;
    days[k] = v;
    sum += v;
  }
  if (sum !== d.total || Object.keys(days).length > 7) return null;
  return { alias: cleanAlias(d.alias), days, total: sum };
}

/** Ordena i dona les posicions (els empats comparteixen posició; l'àlies només ordena la llista). */
function rank<T extends { alias: string }>(rows: readonly RawRow[], parse: (v: unknown) => T | null, points: (e: T) => number, you: string | null): RankRow<T>[] {
  const entries = rows
    .flatMap(({ id, data }) => {
      const entry = parse(data);
      return entry ? [{ id, entry }] : [];
    })
    .sort((a, b) => points(b.entry) - points(a.entry) || a.entry.alias.localeCompare(b.entry.alias, 'ca'));
  const out: RankRow<T>[] = [];
  entries.forEach(({ id, entry }, i) => {
    const prev = out[i - 1];
    const place = prev && points(prev.entry) === points(entry) ? prev.place : i + 1;
    out.push({ id, place, entry, you: id === you });
  });
  return out;
}

/** La classificació d'un dia (Avui o Ahir). */
export const dayRanking = (rows: readonly RawRow[], you: string | null) => rank(rows, parseEntry, (e) => e.points, you);

/** La classificació de la setmana: la suma d'un resultat diari per jugador. */
export const weekRanking = (rows: readonly RawRow[], you: string | null) => rank(rows, parseWeekEntry, (e) => e.total, you);

/** Els `size` primers i, si hi ets però no hi surts, la teva fila a sota. */
export function topRows<T>(ranked: readonly RankRow<T>[], size: number): RankRow<T>[] {
  const out = ranked.slice(0, size);
  const mine = ranked.find((r) => r.you);
  if (mine && !out.includes(mine)) out.push({ ...mine, gap: true });
  return out;
}
