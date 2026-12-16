import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_MUSIC, MUSIC_PREFS_KEY, parseMusicPrefs, type MusicPrefs } from './musica';

/** Avís a tota l'app quan canvien les preferències (la configuració dins d'un joc ha de canviar la música que sona). */
const CHANGED = 'remigi:musica-canviada';

function read(): MusicPrefs {
  try {
    return parseMusicPrefs(localStorage.getItem(MUSIC_PREFS_KEY));
  } catch {
    return { ...DEFAULT_MUSIC };
  }
}

/**
 * Si sona música, a quin volum i per a quina edat es compon. És una
 * preferència del dispositiu, com l'aspecte de les fitxes: viu a localStorage
 * i, si falla, es queda la de sèrie. Tots els que la fan servir es mantenen al
 * dia: si es canvia a la configuració, la música del joc obert canvia de
 * seguida.
 */
export function useMusicPrefs(): [MusicPrefs, (next: MusicPrefs) => void] {
  const [prefs, setPrefs] = useState<MusicPrefs>(read);

  useEffect(() => {
    const sync = (event: Event) => setPrefs((event as CustomEvent<MusicPrefs>).detail ?? read());
    const storage = (event: StorageEvent) => {
      if (event.key === MUSIC_PREFS_KEY) setPrefs(read());
    };
    window.addEventListener(CHANGED, sync);
    window.addEventListener('storage', storage);
    return () => {
      window.removeEventListener(CHANGED, sync);
      window.removeEventListener('storage', storage);
    };
  }, []);

  const set = useCallback((next: MusicPrefs) => {
    setPrefs(next);
    try {
      localStorage.setItem(MUSIC_PREFS_KEY, JSON.stringify(next));
    } catch {
      // Sense emmagatzematge, la tria dura mentre duri la pestanya.
    }
    window.dispatchEvent(new CustomEvent<MusicPrefs>(CHANGED, { detail: next }));
  }, []);

  return [prefs, set];
}

/** Les preferències tal com són ara, fora de React (el Tretigis i el RemiCrack). */
export function currentMusicPrefs(): MusicPrefs {
  return read();
}

/** El `localStorage`, si n'hi ha (navegació privada pot no deixar-hi entrar). */
export function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
