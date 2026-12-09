import { readProgress, readStars } from '../remicrack/desat';
import { fetchRemiCrackRank, submitRemiCrackRank } from './firebase';
import { parseRemiCrackEntry, remicrackEntry, type RemiCrackEntry } from './ranking';

/** La fila de la classificació amb el progrés de l'aparell: el nivell que toca i les estrelles. */
export function localRemiCrackEntry(alias: string): RemiCrackEntry {
  const stars = Object.values(readStars()).reduce((sum, n) => sum + n, 0);
  return remicrackEntry(readProgress().level, stars, alias);
}

/** Si la fila de l'aparell és més amunt del camí que la del compte (o porta més estrelles al mateix nivell). */
export function isAhead(local: RemiCrackEntry, remote: RemiCrackEntry | null): boolean {
  if (!remote) return true;
  return local.level > remote.level || (local.level === remote.level && local.stars > remote.stars);
}

/**
 * Des de la classificació (fora del joc): llegeix la fila del compte i la
 * puja si la de l'aparell va més avançada o l'àlies ha canviat. No la fa
 * baixar mai: el progrés de l'aparell pot ser d'abans d'haver-lo ajuntat amb
 * el compte (això ho fa el joc, que sí que puja el nivell tal com queda).
 * Torna la fila que val.
 */
export async function syncRemiCrackRank(uid: string, alias: string): Promise<RemiCrackEntry> {
  const local = localRemiCrackEntry(alias);
  const remote = parseRemiCrackEntry(await fetchRemiCrackRank(uid));
  const best = isAhead(local, remote) ? local : { ...remote!, alias: local.alias };
  if (!remote || remote.level !== best.level || remote.stars !== best.stars || remote.alias !== best.alias) {
    if (best.level > 1) await submitRemiCrackRank(uid, best);
  }
  return best;
}
