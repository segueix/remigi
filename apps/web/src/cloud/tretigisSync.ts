import { fetchTretigis, submitTretigis } from './firebase';
import { parseTretigisEntry, tretigisEntry } from './ranking';

/**
 * Sincronitza el rècord del Tretigis amb la classificació: llegeix el del
 * compte, es queda el més alt dels dos i, si el de l'aparell és més alt (o
 * l'àlies ha canviat), el puja. Torna el rècord que val, perquè l'aparell
 * també es quedi amb el del compte. Es fa en obrir el Tretigis, en acabar
 * una partida i en mirar la classificació: una pujada que va fallar es torna
 * a provar sola.
 */
export async function syncTretigis(uid: string, alias: string, localBest: number): Promise<number> {
  const remote = parseTretigisEntry(await fetchTretigis(uid));
  const best = Math.max(localBest, remote?.best ?? 0);
  const entry = tretigisEntry(best, alias);
  const same = remote !== null && remote.best === entry.best && remote.alias === entry.alias;
  if (!same && entry.best > 0) await submitTretigis(uid, entry);
  return best;
}
