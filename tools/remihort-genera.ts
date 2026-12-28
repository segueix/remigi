/**
 * Genera els nivells del RemiHort: `npx tsx tools/remihort-genera.ts`.
 *
 * Parteix de l'hort buit i desfà sembrades, de manera que cada nivell té solució. La dificultat
 * és la probabilitat d'acabar de dos jugadors que mai no fan una sembrada que trenqui el
 * repartiment: l'un tria a l'atzar i l'altre cull sempre que pot. Compta el que ho fa millor.
 * Es calcula exacta. Es descarten els horts que es resolen amb una sola regla fixa.
 */
import { writeFileSync } from 'node:fs';
import { canFinish, encode, isDone, isRipe, keyOf, moves, replay, solve, sow, type Beds } from '../apps/web/src/remihort/puzzle';

const PER_SERIES = 10, MOST_TILES = 4, MOST_MOVES = 28;
// Solcs, mida dels conjunts i probabilitat del primer i de l'últim nivell.
const series: [number, number[], number, number][] = [
  [6, [3, 3, 3, 3], .5, .44], [6, [3, 3, 3, 4], .48, .42],
  [6, [3, 3, 3, 3, 3], .44, .38], [7, [3, 3, 3, 3], .42, .36],
  [6, [3, 3, 3, 3, 4], .38, .32], [7, [3, 3, 3, 4], .36, .3],
  [7, [3, 3, 3, 3, 3], .33, .27], [7, [3, 3, 3, 3, 4], .3, .25],
  [8, [3, 3, 3, 3, 3], .28, .23], [7, [3, 3, 3, 3, 3, 3], .25, .2],
  [8, [3, 3, 3, 3, 4], .23, .19], [7, [3, 3, 3, 3, 3, 4], .2, .16],
  [8, [3, 3, 3, 3, 3, 3], .17, .13], [8, [3, 3, 3, 3, 3, 4], .14, .1],
];

let seed = 0;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
}
const below = (n: number) => Math.floor(random() * n);
function shuffle<T>(list: T[]) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = below(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Grups i escales sense cap fitxa repetida, o null si dos es trepitgen. Els de quatre són escales. */
function pickSets(sizes: number[]) {
  const sets = sizes.map(size => {
    const number = 1 + below(9), first = 10 * below(4) + 1 + below(10 - size);
    return size === 3 && random() < .5 ? shuffle([0, 1, 2, 3]).slice(0, 3).map(color => color * 10 + number) : Array.from({ length: size }, (_, i) => first + i);
  });
  const groups = sets.filter(set => set[1] - set[0] !== 1).length;
  return new Set(sets.flat()).size === sets.flat().length && groups && groups < sets.length ? shuffle(sets) : null;
}
/** Un hort que surt de desfer sembrades des de l'hort buit, o null si no hi ha manera. */
function build(count: number, sizes: number[]): Beds | null {
  const sets = pickSets(sizes);
  if (!sets) return null;
  let beds: Beds = Array.from({ length: count }, () => []);
  const steps = 8 + below(14);
  for (let tries = 0, made = 0; made < steps || sets.length; tries++) {
    if (tries > 120) return null;
    const at = below(count - 1), reach = 1 + below(Math.min(MOST_TILES, count - 1 - at));
    if (beds[at].length) continue;
    const next = beds.map(bed => [...bed]), fresh = sets.length > 0 && random() < .5;
    if (fresh) {
      // La sembrada que es desfà va collir aquest conjunt.
      const free = Array.from({ length: reach }, (_, i) => at + 1 + i).filter(i => !next[i].length);
      if (!free.length) continue;
      next[free[below(free.length)]] = shuffle([...sets[0]]);
    }
    const landed = next.slice(at + 1, at + 1 + reach);
    if (landed.some(bed => !bed.length)) continue;
    next[at] = landed.map(bed => bed.pop()!);
    const after = next.some(isRipe) ? null : sow(next, at);
    if (!after || keyOf(after) !== keyOf(beds)) continue;
    if (fresh) sets.shift();
    beds = next;
    made++;
  }
  return beds;
}

type Player = (beds: Beds, safe: number[]) => number[];
const tiles = (beds: Beds) => beds.flat().length;
const harvests: Player = (beds, safe) => {
  const best = safe.filter(at => tiles(sow(beds, at)!) < tiles(beds));
  return best.length ? best : safe;
};
const fixed: Player[] = [
  (_, safe) => safe.slice(0, 1), (_, safe) => safe.slice(-1),
  (beds, safe) => harvests(beds, safe).slice(0, 1), (beds, safe) => harvests(beds, safe).slice(-1),
];
/** La probabilitat exacta que un jugador ho culli tot. */
function chance(from: Beds, player: Player) {
  const known = new Map<string, number>();
  function visit(beds: Beds): number {
    if (isDone(beds)) return 1;
    const key = keyOf(beds), before = known.get(key);
    if (before !== undefined) return before;
    const safe = moves(beds).filter(at => canFinish(sow(beds, at)!)), all = safe.length ? player(beds, safe) : [];
    const value = all.length ? all.reduce((sum, at) => sum + visit(sow(beds, at)!), 0) / all.length : 0;
    known.set(key, value);
    return value;
  }
  return visit(from);
}

const levels: string[] = [];
series.forEach(([count, sizes, easy, hard], s) => {
  seed = 20261228 + s;
  const report: string[] = [];
  let tried = 0;
  for (let i = 0; i < PER_SERIES; i++) {
    const target = easy + (hard - easy) * i / (PER_SERIES - 1);
    let found = '';
    while (!found) {
      const beds = build(count, sizes);
      if (!beds || beds.filter(bed => bed.length).length < count - 1) continue;
      tried++;
      const way = solve(beds).way!;
      // Gairebé cada sembrada ha de ser una tria.
      if (way.length > MOST_MOVES || way.filter((_, n) => moves(replay(beds, way.slice(0, n))).length > 1).length < way.length * .6) continue;
      if (fixed.some(player => chance(beds, player))) continue;
      const text = encode(beds), near = Math.max(target * .06, .012);
      const free = chance(beds, (_, safe) => safe);
      if (free > target + near || levels.includes(text) || Math.abs(Math.max(free, chance(beds, harvests)) - target) > near) continue;
      found = text;
      report.push(Math.round(100 * target) + '%/' + way.length);
    }
    levels.push(found);
  }
  console.log('Sèrie ' + (s + 1), `${count} solcs, ${sizes.join('')}`, tried + ' horts', Math.round(performance.now() / 1000) + ' s ·', report.join(' '));
});

writeFileSync(new URL('../apps/web/src/remihort/levels.ts', import.meta.url),
  '// Fitxer generat per tools/remihort-genera.ts. No l’editis a mà.\n' +
  'export default [\n' + levels.map(level => `  '${level}',\n`).join('') + '];\n');
