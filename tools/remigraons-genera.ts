/**
 * Genera els nivells del RemiGraons: `npx tsx tools/remigraons-genera.ts`.
 *
 * Parteix d'un recorregut que passa per tot el tauler, el retorça a l'atzar i el
 * talla en escales iguals. Un tauler només val si, sabent on comencen les
 * escales, hi ha una única manera d'omplir-lo. La dificultat és quants camins
 * cal descartar per trobar-la. Són 140 nivells, de dificultat mitjana a
 * mitjana-difícil.
 */
import { writeFileSync } from 'node:fs';
import type { Level } from '../apps/web/src/remigraons/puzzle';

/** Quants taulers se'n busquen per cada un que es tria. */
const OPTIONS = 4;
// Costat del tauler, arribades a la vista i quants nivells. Com més gran és el
// tauler, més arribades calen perquè només tingui una solució.
const groups = [[5, 0, 30], [6, 1, 60], [7, 2, 50]];

let seed = 20261224;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
}
const below = (n: number) => Math.floor(random() * n);
const around = (x: number, n: number) => [x % n ? x - 1 : -1, x % n < n - 1 ? x + 1 : -1, x - n, x + n].filter(y => y >= 0 && y < n * n);

/** Un recorregut a l'atzar per totes les caselles, tallat en trams de `n`. */
function partition(n: number) {
  let route = Array.from({ length: n * n }, (_, i) => {
    const row = Math.floor(i / n);
    return row * n + (row % 2 ? n - 1 - i % n : i % n);
  });
  // El final s'uneix amb una veïna i es gira el tros que queda solt.
  for (let i = 0; i < 40 * n * n; i++) {
    if (random() < .5) route.reverse();
    const next = around(route[route.length - 1], n);
    const cut = route.indexOf(next[below(next.length)]);
    route = [...route.slice(0, cut + 1), ...route.slice(cut + 1).reverse()];
  }
  return Array.from({ length: n }, (_, i) => {
    const path = route.slice(i * n, (i + 1) * n);
    return random() < .5 ? path : path.reverse();
  });
}

interface Route { color: number; cells: number[] }
/** Totes les maneres d'omplir el tauler, com a màxim dues, i els camins provats. */
function solve({ paths, visible }: Level) {
  const n = paths.length, starts = new Set(paths.map(p => p[0]));
  const ends = new Map(visible.map(color => [paths[color][n - 1], color]));
  const byCell: Route[][] = Array.from({ length: n * n }, () => []);
  paths.forEach(([first], color) => {
    const goal = visible.includes(color) ? paths[color][n - 1] : -1;
    function extend(cells: number[]) {
      const last = cells[cells.length - 1];
      if (cells.length === n) {
        if (goal < 0 || last === goal) cells.forEach(cell => byCell[cell].push({ color, cells }));
        return;
      }
      for (const cell of around(last, n)) {
        if (cells.includes(cell) || starts.has(cell) || (ends.has(cell) && (ends.get(cell) !== color || cells.length < n - 1))) continue;
        extend([...cells, cell]);
      }
    }
    extend([first]);
  });
  const used = Array<boolean>(n * n).fill(false);
  let solutions = 0, tried = 0;
  (function search() {
    let next: Route[] | undefined;
    for (let cell = 0; cell < n * n; cell++) {
      if (used[cell]) continue;
      const options = byCell[cell].filter(route => !route.cells.some(c => used[c]));
      if (!options.length) return;
      if (!next || options.length < next.length) next = options;
    }
    if (!next) { solutions++; return; }
    for (const { cells } of next) {
      if (next.length > 1) tried++;
      cells.forEach(cell => { used[cell] = true; });
      search();
      cells.forEach(cell => { used[cell] = false; });
      if (solutions > 1) return;
    }
  })();
  return { solutions, tried };
}

const seen = new Set<string>();
const levels = groups.flatMap(([n, shown, wanted]) => {
  const options: { level: Level; tried: number }[] = [];
  while (options.length < wanted * OPTIONS) {
    const paths = partition(n);
    const visible = paths.map((_, i) => i).sort(() => random() - .5).slice(0, shown).sort((a, b) => a - b);
    const name = JSON.stringify([...paths].sort((a, b) => a[0] - b[0]));
    if (seen.has(name)) continue;
    // Una escala recta es veu de seguida. Com a molt, una per tauler.
    if (paths.filter(p => p[n - 1] - p[0] === (n - 1) * (p[1] - p[0])).length > 1) continue;
    const { solutions, tried } = solve({ paths, visible });
    if (solutions !== 1 || !tried) continue;
    seen.add(name);
    options.push({ level: { paths, visible }, tried });
  }
  options.sort((a, b) => a.tried - b.tried);
  // Ni els que surten sols ni els més enrevessats.
  const chosen = Array.from({ length: wanted }, (_, i) => options[Math.round((options.length - 1) * (.35 + .5 * i / (wanted - 1)))]);
  console.log(n + '×' + n, 'camins descartats:', chosen.map(c => c.tried).join(' '));
  return chosen.map(c => c.level);
});

writeFileSync(new URL('../apps/web/src/remigraons/levels.ts', import.meta.url),
  '// Fitxer generat per tools/remigraons-genera.ts. No l’editis a mà.\n' +
  'const levels: { paths: number[][]; visible: number[] }[] = [\n' + levels.map(level => '  ' + JSON.stringify(level) + ',\n').join('') + '];\nexport default levels;\n');
