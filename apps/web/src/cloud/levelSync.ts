import { useEffect } from 'react';
import { circuitIds, onAdvance, raiseReached, reachedFrom, readReached } from '../series/store';
import { fetchLevels, submitLevels } from './firebase';

/** Quant s'espera després d'un nivell abans de pujar-lo, per si n'hi ha més de seguits. */
const PUSH_DELAY_MS = 4000;
/** El mínim entre dues relectures del compte en tornar a l'app. */
const PULL_GAP_MS = 5000;

/** Mentre es desa el que ve del compte, els avisos no són de cap nivell acabat de fer. */
let pulling = false;

/**
 * Ajunta els mapes del dispositiu amb els del compte. De cada joc es queda el
 * nivell més alt, i només es puja el que al compte encara no hi era.
 */
export async function syncLevels(uid: string) {
  const saved = await fetchLevels(uid) as { reached?: Record<string, unknown> } | null;
  const remote = saved?.reached ?? {};
  pulling = true;
  try { for (const id of circuitIds) raiseReached(id, remote[id]); }
  finally { pulling = false; }
  const ahead = Object.entries(readReached()).filter(([id, level]) => level > reachedFrom(remote[id]));
  if (ahead.length) await submitLevels(uid, Object.fromEntries(ahead));
}

/**
 * El progrés dels mapes al compte: en entrar-hi, després de cada nivell i en
 * tornar a l'app. Sense connexió, o amb les regles sense publicar, es continua
 * jugant igual i es torna a provar la vegada següent.
 */
export function useLevelSync(uid: string | null) {
  useEffect(() => {
    if (!uid) return;
    let timer = 0, last = 0;
    let queue = Promise.resolve();
    // Una sincronització darrere l'altra.
    const sync = () => {
      window.clearTimeout(timer);
      timer = 0;
      last = Date.now();
      queue = queue.then(() => syncLevels(uid)).catch((error: unknown) => console.warn('Els nivells al compte:', error));
    };
    const back = () => {
      // «focus» i «visibilitychange» solen arribar junts.
      if (!document.hidden && !timer && Date.now() - last > PULL_GAP_MS) sync();
    };
    // En sortir de l'app, el que quedava pendent ja no s'espera.
    const leave = () => { if (timer) sync(); };
    const visibility = () => document.hidden ? leave() : back();
    const stop = onAdvance(() => {
      if (pulling) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(sync, PUSH_DELAY_MS);
    });
    sync();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('focus', back);
    window.addEventListener('online', back);
    window.addEventListener('pagehide', leave);
    return () => {
      leave();
      stop();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('focus', back);
      window.removeEventListener('online', back);
      window.removeEventListener('pagehide', leave);
    };
  }, [uid]);
}
