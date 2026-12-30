/**
 * Genera els nivells del RemiPlec: `npx tsx tools/remiplec-genera.ts`.
 *
 * Tria uns plecs i posa cada grup i cada escala a les caselles que hi coincideixen, de manera
 * que cada full té solució. La dificultat és la probabilitat d'acabar de dos jugadors que mai no
 * fan un plec que trenqui el repartiment: l'un tria a l'atzar i l'altre fa marxar tantes fitxes
 * com pot. Compta el que ho fa millor. Es calcula exacta. Els nivells que es resolen amb una
 * regla fixa es descarten.
 */
import { writeFileSync } from 'node:fs';
import { canFinish, creases, encode, fold, isDone, keyOf, landing, moves, replay, solve, type Sheet } from '../apps/web/src/remiplec/puzzle';

const PER_SERIES = 10;
// Columnes, files, plecs, fitxes, part de caselles amb fitxa i probabilitat del primer i de l'últim nivell.
const series: [number, number, number, number, number, number, number][] = [
  [5, 5, 5, 12, .5, .5, .45], [5, 5, 6, 12, .5, .47, .42], [5, 5, 6, 13, .55, .44, .39],
  [5, 6, 6, 12, .45, .41, .36], [5, 6, 6, 13, .5, .38, .33], [5, 6, 6, 15, .5, .35, .3],
  [6, 6, 6, 13, .45, .32, .28], [5, 6, 7, 15, .5, .3, .26], [6, 6, 7, 15, .45, .27, .23],
  [6, 6, 7, 15, .5, .25, .2], [6, 6, 7, 16, .5, .22, .18], [6, 6, 7, 18, .5, .2, .16],
  [6, 6, 8, 18, .55, .17, .14], [6, 6, 8, 18, .55, .15, .12],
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

/** Quines caselles s'han anat ajuntant, i en quin ordre. */
type Merge = number | [Merge, Merge];
/** Un full amb solució, o null si no ha sortit bé. */
function build(cols: number, rows: number, folds: number, tiles: number, density: number): Sheet | null {
  let size = { cols, rows }, merges: Merge[] = Array.from({ length: cols * rows }, (_, cell) => cell);
  for (let i = 0; i < folds; i++) {
    const all = creases(size);
    if (!all.length) return null;
    let crease = all[below(all.length)];
    // Sovint, un plec a tocar de la vora: el full dura més.
    if (random() < .7) {
      const length = crease > 0 ? size.cols : size.rows, near = Math.min(Math.abs(crease), length - Math.abs(crease), 2);
      crease = Math.sign(crease) * (random() < .5 ? near : length - near);
    }
    const { cells, ...next } = landing(size, crease), joined: Merge[] = [];
    merges.forEach((merge, cell) => { joined[cells[cell]] = joined[cells[cell]] === undefined ? merge : [joined[cells[cell]], merge]; });
    merges = joined;
    size = next;
  }
  const places: number[][] = [];
  /** Les caselles que queden sense conjunt després d'ajuntar-les. */
  function gather(merge: Merge): number[] | null {
    if (typeof merge === 'number') return random() < density ? [merge] : [];
    const a = gather(merge[0]), b = a && gather(merge[1]);
    if (!a || !b || a.length + b.length > 4) return null;
    if (a.length + b.length < 3) return [...a, ...b];
    places.push([...a, ...b]);
    return [];
  }
  for (const merge of merges) {
    const before = places.length;
    let tries = 0, left: number[] | null = null;
    while (!left || left.length) {
      if (tries++ > 40) return null;
      places.length = before;
      left = gather(merge);
    }
  }
  if (places.flat().length !== tiles) return null;

  const piles: number[][] = Array.from({ length: cols * rows }, () => []), used = new Set<number>();
  let groups = 0;
  for (const cells of places) {
    let set: number[], tries = 0;
    do {
      if (tries++ > 40) return null;
      const number = 1 + below(9), first = 10 * below(4) + 1 + below(10 - cells.length);
      set = shuffle(random() < .5 ? shuffle([0, 1, 2, 3]).slice(0, cells.length).map(color => color * 10 + number) : cells.map((_, i) => first + i));
    } while (set.some(tile => used.has(tile)));
    groups += Number(set.every(tile => tile % 10 === set[0] % 10));
    set.forEach((tile, i) => { used.add(tile); piles[cells[i]] = [tile]; });
  }
  // Ni tot grups ni tot escales, i cap vora en blanc.
  const blank = (cell: (i: number) => number, length: number) => Array.from({ length }, (_, i) => piles[cell(i)]).every(pile => !pile.length);
  if (!groups || groups === places.length || blank(i => i, cols) || blank(i => (rows - 1) * cols + i, cols) || blank(i => i * cols, rows) || blank(i => i * cols + cols - 1, rows)) return null;
  return { cols, rows, piles };
}

type Player = (after: Sheet[]) => Sheet[];
const count = (sheet: Sheet) => sheet.piles.flat().length;
const size = ({ cols, rows }: Sheet) => cols * rows;
const best = (after: Sheet[], value: (sheet: Sheet) => number) => after.filter(next => value(next) === Math.min(...after.map(value)));
const calm: Player = after => after, greedy: Player = after => best(after, count);
/** Regles que es poden seguir sense pensar: el plec més gros o el més petit, i fent marxar fitxes o no. */
const fixed: Player[] = [calm, greedy].flatMap(first => [1, -1].map((way): Player => after => best(first(after), next => way * size(next)).slice(0, 1)));
/** La probabilitat exacta que un jugador faci marxar totes les fitxes. */
function chance(from: Sheet, player: Player) {
  const known = new Map<string, number>();
  function visit(sheet: Sheet): number {
    if (isDone(sheet)) return 1;
    const key = keyOf(sheet), before = known.get(key);
    if (before !== undefined) return before;
    const after = player(moves(sheet).map(crease => fold(sheet, crease)!).filter(canFinish));
    const value = after.length ? after.reduce((sum, next) => sum + visit(next), 0) / after.length : 0;
    known.set(key, value);
    return value;
  }
  return visit(from);
}

const levels: string[] = [];
series.forEach(([cols, rows, folds, tiles, density, easy, hard], s) => {
  seed = 20261230 + s;
  const report: string[] = [];
  let tried = 0;
  for (let i = 0; i < PER_SERIES; i++) {
    const target = easy + (hard - easy) * i / (PER_SERIES - 1), near = Math.max(target * .06, .012);
    let found = '';
    while (!found) {
      const sheet = build(cols, rows, folds, tiles, density);
      if (!sheet) continue;
      tried++;
      const free = chance(sheet, calm);
      if (free > target + near) continue;
      const rate = Math.max(free, chance(sheet, greedy)), way = solve(sheet).way!, text = encode(sheet);
      // Gairebé cada plec ha de ser una tria.
      if (Math.abs(rate - target) > near || levels.includes(text) || way.length < 4 || way.filter((_, n) => moves(replay(sheet, way.slice(0, n))).length > 1).length < way.length * .6) continue;
      if (fixed.some(player => chance(sheet, player))) continue;
      found = text;
      report.push(Math.round(100 * rate) + '%/' + way.length);
    }
    levels.push(found);
  }
  console.log('Sèrie ' + (s + 1), `${cols}×${rows}, ${tiles} fitxes`, tried + ' fulls', Math.round(performance.now() / 1000) + ' s ·', report.join(' '));
});

writeFileSync(new URL('../apps/web/src/remiplec/levels.ts', import.meta.url),
  '// Fitxer generat per tools/remiplec-genera.ts. No l’editis a mà.\n' +
  'export default [\n' + levels.map(level => `  '${level}',\n`).join('') + '];\n');
