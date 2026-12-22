/**
 * Genera els reptes del RemiSalts: `npx tsx tools/remisalts-genera.ts`.
 *
 * Cada recorregut es construeix des del final. Afegir una fitxa al davant no
 * altera cap salt posterior, perquè quan es fan ja ha desaparegut. Després de
 * cada pas es comprova que la solució continuï sent única. Són 140 reptes, de
 * dificultat mitjana a mitjana-difícil.
 */
import { writeFileSync } from 'node:fs';
import { encode, jumps, links, search, type Level } from '../apps/web/src/remisalts/puzzle';

const PER_SERIES = 10;
// Mida del tauler, fitxes del primer i de l'últim repte, número més alt i mínim
// de cruïlles amb algun camí fals. Jugant a l'atzar, cada cruïlla parteix les
// opcions de resoldre'l almenys per la meitat.
const series = [
  [5, 10, 11, 5, 2], [5, 11, 12, 5, 2], [5, 12, 12, 6, 3], [5, 12, 13, 6, 3], [5, 13, 13, 6, 3], [5, 13, 14, 6, 3], [5, 14, 15, 6, 4],
  [5, 15, 15, 6, 4], [5, 15, 16, 6, 4], [6, 16, 16, 7, 4], [6, 16, 17, 7, 4], [6, 17, 17, 7, 5], [6, 17, 18, 7, 5], [6, 18, 19, 7, 5],
];

let seed = 20261224;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
}
const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];

/** Les caselles des d'on es pot saltar a la primera fitxa sense passar per sobre de cap altra. */
function origins({ size, tiles }: Level, first: number) {
  const found: number[] = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    let x = first % size + dx, y = Math.floor(first / size) + dy;
    while (x >= 0 && y >= 0 && x < size && y < size && !tiles[y * size + x]) {
      found.push(y * size + x);
      x += dx; y += dy;
    }
  }
  return found;
}

const forks = (level: Level) =>
  level.path.filter((_, i) => i > 0 && jumps(level, level.path.slice(0, i)).length > 1).length;

/** Els camins falsos pesen més com més lluny arriben abans d'encallar-se. */
function difficulty(level: Level) {
  let score = 0;
  for (let i = 1; i < level.path.length; i++) {
    const route = level.path.slice(0, i);
    for (const cell of jumps(level, route)) {
      if (cell !== level.path[i]) score += Math.log2(1 + search(level, [...route, cell], 10_000).nodes);
    }
  }
  return score;
}

function build(size: number, count: number, high: number): Level | null {
  const deck = Array.from({ length: 4 * high }, (_, i) => Math.floor(i / high) * 10 + i % high + 1);
  let level: Level = { size, path: [Math.floor(random() * size * size)], tiles: Array(size * size).fill(0) };
  level.tiles[level.path[0]] = pick(deck);
  while (level.path.length < count) {
    const [first] = level.path;
    const cells = origins(level, first);
    const free = deck.filter(tile => !level.tiles.includes(tile) && links(tile, level.tiles[first]));
    if (!cells.length || !free.length) return null;
    let best: Level | null = null, bestScore = -1;
    for (let i = 0; i < 9; i++) {
      const cell = pick(cells);
      const tiles = level.tiles.slice();
      tiles[cell] = pick(free);
      const next = { size, path: [cell, ...level.path], tiles };
      const { solutions, nodes, complete } = search(next, [cell], 4_000);
      if (!complete || solutions !== 1) continue;
      // Una cruïlla nova pesa més que allargar els camins falsos que ja hi ha.
      const score = Math.log2(nodes) + random() * 3 + (jumps(next, [cell]).length > 1 ? 2.5 : 0);
      if (score > bestScore) { best = next; bestScore = score; }
    }
    if (!best) return null;
    level = best;
  }
  return level;
}

const levels: string[] = [];
series.forEach(([size, from, to, high, minimum], s) => {
  const chosen: { level: Level; score: number }[] = [];
  for (let i = 0; i < PER_SERIES; i++) {
    const count = Math.round(from + (to - from) * i / (PER_SERIES - 1));
    const options: { level: Level; score: number }[] = [];
    for (let tries = 0; options.length < 14 && tries < 6000; tries++) {
      const level = build(size, count, high);
      if (level && forks(level) >= minimum) options.push({ level, score: difficulty(level) });
    }
    options.sort((a, b) => a.score - b.score);
    // El primer repte de la sèrie és dels suaus i l'últim és el més enganyós.
    chosen.push(options[Math.round((options.length - 1) * (.25 + .75 * i / (PER_SERIES - 1)))]);
  }
  chosen.sort((a, b) => a.score - b.score);
  levels.push(...chosen.map(({ level }) => encode(level)));
  console.log('Sèrie ' + (s + 1), chosen.map(({ level, score }) => level.path.length + '/' + score.toFixed(0)).join(' '));
});
if (new Set(levels).size !== series.length * PER_SERIES) throw new Error('Hi ha reptes repetits');

writeFileSync(new URL('../apps/web/src/remisalts/levels.ts', import.meta.url),
  '// Fitxer generat per tools/remisalts-genera.ts. No l’editis a mà.\n' +
  'export default [\n' + levels.map(level => `  '${level}',\n`).join('') + '];\n');
