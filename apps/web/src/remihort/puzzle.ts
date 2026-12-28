import { valid } from '../remicolles/puzzle';

// Regles del RemiHort. Una fitxa és color * 10 + número, i cap fitxa es repeteix.

/** Els solcs, d'esquerra a dreta. A cada un, les fitxes de baix a dalt. */
export type Beds = readonly (readonly number[])[];

const numbers = Array.from({ length: 36 }, (_, i) => Math.floor(i / 9) * 10 + i % 9 + 1);
/** El que es pot collir. Els grups són sempre de tres, perquè marxen abans que hi pugui caure la quarta. */
const sets = [
  ...Array.from({ length: 9 }, (_, i) => [1, 11, 21, 31].map(tile => tile + i)).flatMap(group => group.map(out => group.filter(tile => tile !== out))),
  ...numbers.flatMap(first => Array.from({ length: 7 }, (_, more) => Array.from({ length: more + 3 }, (_, i) => first + i)))
    .filter(run => run.every(tile => numbers.includes(tile)) && valid(run)),
];

const sorted = (tiles: readonly number[]) => [...tiles].sort((a, b) => a - b);
/** Si un solc s'ha de collir: totes les seves fitxes fan un sol grup o una sola escala, en qualsevol ordre. */
export const isRipe = (bed: readonly number[]) => bed.length > 2 && valid(sorted(bed));
/** Un solc només es pot sembrar si a la dreta hi ha un solc per a cada fitxa. */
export const canSow = (beds: Beds, at: number) => beds[at]?.length > 0 && at + beds[at].length < beds.length;
export const isDone = (beds: Beds) => beds.every(bed => !bed.length);

/** Sembra un solc: la fitxa de baix va al del costat, la següent al de més enllà, i així fins a la de dalt. */
export function scatter(beds: Beds, at: number): Beds {
  const tiles = beds[at];
  return beds.map((bed, i) => i === at ? [] : i > at && i <= at + tiles.length ? [...bed, tiles[i - at - 1]] : bed);
}
/** Els solcs després de sembrar-ne un i de collir els que han quedat fets, o null si no es pot. */
export const sow = (beds: Beds, at: number): Beds | null =>
  canSow(beds, at) ? scatter(beds, at).map(bed => isRipe(bed) ? [] : bed) : null;
/** Els solcs després d'unes quantes sembrades. Totes han de ser bones. */
export const replay = (beds: Beds, way: readonly number[]) => way.reduce((beds, at) => sow(beds, at)!, beds);
export const moves = (beds: Beds) => beds.flatMap((_, at) => canSow(beds, at) ? [at] : []);

export const keyOf = (beds: Beds) => beds.map(bed => bed.join('.')).join('|');

const known = new Map<string, boolean>();
/** Si les fitxes es poden repartir en grups i escales sense separar les que ja no es mouran. */
function shares(stuck: readonly (readonly number[])[], rest: readonly number[]): boolean {
  const [bed, ...others] = [...stuck].sort((a, b) => b.length - a.length || a[0] - b[0]);
  if (!bed && !rest.length) return true;
  const key = [bed ?? [], ...others].map(sorted).join(';') + '|' + sorted(rest);
  const before = known.get(key);
  if (before !== undefined) return before;
  // Un solc encallat encara ha de rebre fitxes. Si no n'hi ha cap, es reparteix la més petita.
  const held = bed ?? [Math.min(...rest)];
  const possible = sets.some(set => set.length > held.length && held.every(tile => set.includes(tile))
    && set.every(tile => held.includes(tile) || rest.includes(tile)) && shares(others, rest.filter(tile => !set.includes(tile))));
  known.set(key, possible);
  return possible;
}
/** Si encara es podrien collir totes, sense mirar en quin ordre cauen. */
export function canFinish(beds: Beds) {
  const stuck = beds.filter((bed, at) => bed.length && !canSow(beds, at));
  return shares(stuck, beds.filter(bed => !stuck.includes(bed)).flat());
}

/** Els solcs que cal sembrar per collir-ho tot, o null si ja no es pot. `states` és el que ha costat de trobar. */
export function solve(from: Beds) {
  const seen = new Set<string>();
  function visit(beds: Beds): number[] | null {
    if (isDone(beds)) return [];
    const key = keyOf(beds);
    if (seen.has(key)) return null;
    seen.add(key);
    if (!canFinish(beds)) return null;
    for (const at of moves(beds).reverse()) {
      const rest = visit(sow(beds, at)!);
      if (rest) return [at, ...rest];
    }
    return null;
  }
  const way = visit(from);
  return { way, states: seen.size };
}

/** Els solcs separats per punts, amb les fitxes en base 36: nou números per color. */
export const decode = (text: string): Beds => text.split('.').map(bed => [...bed].map(c => numbers[parseInt(c, 36)]));
export const encode = (beds: Beds) => beds.map(bed => bed.map(tile => numbers.indexOf(tile).toString(36)).join('')).join('.');
