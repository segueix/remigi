import { useEffect, useRef, useState } from 'react';
import { dayKey, readCrackSave } from '../remicrack/desat';
import { fingerprint } from '../remicrack/nuvol';
import { submitRemiCrackRank } from './firebase';
import { localRemiCrackEntry } from './remicrackRankSync';
import { syncRemiCrack } from './remicrackSync';

/** Quant s'espera després d'un canvi abans de pujar-lo (es van ajuntant els canvis seguits). */
const PUSH_DELAY_MS = 4000;
/** Si la primera lectura del compte no respon, no es fa esperar més el regal del dia. */
const SETTLE_TIMEOUT_MS = 6000;
/** El mínim entre dues relectures del compte en tornar a l'app. */
const PULL_GAP_MS = 5000;

/**
 * El progrés de RemiCrack al compte de Google: en entrar-hi (o en obrir
 * RemiCrack amb la sessió feta) l'ajunta amb el de l'aparell i, si ha canviat,
 * crida `onPulled` perquè la pantalla el torni a llegir. Després, cada vegada
 * que `changes` canvia (s'acaba un nivell, es gasta o es guanya una ajuda…),
 * el puja al cap d'uns segons, i en amagar la pàgina si en quedava un de
 * pendent. Torna `settled`: ja s'ha fet la primera lectura (o no hi ha
 * compte), per donar el regal del dia sobre el progrés bo.
 *
 * Després de cada sincronització, si el nivell, les estrelles o l'àlies han
 * canviat, també s'actualitza la fila de la classificació (`alias`).
 */
export function useRemiCrackSync(
  uid: string | null,
  checking: boolean,
  changes: unknown,
  onPulled: () => void,
  alias = '',
): boolean {
  const [syncedUid, setSyncedUid] = useState<string | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const pulled = useRef(onPulled);
  pulled.current = onPulled;
  /** L'empremta del darrer progrés que se sap que és igual al del compte. */
  const lastPrint = useRef('');
  const queue = useRef<Promise<void>>(Promise.resolve());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aliasRef = useRef(alias);
  aliasRef.current = alias;
  /** La darrera fila de la classificació que s'ha pujat (per no tornar-la a pujar igual). */
  const lastRank = useRef('');

  /* Una sincronització rere l'altra, mai dues alhora. */
  const run = useRef((id: string) => {
    queue.current = queue.current.then(() =>
      syncRemiCrack(id)
        .then(async ({ pulled: changed, print }) => {
          lastPrint.current = print;
          if (changed) pulled.current();
          // La classificació, amb el progrés ja ajuntat amb el del compte.
          const entry = localRemiCrackEntry(aliasRef.current);
          const key = `${id}|${JSON.stringify(entry)}`;
          // També al nivell 1 (després de «Començar de zero»): la classificació no hi treu qui no n'ha superat cap.
          if (print && key !== lastRank.current) {
            await submitRemiCrackRank(id, entry)
              .then(() => {
                lastRank.current = key;
              })
              .catch((error: unknown) => console.warn('RemiCrack a la classificació:', error));
          }
        })
        .catch((error: unknown) => {
          lastPrint.current = '';
          console.warn('RemiCrack al compte:', error);
        }),
    );
    return queue.current;
  });

  /* En entrar al compte: la primera lectura. */
  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    setTimedOut(false);
    const wait = setTimeout(() => setTimedOut(true), SETTLE_TIMEOUT_MS);
    void run.current(uid).then(() => {
      clearTimeout(wait);
      if (!cancelled) setSyncedUid(uid);
    });
    return () => {
      cancelled = true;
      clearTimeout(wait);
    };
  }, [uid]);

  /* Després de cada canvi, la pujada (si el progrés és diferent del del compte). */
  const ready = uid !== null && syncedUid === uid;
  useEffect(() => {
    if (!ready || !uid) return;
    const now = new Date();
    if (fingerprint(readCrackSave(now), dayKey(now)) === lastPrint.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      void run.current(uid);
    }, PUSH_DELAY_MS);
  }, [ready, uid, changes]);

  /*
   * En tornar a l'app (s'havia deixat oberta en segon pla, o en un altre
   * aparell s'ha jugat mentrestant), es torna a llegir el compte: si no, el
   * progrés d'un altre aparell no arribava fins a tornar a obrir RemiCrack.
   */
  useEffect(() => {
    if (!ready || !uid) return;
    let last = 0;
    const pull = () => {
      if (document.visibilityState !== 'visible' || timer.current) return;
      // «focus» i «visibilitychange» solen arribar junts: una sola lectura.
      if (Date.now() - last < PULL_GAP_MS) return;
      last = Date.now();
      void run.current(uid);
    };
    document.addEventListener('visibilitychange', pull);
    window.addEventListener('focus', pull);
    return () => {
      document.removeEventListener('visibilitychange', pull);
      window.removeEventListener('focus', pull);
    };
  }, [ready, uid]);

  /* En amagar la pàgina (o tancar-la), la pujada pendent no s'espera. */
  useEffect(() => {
    if (!uid) return;
    const flush = () => {
      if (!timer.current) return;
      clearTimeout(timer.current);
      timer.current = null;
      void run.current(uid);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [uid]);

  return uid === null ? !checking : syncedUid === uid || timedOut;
}
