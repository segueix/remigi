/**
 * El progrés de RemiCrack al compte de Google (`remicrack/{uid}` a Firestore):
 * el nivell (amb el grau de dificultat i el rècord), les ajudes acumulades,
 * les estrelles de cada nivell, els cofres oberts i els nivells oberts. Aquí
 * només hi ha com es llegeix i com s'ajunta amb el de l'aparell; la lectura i
 * la pujada són a `cloud/remicrackSync.ts`.
 */
import type { Progress } from './dificultat';
import { mergeAlbums, type Album } from './selfies';
import { parseAlbum, HELP_IDS, LEVELS_PER_DAY, MAX_HELPS, PRIZE_IDS, START_HELPS, daysBetween, type Helps, type Marks } from './desat';

export interface CrackSave {
  progress: Progress;
  helps: Helps & { gift?: string };
  /** Les estrelles de cada nivell superat. */
  stars: Record<number, number>;
  album?: Album;
  /** Els cofres del camí ja oberts (ordenats). */
  chests: number[];
  /** Els nivells oberts el dia `day` (n'entren 5 de nous cada dia). */
  open: number;
  day: string;
  /** El temps jugat i la ratxa. */
  marks: Marks;
  /** Quan va canviar per darrer cop (ms, rellotge de l'aparell que el va canviar). */
  changed: number;
  /** Quan es va començar de zero (ms; 0 si mai). */
  reset: number;
}

export const CLOUD_VERSION = 1;

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const int = (v: unknown, min: number, max = Number.MAX_SAFE_INTEGER): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

/** Llegeix el document del compte; null si no n'hi ha o no és vàlid. */
export function parseCrackSave(raw: unknown): CrackSave | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  if (d.version !== CLOUD_VERSION) return null;
  const p = d.progress as Record<string, unknown> | undefined;
  const h = d.helps as Record<string, unknown> | undefined;
  if (!p || typeof p !== 'object' || !h || typeof h !== 'object') return null;
  if (!int(p.level, 1) || typeof p.step !== 'number' || !Number.isFinite(p.step) || !int(p.fails, 0) || !int(p.best, 0)) return null;
  // «Cadenes potenciades» és més nova: els desats d'abans no en tenen.
  if (!HELP_IDS.every((id) => id === 'cadenes' || int(h[id], 0, MAX_HELPS))) return null;
  if (!int(d.open, 1) || !isDay(d.day) || !int(d.changed, 0) || !int(d.reset, 0)) return null;
  const album = parseAlbum((d.stars as { album?: unknown } | null)?.album);
  const stars: Record<number, number> = {};
  if (d.stars && typeof d.stars === 'object')
    for (const [k, v] of Object.entries(d.stars as Record<string, unknown>)) if (int(Number(k), 1) && int(v, 1, 3)) stars[Number(k)] = v;
  const chests = Array.isArray(d.chests) ? [...new Set(d.chests.filter((v): v is number => int(v, 0)))].sort((a, b) => a - b) : [];
  const m = (d.marks ?? {}) as Record<string, unknown>;
  const streak = int(m.streak, 0) ? m.streak : 0;
  const marks: Marks = { time: int(m.time, 0) ? m.time : 0, streak, best: Math.max(streak, int(m.best, 0) ? m.best : 0) };
  const helps: Helps & { gift?: string } = {
    martell: h.martell as number,
    canvi: h.canvi as number,
    moviments: h.moviments as number,
    noves: h.noves as number,
    cadenes: int(h.cadenes, 0, MAX_HELPS) ? h.cadenes : START_HELPS,
    // Els desats d'abans de les pistes guardades no en tenen.
    pista: int(h.pista, 0, MAX_HELPS) ? h.pista : 0,
  };
  if (isDay(h.gift)) helps.gift = h.gift;
  return {
    progress: {
      step: p.step,
      fails: p.fails as number,
      level: p.level as number,
      best: p.best as number,
      recent: Array.isArray(p.recent) ? p.recent.filter((s): s is number => int(s, 0, 3)).slice(-5) : [],
    },
    helps,
    stars,
    ...(Object.keys(album).length ? { album } : {}),
    chests,
    open: d.open as number,
    day: d.day as string,
    marks,
    changed: d.changed as number,
    reset: d.reset as number,
  };
}

