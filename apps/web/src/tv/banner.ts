import type { ArchivedGame, TvOrigin } from './archive';

/**
 * El que diu el bàner de la Remigi TV a l'inici: quantes revisions hi ha,
 * quantes encara no s'han mirat fins al final, com va anar la darrera partida
 * i les estrelles dels jeroglífics. Sense React ni el reproductor, perquè
 * l'inici no carregui res de la retransmissió.
 */

/** El nom de cada mena de partida, com a la llista de la TV. */
export const TV_ORIGIN_NAMES: Record<TvOrigin, string> = {
  lliure: 'Joc lliure',
  repte: 'Repte',
  lliga: 'Lliga',
  dia: 'Partida del dia',
  directe: 'TV en directe',
};

/**
 * La TV només mostra revisions de partides de debò del jugador (lliga, partida
 * del dia, repte o joc lliure): ni les partides en directe entre bots ni cap
 * gravació sense jugador humà.
 */
export function isRevision(entry: ArchivedGame): boolean {
  return entry.origin !== 'directe' && entry.data.players.some((player) => player.k === 'human');
}

export interface TvLatest {
  /** La mena de partida, amb el nom de la llista («Lliga», «Partida del dia»…). */
  origin: string;
  /** Si la va guanyar el jugador (null si no se sap qui va guanyar). */
  won: boolean | null;
  /** La precisió del jugador, si ja s'ha calculat. */
  accuracy?: number;
  /** Si ja s'ha mirat fins al final. */
  reviewed: boolean;
}

export interface TvSummary {
  /** Partides del jugador que es poden tornar a veure. */
  revisions: number;
  /** Les que encara no s'han mirat fins al final. */
  pending: number;
  /** La partida acabada més recent, si n'hi ha. */
  latest: TvLatest | null;
  stars: number;
}

export function tvSummary(archive: readonly ArchivedGame[], stars: number): TvSummary {
  const revisions = archive.filter(isRevision);
  const newest = revisions.reduce<ArchivedGame | null>((best, entry) => (!best || entry.at > best.at ? entry : best), null);
  let latest: TvLatest | null = null;
  if (newest) {
    const human = newest.data.players.findIndex((player) => player.k === 'human');
    latest = {
      origin: TV_ORIGIN_NAMES[newest.origin],
      won: newest.winner >= 0 ? newest.winner === human : null,
      reviewed: newest.reviewed !== undefined,
      ...(newest.accuracy !== undefined ? { accuracy: newest.accuracy } : {}),
    };
  }
  return {
    revisions: revisions.length,
    pending: revisions.filter((entry) => entry.reviewed === undefined).length,
    latest,
    stars,
  };
}

/** La línia de la darrera partida: «Lliga · guanyada · precisió 86 %». */
export function latestText(latest: TvLatest): string {
  const parts = [latest.origin];
  if (latest.won !== null) parts.push(latest.won ? 'guanyada' : 'perduda');
  if (latest.accuracy !== undefined) parts.push(`precisió ${latest.accuracy} %`);
  return parts.join(' · ');
}
