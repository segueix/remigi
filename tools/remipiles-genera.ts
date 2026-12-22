/**
 * Genera els reptes del RemiPiles: `npx tsx tools/remipiles-genera.ts`.
 *
 * Tria grups i escales de quatre fitxes, les barreja i comprova amb el
 * cercador que es poden tornar a endreçar. Es conserven els repartiments amb
 * la solució més llarga dins de cada sèrie, de menys a més moviments. Són 140
 * reptes de dificultat mitjana a mitjana-difícil.
 */
import { writeFileSync } from 'node:fs';
import { apply, decode, encode, HEIGHT, isDone, solve, solved, type Move, type Piles } from '../apps/web/src/remipiles/puzzle';

const PER_SERIES = 10;
// Combinacions del primer i de l'últim repte, llocs buits i número més alt.
const series = [
  [4, 4, 2, 6], [4, 4, 1, 6], [4, 4, 1, 7], [5, 5, 2, 7], [5, 5, 1, 7], [5, 5, 1, 8], [5, 6, 2, 8],
  [6, 6, 2, 8], [6, 6, 1, 8], [6, 6, 1, 9], [6, 7, 2, 9], [7, 7, 2, 9], [7, 7, 1, 9], [7, 7, 1, 9],
];

let seed = 20261224;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
}
const below = (n: number) => Math.floor(random() * n);

function deal(count: number, empty: number, high: number): Piles | null {
  const tiles: number[] = [];
  for (let i = 0; i < count; i++) {
    const number = 1 + below(high), color = below(4), start = 1 + below(high - HEIGHT + 1);
    const group = random() < .5;
    for (let n = 0; n < HEIGHT; n++) tiles.push(group ? n * 10 + number : color * 10 + start + n);
  }
  // Com al Remigi, només hi ha dues fitxes de cada.
  if (tiles.some(tile => tiles.filter(t => t === tile).length > 2)) return null;
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = below(i + 1);
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  const piles = Array.from({ length: count }, (_, i) => tiles.slice(i * HEIGHT, (i + 1) * HEIGHT));
  return piles.some(isDone) ? null : [...piles, ...Array.from({ length: empty }, () => [])];
}

const levels: [string, string][] = [];
series.forEach(([from, to, empty, high], s) => {
  const chosen: { piles: Piles; path: Move[] }[] = [];
  for (const count of new Set([from, to])) {
    const wanted = PER_SERIES / new Set([from, to]).size;
    const options: typeof chosen = [];
    for (let tries = 0; options.length < 2 * wanted && tries < 400; tries++) {
      const piles = deal(count, empty, high);
      const path = piles && solve(piles, 15_000);
      if (path) options.push({ piles, path });
    }
    options.sort((a, b) => a.path.length - b.path.length);
    chosen.push(...Array.from({ length: wanted }, (_, i) => options[Math.round((options.length - 1) * (.2 + .8 * i / (wanted - 1)))]));
  }
  for (const { piles, path } of chosen) {
    if (!solved(path.reduce(apply, decode(encode(piles))))) throw new Error('Solució incorrecta');
    levels.push([encode(piles), path.map(move => move.join('')).join('')]);
  }
  console.log('Sèrie ' + (s + 1), chosen.map(({ path }) => path.length).join(' '));
});
if (new Set(levels.map(([piles]) => piles)).size !== series.length * PER_SERIES) throw new Error('Hi ha reptes repetits');

writeFileSync(new URL('../apps/web/src/remipiles/levels.ts', import.meta.url),
  '// Fitxer generat per tools/remipiles-genera.ts. No l’editis a mà.\n' +
  '// Cada repte porta el repartiment i una solució, amb la pila de sortida i la d’arribada de cada moviment.\n' +
  'export default [\n' + levels.map(([piles, path]) => `  ['${piles}', '${path}'],\n`).join('') + '];\n');
