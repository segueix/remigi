import { valid } from '../remicolles/puzzle';
import { links } from '../remisalts/puzzle';

// Regles del RemiTruita. Una fitxa és color * 10 + número, i cap fitxa es repeteix.

/** Les fitxes de la paella, de dalt a baix. */
export type Pile = readonly number[];

/** Els girs de més que es poden fer per sobre del mínim. */
export const SPARE = 1;

/** Les fitxes que marxen cap al plat: tres o més de seguides que fan un grup o una escala. */
export function served(pile: Pile) {
  const tiles: number[] = [];
  for (let first = 0; first + 2 < pile.length; first++) {
    if (!links(pile[first], pile[first + 1]) || !valid(pile.slice(first, first + 3))) continue;
    let end = first + 3;
    while (end < pile.length && valid(pile.slice(first, end + 1))) end++;
    tiles.push(...pile.slice(first, end).filter(tile => !tiles.includes(tile)));
  }
  return tiles;
}

/**
 * Gira les `count` fitxes de dalt. Torna la pila acabada de girar i com queda
 * cada vegada que en marxen, perquè les que cauen poden fer combinacions noves.
 */
export function flip(pile: Pile, count: number): Pile[] {
  const steps: Pile[] = [[...pile.slice(0, count).reverse(), ...pile.slice(count)]];
  for (;;) {
    const now = steps[steps.length - 1], gone = served(now);
    if (!gone.length) return steps;
    steps.push(now.filter(tile => !gone.includes(tile)));
  }
}
export const flipped = (pile: Pile, count: number) => {
  const steps = flip(pile, count);
  return steps[steps.length - 1];
};
export const replay = (pile: Pile, route: readonly number[]) => route.reduce(flipped, pile);

/** Una manera de repartir les fitxes: a quin conjunt va cadascuna, i quants n'hi ha. */
interface Deal { of: number[]; count: number }
const known = new Map<number, Deal[]>();
/** Un número per a cada conjunt de fitxes, sigui quin sigui l'ordre. */
const setOf = (tiles: Pile) => tiles.reduce((sum, tile) => sum + 2 ** tile, 0);
/**
 * Totes les maneres de repartir les fitxes en grups i escales de tres o de quatre.
 * Més llargues no en surten mai, perquè amb tres ja marxen i un gir només pot
 * ajuntar dues parelles.
 */
function deals(tiles: Pile): Deal[] {
  if (!tiles.length) return [{ of: [], count: 0 }];
  const key = setOf(tiles);
  const before = known.get(key);
  if (before) return before;
  const left = [...tiles].sort((a, b) => a - b);
  const first = left[0], has = (tile: number) => left.includes(tile);
  const same = [first % 10, first % 10 + 10, first % 10 + 20, first % 10 + 30].filter(tile => tile !== first && has(tile));
  const sets = same.length === 3 ? [same, ...same.map(out => same.filter(tile => tile !== out))] : same.length === 2 ? [same] : [];
  for (const run of [[first + 1, first + 2], [first + 1, first + 2, first + 3]]) if (run.every(has)) sets.push(run);
  const found = sets.flatMap(set => deals(left.filter(tile => tile !== first && !set.includes(tile))).map(({ of, count }) => {
    const mine = [...of];
    for (const tile of [first, ...set]) mine[tile] = count + 1;
    return { of: mine, count: count + 1 };
  }));
  known.set(key, found);
  return found;
}

/** Si les fitxes que queden encara es poden repartir totes. */
export const canServe = (pile: Pile) => deals(pile).length > 0;

/**
 * Els girs que calen com a mínim, o infinit si en sobraria alguna. Cada gir posa de
 * costat dues fitxes que no ho eren, i cada vegada que en marxen n'hi ha dues més que
 * es toquen sense girar res.
 */
export function atLeast(pile: Pile) {
  let least = Infinity;
  for (const { of, count } of deals(pile)) {
    let missing = pile.length - 2 * count + 1;
    for (let i = 1; i < pile.length; i++) if (of[pile[i]] === of[pile[i - 1]] && links(pile[i], pile[i - 1])) missing--;
    least = Math.min(least, count && Math.max(1, missing));
  }
  return least;
}

/** El camí més curt per buidar la paella, si n'hi ha cap de `most` girs o menys. */
export function solve(pile: Pile, most: number) {
  let states = 0;
  for (let limit = atLeast(pile); limit <= most; limit++) {
    // Amb quants girs ja se sap que no n'hi ha prou des de cada pila.
    const failed = new Map<string, number>();
    const visit = (pile: Pile, left: number, last: number): number[] | null => {
      if (!pile.length) return [];
      if (atLeast(pile) > left) return null;
      const key = String.fromCharCode(...pile);
      if ((failed.get(key) ?? -1) >= left) return null;
      states++;
      for (let count = 2; count <= pile.length; count++) {
        if (count === last) continue;
        const next = flipped(pile, count);
        const same = next.length === pile.length;
        // Girar dos cops el mateix no porta enlloc.
        const rest = visit(next, left - 1, same ? count : 0);
        if (rest) return [count, ...rest];
      }
      failed.set(key, left);
      return null;
    };
    const path = visit(pile, limit, 0);
    if (path) return { path, states };
  }
  return { path: null, states };
}

export interface Level {
  pile: Pile;
  /** El mínim de girs. */
  shortest: number;
  /** Els que es poden fer. */
  limit: number;
}

/** Cada nivell és el mínim de girs i un caràcter per fitxa, en base 36: nou números per color. */
export function decode(text: string): Level {
  const shortest = Number(text[0]);
  const pile = [...text.slice(1)].map(c => {
    const id = parseInt(c, 36);
    return Math.floor(id / 9) * 10 + id % 9 + 1;
  });
  return { pile, shortest, limit: shortest + SPARE };
}
export const encode = (pile: Pile, shortest: number) =>
  shortest + pile.map(tile => (Math.floor(tile / 10) * 9 + tile % 10 - 1).toString(36)).join('');
