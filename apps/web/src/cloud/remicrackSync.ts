import { dayKey, readCrackSave, writeCrackSave } from '../remicrack/desat';
import { fingerprint, mergeCrackSave, parseCrackSave, toCloud } from '../remicrack/nuvol';
import { fetchRemiCrack, submitRemiCrack } from './firebase';

/**
 * Sincronitza el progrés de RemiCrack amb el compte: llegeix el document,
 * l'ajunta amb el de l'aparell (`mergeCrackSave`), desa a l'aparell el que
 * hagi canviat i puja el resultat si el del compte no hi era o era diferent.
 * Si mentrestant s'ha jugat (el progrés de l'aparell ha canviat), no el
 * sobreescriu: ja ho farà la propera sincronització. Torna si l'aparell ha
 * canviat (per tornar a llegir el progrés a la pantalla) i l'empremta del
 * que val ara.
 */
export async function syncRemiCrack(uid: string, now = new Date()): Promise<{ pulled: boolean; print: string }> {
  const today = dayKey(now);
  const local = readCrackSave(now);
  const remote = parseCrackSave(await fetchRemiCrack(uid));
  const merged = mergeCrackSave(local, remote, today);
  const print = fingerprint(merged, today);
  const before = fingerprint(local, today);
  let pulled = false;
  if (print !== before) {
    // El temps jugat puja sol mentre es juga: no compta com a canvi del mig.
    if (fingerprint(readCrackSave(now), today, false) !== fingerprint(local, today, false)) return { pulled: false, print: '' };
    writeCrackSave(merged);
    pulled = true;
  }
  if (!remote || fingerprint(remote, today) !== print) await submitRemiCrack(uid, toCloud(merged));
  return { pulled, print };
}
