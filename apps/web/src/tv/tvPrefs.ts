import { isAccent, type Accent } from './matxa';

/** Les preferències de Remigi TV: veus, accent, música i ritme. */
export interface TvPrefs {
  voices: boolean;
  accent: Accent;
  music: boolean;
  /** 1: el ritme de la TV; 2: ràpid (pauses més curtes entre torns). */
  speed: 1 | 2;
}

export const TV_PREFS_KEY = 'remigi:tv:preferencies';

export const DEFAULT_TV_PREFS: TvPrefs = { voices: true, accent: 'central', music: true, speed: 1 };

export function parseTvPrefs(raw: string | null): TvPrefs {
  try {
    const value = raw ? (JSON.parse(raw) as Partial<TvPrefs>) : null;
    if (!value || typeof value !== 'object') return { ...DEFAULT_TV_PREFS };
    return {
      voices: typeof value.voices === 'boolean' ? value.voices : DEFAULT_TV_PREFS.voices,
      accent: isAccent(value.accent) ? value.accent : DEFAULT_TV_PREFS.accent,
      music: typeof value.music === 'boolean' ? value.music : DEFAULT_TV_PREFS.music,
      speed: value.speed === 2 ? 2 : 1,
    };
  } catch {
    return { ...DEFAULT_TV_PREFS };
  }
}

/** Pausa després d'un torn, en mil·lisegons: més llarga si s'ha comentat. */
export function pauseAfterTurn(commented: boolean, speed: 1 | 2): number {
  const base = commented ? 900 : 1500;
  return speed === 2 ? Math.round(base / 3) : base;
}

/** «del 3 de desembre», per presentar una partida de l'historial. */
export function aboutLog(date: string, mode: string): string {
  const when = new Date(date);
  let day = '';
  if (!Number.isNaN(when.getTime())) {
    const text = when.toLocaleDateString('ca', { day: 'numeric', month: 'long', timeZone: 'Europe/Madrid' });
    day = /^1?1\b/.test(text) ? ` de l’${text}` : ` del ${text}`;
  }
  const modes: Record<string, string> = {
    lliure: ' de joc lliure',
    repte: ' del repte',
    lliga: ' de la lliga',
    dia: ' de la partida del dia',
    tv: ' de Remigi TV',
  };
  return `${modes[mode] ?? ''}${day}`.trim();
}
