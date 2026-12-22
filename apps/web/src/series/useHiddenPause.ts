import { useEffect, type RefObject } from 'react';

/** Amb l’app amagada el temps no corre: avança l’inici del tram el que ha durat la pausa. */
export function useHiddenPause(since: RefObject<number>) {
  useEffect(() => {
    let hiddenAt = document.hidden ? performance.now() : null;
    function onVisibility() {
      const now = performance.now();
      if (document.hidden) hiddenAt ??= now;
      else if (hiddenAt !== null) {
        since.current += now - Math.max(hiddenAt, since.current);
        hiddenAt = null;
      }
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [since]);
}