/** Els nivells oberts avui segons un desat d'un altre dia (5 de nous cada dia). */
export function openOn(save: CrackSave, today: string): number {
  return save.open + LEVELS_PER_DAY * Math.max(0, daysBetween(save.day, today));
}

/** El document que es puja (sense `at`, que hi posa el servidor). */
export function toCloud(save: CrackSave): Record<string, unknown> {
  const helps: Record<string, unknown> = Object.fromEntries(PRIZE_IDS.map((id) => [id, save.helps[id]]));
  if (save.helps.gift) helps.gift = save.helps.gift;
  const { step, fails, level, best, recent } = save.progress;
  return {
    version: CLOUD_VERSION,
    progress: { step, fails, level, best, recent },
    helps,
    // Mapa per nivell del desat v1. Els clients antics ignoren les claus no numèriques.
    stars: { ...(save.album && Object.keys(save.album).length ? { album: save.album } : {}), ...Object.fromEntries(
      Object.keys(save.stars)
        .map(Number)
        .sort((a, b) => a - b)
        .map((k) => [String(k), save.stars[k]]),
    ) },
    chests: save.chests,
    open: save.open,
    day: save.day,
    marks: { time: save.marks.time, streak: save.marks.streak, best: save.marks.best },
    changed: save.changed,
    reset: save.reset,
  };
}

/**
 * Una empremta per saber si dos desats diuen el mateix (els nivells oberts,
 * comptats avui). Sense `withTime`, sense el temps jugat, que va pujant sol.
 */
export function fingerprint(save: CrackSave, today: string, withTime = true): string {
  const doc = toCloud({ ...save, marks: withTime ? save.marks : { ...save.marks, time: 0 } });
  return JSON.stringify({ ...doc, open: openOn(save, today), day: today });
}

const later = (a?: string, b?: string) => (a === undefined ? b : b === undefined || a >= b ? a : b);

/**
 * Ajunta el desat de l'aparell amb el del compte:
 *
 * - Si un dels dos va començar de zero després del darrer canvi de l'altre,
 *   val aquell sencer (el progrés d'abans no ha de tornar).
 * - Si no, el nivell i les ajudes són del que va més avançat (el nivell més
 *   alt; amb el mateix nivell, el que ha canviat més tard): així les ajudes
 *   gastades no tornen i les guanyades no es dupliquen.
 * - Les estrelles (la millor de cada nivell), els cofres oberts, el rècord,
 *   els nivells oberts, el temps jugat i la millor ratxa s'ajunten: mai es
 *   perden.
 */
export function mergeCrackSave(local: CrackSave, remote: CrackSave | null, today: string): CrackSave {
  if (!remote) return { ...local, open: openOn(local, today), day: today };
  if (local.reset > remote.changed) return { ...local, open: openOn(local, today), day: today };
  if (remote.reset > local.changed) return { ...remote, open: openOn(remote, today), day: today };
  const remoteWins =
    remote.progress.level > local.progress.level || (remote.progress.level === local.progress.level && remote.changed > local.changed);
  const winner = remoteWins ? remote : local;
  const album = mergeAlbums(local.album, remote.album);
  const stars: Record<number, number> = { ...local.stars };
  for (const [k, v] of Object.entries(remote.stars)) stars[Number(k)] = Math.max(stars[Number(k)] ?? 0, v);
  const helps = { ...winner.helps };
  const gift = later(local.helps.gift, remote.helps.gift);
  if (gift) helps.gift = gift;
  return {
    progress: { ...winner.progress, best: Math.max(local.progress.best, remote.progress.best) },
    helps,
    stars,
    ...(Object.keys(album).length ? { album } : {}),
    chests: [...new Set([...local.chests, ...remote.chests])].sort((a, b) => a - b),
    open: Math.max(openOn(local, today), openOn(remote, today)),
    day: today,
    // El temps jugat, el més llarg (cada aparell suma el seu des de l'últim cop); la ratxa, del més avançat.
    marks: {
      time: Math.max(local.marks.time, remote.marks.time),
      streak: winner.marks.streak,
      best: Math.max(local.marks.best, remote.marks.best, winner.marks.streak),
    },
    changed: Math.max(local.changed, remote.changed),
    reset: Math.max(local.reset, remote.reset),
  };
}
