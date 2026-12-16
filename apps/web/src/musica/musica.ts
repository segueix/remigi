import { EDATS, type Edat } from '../piano/perfils';

/**
 * Les preferències de la música (vegeu docs/MUSICA-PIANO.md).
 *
 * La música dels jocs és el piano de cua que l'app compon al moment
 * (`piano/`). Les peces no es desen enlloc i no s'hi pot tornar: cada vegada
 * en sona una de nova. Només es guarda si sona, a quin volum i per a quina
 * edat es compon.
 */

export const MUSIC_PREFS_KEY = 'remigi:musica';

/**
 * Les claus on abans es desaven les peces compostes (el registre de «Música
 * infinita», les empremtes de les peces sentides i les llavors del piano).
 * Ara no es desa cap peça, i les que hi havia s'esborren (`forgetComposedMusic`).
 */
export const COMPOSED_MUSIC_KEYS = ['remigi:musica-registre', 'remigi:musica-vistes', 'remigi:musica-darrer', 'remigi:piano-llavors'] as const;

/* ---------- Preferències ---------- */

export interface MusicPrefs {
  /** Sona la música de piano als jocs (i entre partides). */
  on: boolean;
  /** Volum, de 0 a 100. */
  volume: number;
  /** Per a quina franja d'edat es compon la música (vegeu `piano/perfils.ts`). */
  edat: Edat;
}

export const DEFAULT_MUSIC: MusicPrefs = { on: true, volume: 60, edat: 'adult' };

export function parseMusicPrefs(raw: string | null): MusicPrefs {
  try {
    const value = raw ? (JSON.parse(raw) as Partial<MusicPrefs>) : null;
    if (!value || typeof value !== 'object') return { ...DEFAULT_MUSIC };
    const volume = Number(value.volume);
    return {
      on: typeof value.on === 'boolean' ? value.on : DEFAULT_MUSIC.on,
      volume: Number.isFinite(volume) ? Math.max(0, Math.min(100, Math.round(volume))) : DEFAULT_MUSIC.volume,
      edat: EDATS.includes(value.edat as Edat) ? (value.edat as Edat) : DEFAULT_MUSIC.edat,
    };
  } catch {
    return { ...DEFAULT_MUSIC };
  }
}

/** Esborra de l'aparell les peces que s'havien desat abans (en obrir l'app). */
export function forgetComposedMusic(store: Pick<Storage, 'removeItem'> | null): void {
  for (const key of COMPOSED_MUSIC_KEYS) {
    try {
      store?.removeItem(key);
    } catch {
      // Sense accés a l'emmagatzematge, tampoc no s'hi pot desar res.
    }
  }
}
