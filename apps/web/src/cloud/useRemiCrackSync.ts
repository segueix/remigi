import { useEffect } from 'react';
import { syncRemiCrackRank } from './remicrackRankSync';

/** Només la puntuació pública. La partida i les ajudes van a Drive. */
export function useRemiCrackSync(uid: string | null, checking: boolean, changes: unknown, alias = '') {
  useEffect(() => {
    if (!uid) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = () => {
      clearTimeout(timer);
      timer = undefined;
      void syncRemiCrackRank(uid, alias).catch(() => {});
    };
    timer = setTimeout(run, 4000);
    const hide = () => {
      if (document.hidden && timer) run();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('online', run);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('online', run);
    };
  }, [uid, alias, changes]);
  return !checking;
}
