import { createSeries, type Effort } from '../series/progress';
import { tileKey, type Puzzle, type Placement } from './remidoku';
import type { GameSpec } from './modes';
import type { SavedPlay } from './diari';

// El desat i el pla del dia viuen a `diari.ts`, sense el generador, perquè
// l'inici els pugui llegir. Aquí només queda el que necessita el tauler.
export { STORE_KEY, loadStore, parseStore, saveStore, streaks } from './diari';
export type { DailyResult, RemidokuStore, SavedPlay } from './diari';

const count = (n: unknown) => Number.isSafeInteger(n) && Number(n) >= 0;

export function restoreBoard(p: Puzzle, spec: GameSpec, saved?: SavedPlay): SavedPlay {
  const fresh = { day: spec.day, seed: spec.seed, placed: p.start, notes: {}, hints: 0, moves: 0 };
  if (!saved || saved.day !== spec.day || saved.seed !== spec.seed) return fresh;
  const placed: Placement = {};
  const used = new Set<number>();
  for (const [k, id] of Object.entries(saved.placed)) {
    const c = Number(k);
    if (!p.open[c] || String(c) !== k || !count(id) || !p.pool[id] || used.has(id) || (p.clues[c] && p.clues[c] !== p.pool[id].n)) return fresh;
    placed[c] = id;
    used.add(id);
  }
  if (Object.values(p.start).some((id) => !used.has(id))) return fresh;
  const keys = new Set(p.pool.map(tileKey));
  const notes: SavedPlay['notes'] = {};
  for (const [k, list] of Object.entries(saved.notes ?? {})) {
    const c = Number(k);
    if (!p.open[c] || placed[c] !== undefined || !Array.isArray(list)) continue;
    const valid = [...new Set(list.filter((key) => keys.has(key)))].slice(0, 6);
    if (valid.length) notes[c] = valid;
  }
  return { ...fresh, placed, notes, moves: saved.moves, hints: saved.hints, elapsedMs: count(saved.elapsedMs) ? saved.elapsedMs : undefined };
}

export type LevelPlay = SavedPlay & Effort;
export const series = createSeries<LevelPlay>('remidoku:nivells', play => !!play.placed && typeof play.placed === 'object');
