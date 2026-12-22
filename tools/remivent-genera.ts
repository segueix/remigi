/**
 * Genera els nivells del RemiVent: `npx tsx tools/remivent-genera.ts`.
 *
 * Reparteix grups, escales i pedres a l'atzar i busca la solució més curta
 * explorant totes les posicions. Cada nivell demana un nombre concret de vents.
 * Són 140 nivells de dificultat mitjana, que al final arriben a mitjana-difícil.
 */
import { writeFileSync } from 'node:fs';
import { blow, encode, EMPTY, ROCK, search, sets, tilesLeft, type Board, type Wind } from '../apps/web/src/remivent/puzzle';

const PER_SERIES = 10;
// La pista fa la mateixa cerca al mòbil i no ha de fer esperar.
const LIMIT = 15_000;
// Mida, fitxes de cada combinació, pedres, número més alt i vents del primer i de l'últim nivell.
const series: [number, number[], number, number, number, number][] = [
  [5, [3, 3], 2, 6, 5, 6], [5, [4, 3], 2, 6, 5, 7], [5, [3, 3], 4, 7, 6, 7], [5, [4, 3], 3, 7, 6, 8],
  [5, [3, 3, 3], 2, 7, 7, 8], [5, [3, 3, 3], 3, 7, 7, 9], [6, [4, 3], 5, 7, 8, 9], [6, [3, 3, 3], 4, 7, 8, 10],
  [6, [3, 3, 3], 5, 8, 9, 10], [6, [4, 3, 3], 4, 8, 9, 11], [6, [4, 3, 3], 5, 8, 10, 11], [6, [3, 3, 3], 6, 8, 10, 12],
  [6, [3, 3, 3, 3], 3, 8, 11, 12], [6, [3, 3, 3, 3], 4, 8, 11, 13],
];

let seed = 20261224;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
}
const below = (n: number) => Math.floor(random() * n);

function deal(size: number, lengths: number[], rocks: number, high: number): Board | null {
  const tiles: number[] = [];
  // Amb dues combinacions o més, n'hi ha de les dues menes.
  const first = below(2);
  lengths.forEach((length, i) => {
    const color = below(4), start = 1 + below(high - length + 1), number = 1 + below(high);
    const group = i < 2 ? i === first : below(2) === 0;
    for (let n = 0; n < length; n++) tiles.push(group ? (color + n) % 4 * 10 + number : color * 10 + start + n);
  });
  if (new Set(tiles).size < tiles.length) return null;
  const cells = Array.from({ length: size * size }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = below(i + 1);
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  const board: number[] = cells.map(() => EMPTY);
  tiles.forEach((tile, i) => { board[cells[i]] = tile; });
  for (let i = 0; i < rocks; i++) board[cells[tiles.length + i]] = ROCK;
  return sets(board).size ? null : board;
}

/** El tram més llarg de la solució sense que marxi cap fitxa. És el que costa de veure. */
function longestWait(board: Board, path: Wind[]) {
  let wait = 0, longest = 0;
  for (const wind of path) {
    const next = blow(board, wind);
    board = next.board;
    wait++;
    longest = Math.max(longest, wait);
    if (next.gone.size) wait = 0;
  }
  if (tilesLeft(board)) throw new Error('Solució incorrecta');
  return longest;
}

const levels: string[] = [];
series.forEach(([size, lengths, rocks, high, from, to], s) => {
  const OPTIONS = 6;
  const targets = Array.from({ length: PER_SERIES }, (_, i) => Math.round(from + (to - from) * i / (PER_SERIES - 1)));
  const found = new Map<number, { text: string; wait: number }[]>(targets.map(t => [t, []]));
  const needed = (t: number) => targets.filter(x => x === t).length + OPTIONS;
  let deals = 0;
  while (targets.some(t => found.get(t)!.length < needed(t))) {
    if (++deals > 200_000) throw new Error('No surten prou taulers a la sèrie ' + (s + 1));
    const board = deal(size, lengths, rocks, high);
    const path = board && search(board, LIMIT).path;
    const options = path && found.get(path.length);
    if (!options || options.length >= needed(path.length)) continue;
    const text = encode({ board, shortest: path.length });
    if (!options.some(o => o.text === text)) options.push({ text, wait: longestWait(board, path) });
  }
  // Primer els de menys vents. A igualtat, primer els que donen fruit més aviat.
  const chosen: string[] = [];
  for (const target of new Set(targets)) {
    const options = found.get(target)!.sort((a, b) => a.wait - b.wait);
    const count = targets.filter(t => t === target).length;
    for (let i = 0; i < count; i++) chosen.push(options[Math.round((options.length - 1) * (i + 1) / (count + 1))].text);
  }
  levels.push(...chosen);
  console.log('Sèrie ' + (s + 1), deals + ' repartiments', targets.join(' '));
});
if (new Set(levels).size !== series.length * PER_SERIES) throw new Error('Hi ha nivells repetits');

writeFileSync(new URL('../apps/web/src/remivent/levels.ts', import.meta.url),
  '// Fitxer generat per tools/remivent-genera.ts. No l’editis a mà.\n' +
  'export default [\n' + levels.map(level => `  '${level}',\n`).join('') + '];\n');
