/**
 * Genera els reptes del RemiColles: `npx tsx tools/remicolles-genera.ts`.
 *
 * Parteix d'un tauler ja repartit en recorreguts i hi posa grups i escales.
 * Després canvia una colla cada vegada per afegir-hi colles falses, sempre que
 * la solució continuï sent única i es pugui trobar sense encadenar hipòtesis.
 *
 * Al final fa el banc del repte del dia, a part: 52 setmanes de dilluns a
 * diumenge, cada dia una mica més gran. No comparteix cap tauler amb els 120.
 */
import { writeFileSync } from 'node:fs';
import { candidates, countSolutions, deductions, encode, neighbours, type Level } from '../apps/web/src/remicolles/puzzle';

const PER_SERIES = 10;
// Columnes, files, número més alt i canvis que es proven per fer cada tauler més enganyós.
const series = [
  [3, 3, 5, 6], [3, 4, 5, 15], [4, 4, 6, 15], [4, 4, 5, 40], [4, 5, 6, 60], [4, 5, 5, 100],
  [5, 5, 6, 110], [5, 5, 6, 180], [5, 6, 6, 200], [5, 6, 6, 280], [6, 6, 7, 300], [6, 6, 6, 400],
];

let seed = 20261222;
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

const levels: string[] = [];
series.forEach(([cols, rows, high, changes], s) => {
  const options = new Map<string, { level: Level; score: number }>();
  for (let tries = 0; options.size < 26 && tries < 5000; tries++) {
    const made = build(cols, rows, high, changes);
    if (made && (s === 0 || made.score > 0)) options.set(encode(made.level), made);
  }
  const sorted = [...options.values()].sort((a, b) => a.score - b.score);
  // De cada sèrie se'n treuen els més fluixos i s'acaba amb el més enganyós.
  const chosen = Array.from({ length: PER_SERIES }, (_, i) =>
    sorted[Math.round((sorted.length - 1) * (s ? .15 + .85 * i / (PER_SERIES - 1) : i / (PER_SERIES - 1)))]);
  levels.push(...chosen.map(({ level }) => encode(level)));
  console.log('Sèrie ' + (s + 1), chosen.map(({ level, score }) => score + '/' + deductions(level)).join(' '));
});
if (new Set(levels).size !== series.length * PER_SERIES) throw new Error('Hi ha reptes repetits');

writeFileSync(new URL('../apps/web/src/remicolles/levels.ts', import.meta.url),
  '// Fitxer generat per tools/remicolles-genera.ts. No l’editis a mà.\n' +
  'export default [\n' + levels.map(level => `  '${level}',\n`).join('') + '];\n');

// El repte del dia. Les mides segueixen `week`.
const WEEKS = 52;
const week = [
  [4, 4, 6, 15], [4, 4, 5, 40], [4, 5, 6, 60], [4, 5, 5, 100], [5, 5, 6, 110], [5, 6, 6, 200], [6, 6, 7, 300],
];
const taken = new Set(levels.map(boardOf));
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
  return chosen.map(({ level }) => encode(level));
});
writeFileSync(new URL('../apps/web/src/remicolles/daily.ts', import.meta.url),
  '// Fitxer generat per tools/remicolles-genera.ts. No l’editis a mà.\n' +
  '// 52 setmanes seguides, de dilluns a diumenge.\n' +
  'export default [\n' + Array.from({ length: WEEKS }, (_, w) => days.map(day => `  '${day[w]}',\n`).join('')).join('') + '];\n');
