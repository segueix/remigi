import { valid } from '../remicolles/puzzle';

// Regles del RemiSardana. Una fitxa és color * 10 + número, i cap fitxa es repeteix.

/** Les fitxes que queden a la rotllana, en el sentit del rellotge. L'última també dona la mà a la primera. */
export type Ring = readonly number[];

const arc = (ring: Ring, first: number, length: number) =>
  Array.from({ length }, (_, i) => ring[(first + i) % ring.length]);

/** Tots els grups i escales de tres fitxes de costat o més. Les escales van per ordre, pujant o baixant. */
export function sets(ring: Ring) {
  const found: number[][] = [];
  let whole = false;
  ring.forEach((_, first) => {
    for (let length = 2; length <= ring.length; length++) {
      const tiles = arc(ring, first, length);
      if (!valid(tiles)) return;
      if (length < 3) continue;
      // Un grup que fa tota la rotllana pot començar per qualsevol fitxa. Només compta un cop.
      if (length < ring.length || !whole) found.push(tiles);
      whole ||= length === ring.length;
    }
  });
  return found;
}

/**
 * Allarga una tria fins a una altra fitxa, pel costat que calgui. Torna les
 * fitxes en el sentit del rellotge, o null si no poden formar part d'un conjunt.
 */
export function stretch(ring: Ring, chosen: readonly number[], tile: number) {
  const n = ring.length;
  const target = ring.indexOf(tile), first = ring.indexOf(chosen[0]);
  const last = first + chosen.length - 1;
  const options = [
    arc(ring, first, (target - first + n) % n + 1),
    arc(ring, target, (last - target + n) % n + 1),
  ].filter(tiles => tiles.length > chosen.length && valid(tiles));
  // Quan la rotllana és tota d'un sol grup, s'hi arriba pels dos costats.
  return options.sort((a, b) => Number(b.length > 2) - Number(a.length > 2) || a.length - b.length)[0] ?? null;
}

/** Les fitxes marxen i les veïnes es donen la mà. */
export const remove = (ring: Ring, tiles: readonly number[]): Ring => ring.filter(tile => !tiles.includes(tile));

/** Busca un ordre que buidi la rotllana. Ho mira tot: amb 24 fitxes hi ha pocs milers d'estats. */
export function solve(ring: Ring) {
  const seen = new Set<string>();
  const path: number[][] = [];
  function visit(left: Ring): boolean {
    if (!left.length) return true;
    const key = left.join();
    if (seen.has(key)) return false;
    seen.add(key);
    for (const tiles of sets(left)) {
      path.push(tiles);
      if (visit(remove(left, tiles))) return true;
      path.pop();
    }
    return false;
  }
  return { path: visit(ring) ? path : null, states: seen.size };
}

/** Cada nivell és un text amb un caràcter per fitxa, en base 36: nou números per color. */
export const decode = (text: string): Ring => [...text].map(c => {
  const id = parseInt(c, 36);
  return Math.floor(id / 9) * 10 + id % 9 + 1;
});
export const encode = (ring: Ring) => ring.map(tile => (Math.floor(tile / 10) * 9 + tile % 10 - 1).toString(36)).join('');
