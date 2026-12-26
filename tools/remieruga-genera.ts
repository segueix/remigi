/**
 * Genera els nivells del RemiEruga: `npx tsx tools/remieruga-genera.ts`.
 *
 * Reparteix grups i escales sencers i uns quants bolets pel tauler, i comprova que l'eruga
 * s'ho pugui menjar tot. Es queda els taulers que tenen la dificultat que toca: la
 * probabilitat que l'acabi un jugador que sempre va cap a una fitxa que lligui amb l'última,
 * si n'hi ha, i que no entra on ja no podria tornar a menjar. Es calcula exacta.
 */
import { writeFileSync } from 'node:fs';
import { neighbours } from '../apps/web/src/remicolles/puzzle';
import { links } from '../apps/web/src/remisalts/puzzle';
import { begin, canBite, canFinish, encode, explore, isDone, MUSHROOM, solve, type Level, type State } from '../apps/web/src/remieruga/puzzle';

const PER_SERIES = 10;
// La pista fa la mateixa cerca al mòbil i no ha de fer esperar.
const LIMIT = 20_000;
// Columnes, files, conjunts, bolets i probabilitat del primer i de l'últim nivell.
const series: [number, number, number, number, number, number][] = [
  [4, 5, 3, 2, .5, .44], [5, 5, 3, 4, .48, .42],
  [4, 5, 3, 2, .44, .38], [5, 5, 4, 3, .42, .36],
  [4, 6, 4, 3, .38, .32], [5, 5, 4, 3, .36, .3],
  [5, 6, 4, 5, .33, .27], [4, 5, 4, 2, .3, .25],
  [5, 6, 4, 5, .28, .23], [5, 5, 4, 3, .25, .2],
  [4, 6, 5, 3, .23, .19], [5, 5, 5, 2, .2, .16],
  [5, 6, 5, 6, .17, .13], [5, 6, 5, 4, .14, .1],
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

/** Un grup o una escala de tres. */
function anySet() {
  if (random() < .5) {
    const number = 1 + below(9);
    return shuffle([0, 1, 2, 3]).slice(0, 3).map(color => color * 10 + number);
  }
  const first = 10 * below(4) + 1 + below(7);
  return [first, first + 1, first + 2];
}
function build(cols: number, rows: number, sets: number, mushrooms: number): Level {
  const tiles: number[] = [];
  while (tiles.length < 3 * sets) {
    const set = anySet();
    if (!set.some(tile => tiles.includes(tile))) tiles.push(...set);
  }
  const cells = shuffle([...tiles, ...Array(mushrooms).fill(MUSHROOM), ...Array(cols * rows - tiles.length - mushrooms).fill(0)]);
  const empty = cells.flatMap((tile, cell) => tile ? [] : [cell]);
  return { cols, cells, start: empty[below(empty.length)] };
}
/** Cap casella no ha de quedar tancada entre bolets. */
function connected({ cols, cells, start }: Level) {
  const seen = [start];
  for (const cell of seen) seen.push(...neighbours({ cols, tiles: [...cells] }, cell).filter(to => cells[to] !== MUSHROOM && !seen.includes(to)));
  return seen.length === cells.filter(tile => tile !== MUSHROOM).length;
}

/** Els mossos que faria el jugador simulat. A cada fitxa hi va pel camí més curt. */
function options(level: Level, state: State) {
  const tiles = new Set<number>();
  let bites = explore(level, state).bites.filter(({ tile }) => !tiles.has(tile) && tiles.add(tile))
    .filter(({ state: next }) => canFinish(next.body, next.left) && (isDone(next) || canBite(level, next)));
  const linked = bites.filter(({ tile }) => state.body.length && links(state.body[0], tile));
  if (linked.length) bites = linked;
  return bites.map(({ state: next }) => next);
}
/** Quantes de `games` partides acaba el jugador simulat. Serveix per descartar de pressa. */
function wins(level: Level, games: number) {
  let won = 0;
  for (let game = 0; game < games; game++) {
    let state = begin(level);
    while (!isDone(state)) {
      const list = options(level, state);
      if (!list.length) break;
      state = list[below(list.length)];
    }
    if (isDone(state)) won++;
  }
  return won;
}
/** La probabilitat exacta que s'ho mengi tot. */
function chance(level: Level) {
  const known = new Map<string, number>();
  function visit(state: State): number {
    if (isDone(state)) return 1;
    // Amb les mateixes caselles, l'eruga pot portar les fitxes en un altre ordre.
    const key = state.path.join() + '|' + state.body.join() + '|' + state.left.join();
    const before = known.get(key);
    if (before !== undefined) return before;
    const all = options(level, state);
    const value = all.length ? all.reduce((sum, next) => sum + visit(next), 0) / all.length : 0;
    known.set(key, value);
    return value;
  }
  return visit(begin(level));
}

/** El més que ha de mirar la pista en trenta partides fetes mig a l'atzar. */
function hintCost(level: Level) {
  let most = 0;
  for (let game = 0; game < 30; game++) {
    let state = begin(level);
    while (most <= LIMIT) {
      most = Math.max(most, solve(level, state, LIMIT).states);
      const { walks, bites } = explore(level, state);
      // De tant en tant, l'eruga es passeja abans de menjar.
      if (game % 3 === 0) most = Math.max(most, solve(level, { ...state, path: walks[below(walks.length)].path }, LIMIT).states);
      const list = game % 2 ? options(level, state) : bites.map(bite => bite.state);
      if (!list.length) break;
      state = list[below(list.length)];
    }
  }
  return most;
}

const levels: string[] = [];
series.forEach(([cols, rows, sets, mushrooms, easy, hard], s) => {
  seed = 20261226 + s;
  const report: string[] = [];
  let tried = 0;
  for (let i = 0; i < PER_SERIES; i++) {
    const target = easy + (hard - easy) * i / (PER_SERIES - 1);
    let found = '';
    while (!found) {
      const level = build(cols, rows, sets, mushrooms), start = begin(level);
      tried++;
      // Al començament hi ha d'haver on triar.
      if (!connected(level) || options(level, start).length < 3) continue;
      if (Math.abs(wins(level, 5) / 5 - target) > .35 || Math.abs(wins(level, 25) / 25 - target) > .2) continue;
      const rate = chance(level);
      if (Math.abs(rate - target) > Math.max(target * .1, .02) || hintCost(level) > LIMIT) continue;
      const text = encode(level);
      if (!levels.includes(text)) {
        found = text;
        report.push(Math.round(100 * rate) + '%/' + solve(level, start).way!.length);
      }
    }
    levels.push(found);
  }
  console.log('Sèrie ' + (s + 1), `${cols}×${rows}, ${3 * sets} fitxes`, tried + ' taulers', Math.round(performance.now() / 1000) + ' s ·', report.join(' '));
});

writeFileSync(new URL('../apps/web/src/remieruga/levels.ts', import.meta.url),
  '// Fitxer generat per tools/remieruga-genera.ts. No l’editis a mà.\n' +
  'export default [\n' + levels.map(level => `  '${level}',\n`).join('') + '];\n');
