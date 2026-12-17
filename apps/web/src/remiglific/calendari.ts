import { createRng } from '@remigi/core';
import { pickPersonas } from '../game/bots';

/*
 * El calendari del RemiGlífic: quina partida toca cada dia.
 *
 * El dia és el de Barcelona (`dayKey`, zona `Europe/Madrid`). Cada catàleg
 * entra en vigor en una data (`from`), que és el seu dia 1. L'id del dia és la
 * diferència en dies de calendari des d'aquella data, en mòdul positiu de la
 * mida del catàleg, més 1. Els dies es compten sobre la data civil
 * (`AAAA-MM-DD`), no en hores: el canvi d'hora no hi influeix. Després del
 * darrer repte es torna a l'1 mentre no hi hagi un catàleg nou.
 *
 * Per afegir un catàleg futur, s'afegeix una entrada al final amb la seva
 * versió i la seva data d'entrada en vigor (posterior a la de l'últim). Els
 * dies anteriors continuen fent servir el catàleg que tenien: un resultat es
 * reconeix per la data, i la partida a mitges porta la versió i l'id.
 */

export interface CatalogEntry {
  version: number;
  /** El dia 1 d'aquest catàleg (AAAA-MM-DD). */
  from: string;
  /** Quantes partides té. */
  size: number;
  /** Es baixa només en obrir el RemiGlífic (un tros a part del paquet). */
  load(): Promise<unknown>;
}

export const CALENDAR: readonly CatalogEntry[] = [
  {
    version: 1,
    from: '2026-12-16',
    size: 365,
    load: () => import('./cataleg/RemiGlific-365.json').then((m) => m.default),
  },
  {
    // Des d'aquesta versió el jugador no pot baixar mai més de dues fitxes per torn.
    version: 2,
    from: '2026-12-18',
    size: 365,
    load: () => import('./cataleg/RemiGlific-v2.json').then((m) => m.default),
  },
];

export interface DayChallenge {
  day: string;
  version: number;
  id: number;
}

/** Dies de calendari entre dues dates (positiu si `to` és després). */
export function daysBetween(from: string, to: string): number {
  const parse = (key: string) => {
    const [y, m, d] = key.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((parse(to) - parse(from)) / 86_400_000);
}

/** El catàleg vigent en una data: el darrer que ja ha entrat en vigor (o el primer, abans de tots). */
export function catalogFor(day: string, calendar: readonly CatalogEntry[] = CALENDAR): CatalogEntry {
  let current = calendar[0];
  for (const entry of calendar) if (entry.from <= day) current = entry;
  return current;
}

export function catalogByVersion(version: number, calendar: readonly CatalogEntry[] = CALENDAR): CatalogEntry | null {
  return calendar.find((entry) => entry.version === version) ?? null;
}

/** La partida d'un dia: la versió del catàleg i l'id. */
export function challengeFor(day: string, calendar: readonly CatalogEntry[] = CALENDAR): DayChallenge {
  const entry = catalogFor(day, calendar);
  const diff = daysBetween(entry.from, day);
  const id = (((diff % entry.size) + entry.size) % entry.size) + 1;
  return { day, version: entry.version, id };
}

/** La llavor dels rivals d'un dia (FNV-1a de la data): la mateixa a tots els aparells. */
export function rivalSeed(day: string): number {
  let hash = 0x811c9dc5;
  for (const char of `remigi:remiglific:${day}`) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export interface Rival {
  /** El seient: A juga primer, B després. */
  seat: 'A' | 'B';
  name: string;
}

/** Els dos rivals del dia, amb el planter de personatges del Remigi: els mateixos per a tothom. */
export function rivalsFor(day: string): [Rival, Rival] {
  const [a, b] = pickPersonas(2, createRng(rivalSeed(day)));
  return [
    { seat: 'A', name: a.name },
    { seat: 'B', name: b.name },
  ];
}
