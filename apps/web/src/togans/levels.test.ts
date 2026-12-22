import { expect, it } from 'vitest';
import { FEATURED, FIRST, LEVELS } from './catalog';
import circuit from './circuit';
import levels from './levels';

const dist = (a: number, b: number) =>
  Math.abs(a % 6 - b % 6) + Math.abs(Math.floor(a / 6) - Math.floor(b / 6));
const cells = Array.from({ length: 36 }, (_, i) => i);
const near = cells.map(x => cells.filter(y => dist(x, y) === 1));
const originalCount = 20;
const addedCount = 156;
const bits = cells.map(x => 1n << BigInt(x));
type Route = { color: number; path: number[]; mask: bigint };

// Genera els camins des dels sisos, sense consultar cap casella de la solució.
function routes(starts: number[]) {
  return starts.map((start, color) => {
    const paths: Route[] = [];
    function extend(path: number[]) {
      if (path.length === 6) {
        paths.push({ color, path, mask: path.reduce((mask, x) => mask | bits[x], 0n) });
        return;
      }
      for (const x of near[path[path.length - 1]]) {
        if (!starts.includes(x) && !path.includes(x)) extend([...path, x]);
      }
    }
    extend([start]);
    return paths;
  });
}

function solutions(starts: number[]) {
  const byCell: Route[][] = cells.map(() => []);
  for (const route of routes(starts).flat()) {
    for (const x of route.path) byCell[x].push(route);
  }
  const result: number[][][] = [];
  const chosen: number[][] = [];
  function search(used: bigint) {
    // Triem la casella lliure amb menys camins compatibles. També pot ser
    // una casella buida lluny de les sis sortides.
    let next: Route[] | undefined;
    for (const x of cells) {
      if (used & bits[x]) continue;
      const options = byCell[x].filter(route => !(route.mask & used));
      if (!options.length) return;
      if (!next || options.length < next.length) next = options;
    }
    if (!next) { result.push(chosen.slice()); return; }
    for (const { path, color, mask } of next) {
      chosen[color] = path;
      search(used | mask);
      if (result.length > 1) return;
    }
  }
  search(0n);
  return result;
}

it('els 176 reptes es resolen d’una sola manera amb els sis sisos i cap arribada', () => {
  expect(FIRST).toBe(41);
  expect(LEVELS).toBe(originalCount + addedCount);
  expect(levels).toHaveLength(LEVELS);
  for (const [i, { paths, visible }] of levels.entries()) {
    expect(visible).toEqual([]);
    expect(paths).toHaveLength(6);
    const turns = paths.map(p => p.slice(2).filter((x, i) => x + p[i] !== 2 * p[i + 1]).length);
    expect(turns.filter(n => n === 0).length).toBeLessThanOrEqual(1);
    expect(turns.reduce((sum, n) => sum + n, 0)).toBeGreaterThanOrEqual(6);
    expect(paths.flat().sort((a, b) => a - b)).toEqual(cells);
    expect(solutions(paths.map(p => p[0])), 'Repte ' + (i + FIRST)).toEqual([paths]);
  }
});

function groupsWithin(starts: number[], distance: number) {
  const remaining = new Set(starts);
  const groups: number[][] = [];
  while (remaining.size) {
    const group = [remaining.values().next().value!];
    remaining.delete(group[0]);
    for (const x of group) {
      for (const y of remaining) {
        if (dist(x, y) > distance) continue;
        remaining.delete(y);
        group.push(y);
      }
    }
    groups.push(group);
  }
  return groups;
}

it('els 20 originals conserven els sisos junts i als 156 nous s’enllacen a tres passos com a màxim', () => {
  let singleGroup = 0, noForcedStart = 0;
  for (const [i, { paths }] of levels.entries()) {
    const starts = paths.map(p => p[0]);
    if (i >= originalCount) {
      expect(groupsWithin(starts, 3), 'Repte ' + (FIRST + i)).toHaveLength(1);
      continue;
    }
    expect(starts.every(x => near[x].some(y => starts.includes(y)))).toBe(true);
    if (starts.every(x => near[x].filter(y => !starts.includes(y)).length > 1)) noForcedStart++;
    const groups = groupsWithin(starts, 1);
    if (groups.length === 1) singleGroup++;
    else {
      expect(groups.length).toBe(2);
      expect(groups[0].some(x => groups[1].some(y => dist(x, y) === 2))).toBe(true);
    }
  }
  expect(singleGroup).toBe(4);
  expect(noForcedStart).toBe(12);
});

it('cap disposició es repeteix per gir, reflexió o canvi de colors', () => {
  const seen = new Set<string>();
  for (const [index, { paths }] of levels.entries()) {
    const signatures: string[] = [];
    let points = paths.map(p => p[0]);
    for (let i = 0; i < 4; i++) {
      const mirror = points.map(x => x + 5 - 2 * (x % 6));
      for (const group of [mirror, points]) signatures.push([...group].sort((a, b) => a - b).join(','));
      points = points.map(x => (x % 6) * 6 + 5 - Math.floor(x / 6));
    }
    const key = signatures.sort()[0];
    expect(seen.has(key), 'Repte ' + (FIRST + index)).toBe(false);
    seen.add(key);
  }
});

// Una estrella assenyala que encara queden alternatives després de descartar
// camins per caselles obligades i per incompatibilitat entre tres colors.
function afterTriples(starts: number[]) {
  let options = routes(starts);
  for (;;) {
    const reachable = options.map(paths => paths.reduce((a, b) => a | b.mask, 0n));
    const required = options.map(paths => paths.reduce((a, b) => a & b.mask, -1n));
    const next = options.map((paths, i) => {
      const others = options.filter((_, j) => i !== j);
      const onlyHere = reachable[i] & ~reachable.reduce((a, b, j) => j === i ? a : a | b, 0n);
      const blocked = required.reduce((a, b, j) => j === i ? a : a | b, 0n);
      return paths.filter(({ mask }) => {
        if ((mask & onlyHere) !== onlyHere || (mask & blocked)) return false;
        for (let j = 0; j < others.length; j++) {
          for (let k = j + 1; k < others.length; k++) {
            if (!others[j].some(b => !(mask & b.mask) && others[k].some(c => !((mask | b.mask) & c.mask)))) return false;
          }
        }
        return true;
      });
    });
    if (next.every((paths, i) => paths.length === options[i].length)) return next;
    options = next;
  }
}

it('els 156 nous tenen estrella i cada color admet almenys dos primers passos després de comprovar els trios', () => {
  const featured: number[] = [];
  for (const [i, { paths }] of levels.entries()) {
    const remaining = afterTriples(paths.map(p => p[0]));
    if (remaining.some(options => options.length > 1)) featured.push(FIRST + i);
    if (i < originalCount) continue;
    for (const options of remaining) {
      const exits = new Set(options.map(route => route.path[1]));
      expect(exits.size, 'Repte ' + (FIRST + i)).toBeGreaterThanOrEqual(2);
    }
  }
  expect(featured).toEqual([43, 44, 47, 51, 59, 60, ...Array.from({ length: addedCount }, (_, i) => 61 + i)]);
  expect(new Set(featured)).toEqual(FEATURED);
});

it('el mapa mostra dues arribades a la primera meitat i una a la segona', () => {
  expect(circuit).toHaveLength(140);
  circuit.forEach(({ paths, visible }, i) => {
    expect(paths).toBe(levels[i].paths);
    expect(new Set(visible).size).toBe(i < 70 ? 2 : 1);
    expect(visible.every(color => color >= 0 && color < 6)).toBe(true);
  });
});
