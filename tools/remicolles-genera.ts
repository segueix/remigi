/**
 * Genera els reptes del RemiColles: `npx tsx tools/remicolles-genera.ts`.
 *
 * Parteix d'un tauler ja repartit en recorreguts i hi posa grups i escales.
 * Després canvia una colla cada vegada per afegir-hi colles falses, sempre que
 * la solució continuï sent única i es pugui trobar sense encadenar hipòtesis.
 *
 * Fa dos bancs que no comparteixen cap tauler: el del repte del dia, amb 52
 * setmanes de dilluns a diumenge, cada dia una mica més gran, i el dels daus,
 * amb 140 taulers de dificultat mitjana-difícil.
 */
import { writeFileSync } from 'node:fs';
import { candidates, countSolutions, deductions, encode, neighbours, type Level } from '../apps/web/src/remicolles/puzzle';

// Amb una altra llavor canviarien els reptes de dies que ja s'han jugat.
let seed = 284366232;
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

/** Reparteix les caselles en recorreguts de tres a cinc. */
function partition(cols: number, count: number): number[][] | null {
  const board = { cols, tiles: Array<number>(count).fill(0) };
  const free = new Set(board.tiles.keys());
  const paths: number[][] = [];
  while (free.size) {
    const open = (c: number) => neighbours(board, c).filter(n => free.has(n));
    // Es comença per la casella amb menys sortides, que és la que costa més de cobrir.
    const start = shuffle([...free]).sort((a, b) => open(a).length - open(b).length)[0];
    const path = [start];
    free.delete(start);
    const length = [3, 3, 3, 4, 4, 5][below(6)];
    while (path.length < length) {
      const next = shuffle(open(path[path.length - 1]))[0];
      if (next === undefined) break;
      path.push(next);
      free.delete(next);
    }
    if (path.length < 3) return null;
    paths.push(path);
  }
  return paths;
}

function label(length: number, high: number) {
  if (length < 5 && random() < .5) {
    const number = 1 + below(high);
    return shuffle([0, 1, 2, 3]).slice(0, length).map(color => color * 10 + number);
  }
  const color = below(4), start = 1 + below(high - length + 1);
  const run = Array.from({ length }, (_, i) => color * 10 + start + i);
  return random() < .5 ? run : run.reverse();
}

/** Com al Remigi, només hi ha dues fitxes de cada. */
const legal = (tiles: number[]) => tiles.every(tile => tiles.filter(t => t === tile).length <= 2);

/** Compta les colles falses i, amb més pes, les que cal descartar per avançar. */
function measure(level: Level) {
  if (countSolutions(level) !== 1) return -1;
  const steps = deductions(level);
  return steps === null ? -1 : candidates(level).length - level.solution.length + 3 * steps;
}

function build(cols: number, rows: number, high: number, changes: number) {
  const solution = partition(cols, cols * rows);
  if (!solution) return null;
  const tiles: number[] = Array(cols * rows).fill(0);
  const put = (target: number[], path: number[]) => label(path.length, high).forEach((tile, i) => { target[path[i]] = tile; });
  solution.forEach(path => put(tiles, path));
  let level: Level = { cols, tiles, solution };
  let score = legal(tiles) ? measure(level) : -1;
  for (let i = 0; i < changes; i++) {
    const next = { ...level, tiles: level.tiles.slice() };
    put(next.tiles, solution[below(solution.length)]);
    const s = legal(next.tiles) ? measure(next) : -1;
    if (s >= score) { level = next; score = s; }
  }
  return score < 0 ? null : { level, score };
}

/** El tauler sense la solució, per no repetir-ne cap. */
const boardOf = (text: string) => text.slice(0, text.lastIndexOf(':'));

// El repte del dia. Les mides segueixen `week`.
const WEEKS = 52;
const week = [
  [4, 4, 6, 15], [4, 4, 5, 40], [4, 5, 6, 60], [4, 5, 5, 100], [5, 5, 6, 110], [5, 6, 6, 200], [6, 6, 7, 300],
];
const taken = new Set<string>();
const days = week.map(([cols, rows, high, changes], d) => {
  const options = new Map<string, { level: Level; score: number }>();
  while (options.size < WEEKS * 1.25) {
    const made = build(cols, rows, high, changes);
    const board = made && boardOf(encode(made.level));
    if (made && board && made.score > 0 && !taken.has(board)) options.set(board, made);
  }
  // Fora els més fluixos. La resta es barreja: la dificultat la marca el dia de la setmana.
  const chosen = shuffle([...options.values()].sort((a, b) => b.score - a.score).slice(0, WEEKS));
  const scores = chosen.map(({ score }) => score).sort((a, b) => a - b);
  console.log('Dia ' + (d + 1), cols + '×' + rows, 'dificultat', scores[0], scores[WEEKS / 2], scores[WEEKS - 1]);
  chosen.forEach(({ level }) => taken.add(boardOf(encode(level))));
  return chosen.map(({ level }) => encode(level));
});
writeFileSync(new URL('../apps/web/src/remicolles/daily.ts', import.meta.url),
  '// Fitxer generat per tools/remicolles-genera.ts. No l’editis a mà.\n' +
  '// 52 setmanes seguides, de dilluns a diumenge.\n' +
  'export default [\n' + Array.from({ length: WEEKS }, (_, w) => days.map(day => `  '${day[w]}',\n`).join('')).join('') + '];\n');

// Els daus. Columnes, files, número més alt, canvis que es proven i taulers.
seed = 20261224;
const sizes = [[4, 5, 6, 60, 20], [4, 5, 5, 100, 20], [5, 5, 6, 110, 40], [5, 5, 6, 180, 30], [5, 6, 6, 200, 30]];
const dice = sizes.flatMap(([cols, rows, high, changes, wanted]) => {
  const options = new Map<string, { level: Level; score: number }>();
  while (options.size < wanted * 1.5) {
    const made = build(cols, rows, high, changes);
    const board = made && boardOf(encode(made.level));
    if (made && board && made.score > 0 && !taken.has(board)) options.set(board, made);
  }
  // Fora els més fluixos.
  const chosen = [...options.values()].sort((a, b) => b.score - a.score).slice(0, wanted);
  chosen.forEach(({ level }) => taken.add(boardOf(encode(level))));
  console.log('Daus', cols + '×' + rows, 'dificultat', chosen[wanted - 1].score, chosen[wanted / 2].score, chosen[0].score);
  return chosen.map(({ level }) => encode(level));
});
writeFileSync(new URL('../apps/web/src/remicolles/levels.ts', import.meta.url),
  '// Fitxer generat per tools/remicolles-genera.ts. No l’editis a mà.\n// Els taulers dels daus.\n' +
  'export default [\n' + dice.map(level => `  '${level}',\n`).join('') + '];\n');
