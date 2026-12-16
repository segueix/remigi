import { useEffect, useState } from 'react';
import { useMusicPrefs } from '../musica/useMusicPrefs';
import type { Inici } from './compositor';
import { pianoEngine, type Sonant } from './motor';
import type { Joc } from './perfils';

interface Options {
  /** Si la pantalla vol música ara (per defecte, sí). */
  active?: boolean;
  /** Interruptor propi del joc (el RemiCrack); si no, el general de la configuració. */
  on?: boolean;
  /** Volum propi del joc (0–100); si no, el general. */
  volume?: number;
  /** Punt de partida imposat (la melodia del capítol del RemiCrack). */
  inici?: Inici;
  /** Una peça diferent dins del mateix joc (canvia amb el capítol). */
  variant?: string;
}

/**
 * La música de piano d'un joc: sona mentre la pantalla és oberta i la música
 * no està apagada, per a l'edat triada a la configuració. Si l'edat canvia,
 * comença una peça nova al moment. En sortir, la música s'esvaeix (si la
 * pantalla següent és del mateix joc, continua sense tall).
 */
export function usePianoMusic(joc: Joc | null, options: Options = {}) {
  const [prefs] = useMusicPrefs();
  const on = options.on ?? prefs.on;
  const volume = options.volume ?? prefs.volume;
  const active = (options.active ?? true) && joc !== null && on && volume > 0;
  const inici = options.inici;
  const variant = options.variant;

  useEffect(() => {
    if (!active || !joc) return;
    const engine = pianoEngine();
    engine.claim({ joc, edat: prefs.edat, volume, inici, variant });
    return () => engine.release(joc);
    // El volum i el punt de partida es llegeixen en començar; el volum es canvia a part.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, joc, prefs.edat, variant]);

  useEffect(() => {
    if (active) pianoEngine().setVolume(volume);
  }, [active, volume]);

  return { on: active, edat: prefs.edat };
}

/** El que sona ara (tonalitat, textura…), mirat cada segon. */
export function usePianoNow(enabled = true): Sonant | null {
  const [now, setNow] = useState<Sonant | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const update = () => setNow(pianoEngine().playing());
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [enabled]);
  return enabled ? now : null;
}
