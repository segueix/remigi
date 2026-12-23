import type { GameMode } from '../game/useGame';

/**
 * El registre de partides del jugador per a l'historial: **totes** les
 * partides acabades, de qualsevol mode (joc lliure, repte, lliga i partida
 * del dia), amb el resultat, la precisió i l'enllaç a la gravació de la
 * Remigi TV (`tvId`, l'id de l'arxiu) per tornar-la a veure comentada.
 *
 * El perfil (`GameRecord`, al nucli) només apunta les partides lliures,
 * perquè són les que mouen l'habilitat; aquest registre és de l'aparell
 * (`localStorage`) i entra a la còpia opcional de Drive.
 */
export const GAME_LOG_KEY = 'remigi:partides';

/** Quantes partides es guarden. */
export const GAME_LOG_MAX = 200;

export interface LoggedGame {
  /** El mateix id que la gravació a l'arxiu de la TV. */
  id: string;
  /** Quan es va acabar (ms des de 1970). */
  at: number;
  mode: GameMode;
  won: boolean;
  /** Noms dels rivals. */
  rivals: string[];
  /** Precisió del jugador (0–100), un cop calculada. */
  accuracy?: number;
  errors?: number;
  decisions?: number;
  /** Habilitat després de la partida (només el joc lliure, que la mou). */
  rating?: number;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const MODES: readonly GameMode[] = ['lliure', 'repte', 'lliga', 'dia'];

export function loadGameLog(store: Store | null): LoggedGame[] {
  try {
    const value: unknown = JSON.parse(store?.getItem(GAME_LOG_KEY) ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter(
      (item): item is LoggedGame =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as LoggedGame).id === 'string' &&
        Number.isFinite((item as LoggedGame).at) &&
        MODES.includes((item as LoggedGame).mode) &&
        typeof (item as LoggedGame).won === 'boolean' &&
        Array.isArray((item as LoggedGame).rivals),
    );
  } catch {
    return [];
  }
}

function save(store: Store | null, list: LoggedGame[]): LoggedGame[] {
  let next = list.slice(0, GAME_LOG_MAX);
  while (next.length > 0) {
    try {
      store?.setItem(GAME_LOG_KEY, JSON.stringify(next));
      return next;
    } catch {
      next = next.slice(0, -1);
    }
  }
  return next;
}

/** Apunta una partida acabada (la més nova primer). Una partida amb el mateix id se substitueix. */
export function logGame(store: Store | null, game: LoggedGame): LoggedGame[] {
  return save(store, [game, ...loadGameLog(store).filter((item) => item.id !== game.id)]);
}

/** Completa una partida ja apuntada (la precisió, l'habilitat…). */
export function updateLoggedGame(store: Store | null, id: string, patch: Partial<Omit<LoggedGame, 'id'>>): LoggedGame[] {
  const list = loadGameLog(store);
  if (!list.some((item) => item.id === id)) return list;
  return save(
    store,
    list.map((item) => (item.id === id ? { ...item, ...patch } : item)),
  );
}

/** Com es diu cada mode a l'historial. */
export const MODE_NAMES: Record<GameMode, string> = {
  lliure: 'Joc lliure',
  repte: 'Repte',
  lliga: 'Lliga',
  dia: 'Partida del dia',
};
