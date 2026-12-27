/**
 * Genera els nivells del RemiMoll: `npx tsx tools/remimoll-genera.ts`.
 *
 * Barreja grups i escales sencers, un per vaixell, i es queda les cues que es poden carregar
 * del tot amb la dificultat que toca. La dificultat és la probabilitat d'acabar de dos jugadors
 * que mai no fan un moviment que trenqui el repartiment: l'un tria a l'atzar i l'altre omple
 * primer els vaixells a mitges. Compta el que ho fa millor. Es calcula exacta.
 */
import { writeFileSync } from 'node:fs';
import { begin, canFinish, DOCK, encode, isDone, keyOf, moves, replay, shipAt, solve, step, type Level, type State } from '../apps/web/src/remimoll/puzzle';

const PER_SERIES = 10;
// Places dels vaixells, quants n'hi ha d'amarrats, llocs del moll i probabilitat del primer i de l'últim nivell.
const series: [number[], number, number, number, number][] = [
  [[3, 3, 3, 3], 2, 1, .5, .44], [[3, 3, 3, 4], 2, 1, .48, .42],
  [[3, 3, 3, 3, 3], 3, 1, .44, .38], [[3, 3, 4, 4], 2, 1, .42, .36],
  [[3, 3, 3, 3, 3], 2, 2, .38, .32], [[3, 3, 3, 3, 4], 3, 1, .36, .3],
  [[3, 3, 3, 3, 4], 2, 2, .33, .27], [[3, 3, 3, 4, 4], 3, 1, .3, .25],
  [[3, 3, 3, 3, 3, 3], 3, 1, .28, .23], [[3, 3, 3, 4, 4], 2, 2, .25, .2],
  [[3, 3, 4, 4, 4], 3, 1, .23, .19], [[3, 3, 3, 3, 3, 4], 3, 2, .2, .16],
  [[3, 3, 3, 3, 4, 4], 3, 2, .17, .13], [[3, 3, 3, 4, 4, 4], 3, 2, .14, .1],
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

/** Una cua que surt de barrejar un conjunt per vaixell, amb grups i escales, o null si dos es trepitgen. */
function build(sizes: number[], moorings: number, berths: number): Level | null {
  const ships = shuffle([...sizes]), queue: number[] = [];
  let groups = 0;
  for (const size of ships) {
    const group = random() < .5, number = 1 + below(9), first = 10 * below(4) + 1 + below(10 - size);
    const set = group ? shuffle([0, 1, 2, 3]).slice(0, size).map(color => color * 10 + number) : Array.from({ length: size }, (_, i) => first + i);
    if (set.some(tile => queue.includes(tile))) return null;
    groups += Number(group);
    queue.push(...set);
  }
  return groups && groups < ships.length ? { queue: shuffle(queue), ships, moorings, berths } : null;
}

/** Els moviments que faria un jugador simulat. */
function options(level: Level, state: State, focused: boolean) {
  const all = moves(level, state).filter(move => canFinish(level, step(level, state, move)!));
  const started = all.filter(({ to }) => to !== DOCK && state.cargo[shipAt(level, state, to)].length);
  return focused && started.length ? started : all;
}
/** La probabilitat exacta que ho carregui tot. */
function chance(level: Level, focused: boolean) {
  const known = new Map<string, number>();
  function visit(state: State): number {
    if (isDone(level, state)) return 1;
    const key = keyOf(level, state), before = known.get(key);
    if (before !== undefined) return before;
    const all = options(level, state, focused);
    const value = all.length ? all.reduce((sum, move) => sum + visit(step(level, state, move)!), 0) / all.length : 0;
    known.set(key, value);
    return value;
  }
  return visit(begin(level));
}

const levels: string[] = [];
series.forEach(([sizes, moorings, berths, easy, hard], s) => {
  seed = 20261227 + s;
  const report: string[] = [];
  let tried = 0;
  for (let i = 0; i < PER_SERIES; i++) {
    const target = easy + (hard - easy) * i / (PER_SERIES - 1);
    let found = '';
    while (!found) {
      const level = build(sizes, moorings, berths);
      if (!level) continue;
      tried++;
      const { way } = solve(level, begin(level));
      // Gairebé cada moviment ha de ser una tria.
      if (!way || way.filter((_, n) => moves(level, replay(level, way.slice(0, n))).length > 1).length < way.length * .6) continue;
      const rate = Math.max(chance(level, false), chance(level, true));
      const text = encode(level);
      if (Math.abs(rate - target) > Math.max(target * .06, .012) || levels.includes(text)) continue;
      found = text;
      report.push(Math.round(100 * rate) + '%/' + way.length);
    }
    levels.push(found);
  }
  console.log('Sèrie ' + (s + 1), `${sizes.join('')}, ${moorings} vaixells, ${berths} al moll`, tried + ' cues', Math.round(performance.now() / 1000) + ' s ·', report.join(' '));
});

writeFileSync(new URL('../apps/web/src/remimoll/levels.ts', import.meta.url),
  '// Fitxer generat per tools/remimoll-genera.ts. No l’editis a mà.\n' +
  'export default [\n' + levels.map(level => `  '${level}',\n`).join('') + '];\n');
