import type { Moment } from './accuracy';
import { decodeRecording, encodeRecording, type EncodedRecording, type Recording } from './recording';

/**
 * L'arxiu de la Remigi TV: les últimes partides acabades, gravades per
 * tornar-les a veure amb comentaris. Viu a `localStorage` com la col·lecció de
 * jeroglífics; si l'emmagatzematge falla (navegació privada, quota plena),
 * la partida simplement no es grava i el joc continua igual.
 */
export const TV_ARCHIVE_KEY = 'remigi:tv-partides';

/** Quantes partides es guarden; les velles van sortint per sota. */
export const TV_ARCHIVE_MAX = 30;

/** D'on ve la partida: una de les teves (amb el mode) o una de la TV en directe. */
export type TvOrigin = 'lliure' | 'repte' | 'lliga' | 'dia' | 'directe';

export interface ArchivedGame {
  /** Identificador estable dins de l'arxiu. */
  id: string;
  /** Quan es va acabar (ms des de 1970). */
  at: number;
  origin: TvOrigin;
  /** Noms dels jugadors, en l'ordre de la partida. */
  names: string[];
  /** Índex del guanyador dins de `names` (-1 si no se sap). */
  winner: number;
  /** Moviments de la partida. */
  turns: number;
  /** Precisió del jugador (0–100) en les partides seves, quan ja s'ha calculat (vegeu `accuracy.ts`). */
  accuracy?: number;
  /** Errades i torns amb jugada del jugador, d'on surt la precisió. */
  errors?: number;
  decisions?: number;
  /** Els moments destacats del jugador, per al resum (vegeu `highlights.ts`). */
  moments?: Moment[];
  data: EncodedRecording;
}

/** L'identificador d'arxiu d'una partida acabada a l'instant `at`. */
export function archiveId(at: number, seed: number): string {
  return `${at.toString(36)}-${seed.toString(36)}`;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const ORIGINS: readonly TvOrigin[] = ['lliure', 'repte', 'lliga', 'dia', 'directe'];

export function loadArchive(store: Store | null): ArchivedGame[] {
  try {
    const value: unknown = JSON.parse(store?.getItem(TV_ARCHIVE_KEY) ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter(
      (item): item is ArchivedGame =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as ArchivedGame).id === 'string' &&
        Number.isFinite((item as ArchivedGame).at) &&
        ORIGINS.includes((item as ArchivedGame).origin) &&
        Array.isArray((item as ArchivedGame).names) &&
        typeof (item as ArchivedGame).data === 'object',
    );
  } catch {
    return [];
  }
}

/** Una entrada d'arxiu a partir d'una gravació acabada. */
export function archiveEntry(recording: Recording, origin: TvOrigin, at = Date.now()): ArchivedGame {
  const { start } = recording;
  return {
    id: archiveId(at, start.seed),
    at,
    origin,
    names: start.players.map((player) => player.name),
    winner: -1,
    turns: recording.moves.length,
    data: encodeRecording(recording),
  };
}

/**
 * Afegeix una partida a l'arxiu (la més nova primer) i el desa. Les partides
 * sense cap moviment no valen la pena. Si l'arxiu no hi cap, es van traient
 * les més velles fins que hi cap.
 */
export function addToArchive(
  store: Store | null,
  recording: Recording,
  origin: TvOrigin,
  winnerId: string | undefined,
  at = Date.now(),
): ArchivedGame[] {
  const list = loadArchive(store);
  if (recording.moves.length === 0) return list;
  const entry = archiveEntry(recording, origin, at);
  entry.winner = recording.start.players.findIndex((player) => player.id === winnerId);
  let next = [entry, ...list.filter((item) => item.id !== entry.id)].slice(0, TV_ARCHIVE_MAX);
  while (next.length > 0) {
    try {
      store?.setItem(TV_ARCHIVE_KEY, JSON.stringify(next));
      return next;
    } catch {
      next = next.slice(0, -1);
    }
  }
  return next;
}

/** Apunta la precisió del jugador a una partida de l'arxiu (si encara hi és). */
export function setArchiveAccuracy(
  store: Store | null,
  id: string,
  result: { accuracy: number; errors: number; decisions: number; moments?: Moment[] },
): ArchivedGame[] {
  const list = loadArchive(store);
  const next = list.map((item) => (item.id === id ? { ...item, ...result } : item));
  try {
    store?.setItem(TV_ARCHIVE_KEY, JSON.stringify(next));
  } catch {
    // Sense emmagatzematge, l'arxiu queda com era.
  }
  return next;
}

export function removeFromArchive(store: Store | null, id: string): ArchivedGame[] {
  const next = loadArchive(store).filter((item) => item.id !== id);
  try {
    store?.setItem(TV_ARCHIVE_KEY, JSON.stringify(next));
  } catch {
    // Sense emmagatzematge, l'arxiu queda com era.
  }
  return next;
}

/** La gravació d'una entrada, o `null` si ve malmesa. */
export function recordingOf(entry: ArchivedGame): Recording | null {
  return decodeRecording(entry.data);
}
