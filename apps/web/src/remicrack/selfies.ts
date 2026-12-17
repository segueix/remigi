import { CHAPTER_LENGTH } from './capitols';
import type { RemiColor } from './desat';

export const LEVEL_PIXELS = 30;
export const CHEST_PIXELS = 50;
export const TOTAL_PIXELS = 600;
export const finishedChapters = (current: number) => Math.floor((current - 1) / CHAPTER_LENGTH);
export type Stamp = { color: RemiColor; day: string };
// null = s'han fet els quinze nivells amb el joc nou, però encara falta algun cofre.
export type Album = Record<number, Stamp | null>;

export function fragments(chapter: number, current: number, opened: ReadonlySet<number>, album: Album) {
  const levels = Math.max(0, Math.min(CHAPTER_LENGTH, current - 1 - (chapter - 1) * CHAPTER_LENGTH));
  const missing = [0, 1, 2].map(n => 3 * (chapter - 1) + n).filter(n => !opened.has(n));
  const full = levels === CHAPTER_LENGTH && !!album[chapter];
  return { levels, missing, pixels: full ? TOTAL_PIXELS : levels * LEVEL_PIXELS + (3 - missing.length) * CHEST_PIXELS };
}

/** Les postals del joc antic es conserven, encara que faltés algun cofre. */
export function updateAlbum(book: Album, current: number, opened: ReadonlySet<number>, color: RemiColor, day: string, newChapter = 0): Album {
  const next = { ...book };
  for (let c = 1; c <= finishedChapters(current); c++) {
    if (next[c]) continue;
    if (next[c] === undefined && c !== newChapter) next[c] = { color, day: '' };
    else next[c] = fragments(c, current, opened, next).missing.length ? null : { color, day };
  }
  return next;
}

export function mergeAlbums(a: Album = {}, b: Album = {}): Album {
  const out = { ...a };
  for (const [key, incoming] of Object.entries(b)) {
    const n = Number(key);
    const old = out[n];
    // Una data real preval sobre una migració. Si dos aparells acaben la mateixa, conservem la primera.
    if (!old || (incoming && (incoming.day || 'z') + incoming.color < (old.day || 'z') + old.color)) out[n] = incoming;
  }
  return out;
}

/** Grups 2×2 en ordre estable, amb alguns detalls de la cara reservats per al final. */
export function mosaicOrder(chapter: number): number[] {
  let seed = chapter;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  return Array.from({ length: 150 }, (_, i) => {
    const x = i % 15, y = Math.floor(i / 15);
    return { cell: y * 60 + x * 2, order: rand() + (x >= 2 && x <= 3 && y >= 4 && y <= 5 ? 1 : 0) };
  }).sort((a, b) => a.order - b.order).flatMap(({ cell }) => [cell, cell + 1, cell + 30, cell + 31]);
}
