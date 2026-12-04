import { mergeStars, type StarState } from '../tv/stars';
import { fetchStars, submitStars } from './firebase';
import { parseStarEntry, starEntry } from './ranking';

/**
 * Sincronitza les estrelles amb la classificació: llegeix les del compte, les
 * ajunta amb les de l'aparell (`mergeStars`, mai a la baixa) i, si el compte
 * en tenia menys, les puja. Torna les estrelles ajuntades perquè l'aparell
 * també es quedi amb les del compte. Es fa en entrar a la TV o als rànquings
 * amb el compte i després de cada jeroglífic: així una pujada que va fallar
 * (sense connexió, o regles sense publicar) es torna a provar sola.
 */
export async function syncStars(uid: string, alias: string, local: StarState): Promise<StarState> {
  const remote = parseStarEntry(await fetchStars(uid));
  const merged = mergeStars(local, remote);
  const entry = starEntry(merged, alias);
  const same =
    remote !== null &&
    remote.alias === entry.alias &&
    remote.stars === entry.stars &&
    remote.perfect === entry.perfect &&
    remote.bestStreak === entry.bestStreak;
  if (!same && merged.stars > 0) await submitStars(uid, entry);
  return merged;
}
