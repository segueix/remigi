import { expect, it } from 'vitest';
import { FEATURED, FIRST, LEVELS } from './catalog';
import levels from './levels';

const dist = (a: number, b: number) =>
  Math.abs(a % 6 - b % 6) + Math.abs(Math.floor(a / 6) - Math.floor(b / 6));
const cells = Array.from({ length: 36 }, (_, i) => i);
const near = cells.map(x => cells.filter(y => dist(x, y) === 1));

// Genera els camins des dels sisos, sense consultar cap casella de la solució.
function routes(starts: number[]) {
  return starts.map(start => {
    const paths: number[][] = [];
    function extend(path: number[]) {
      if (path.length === 6) { paths.push(path); return; }
      for (const x of near[path[path.length - 1]]) {
        if (!starts.includes(x) && !path.includes(x)) extend([...path, x]);
      }
    }
    extend([start]);
    return paths;
  });
}

function solutions(starts: number[]) {
  const options = routes(starts);
  const result: number[][][] = [];
  function search(chosen: number[][], used: Set<number>, remaining: number[]) {
    if (result.length > 1) return;
    if (!remaining.length) { result.push(chosen.slice()); return; }
    const next = remaining.map(i => ({
      i, paths: options[i].filter(path => !path.some(x => used.has(x))),
    })).sort((a, b) => a.paths.length - b.paths.length)[0];
    for (const path of next.paths) {
      chosen[next.i] = path;
      search(chosen, new Set([...used, ...path]), remaining.filter(i => i !== next.i));
    }
  }
  search([], new Set(), starts.map((_, i) => i));
  return result;
}

it('els 20 reptes experts es resolen d’una sola manera amb els sis sisos i cap arribada', () => {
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

it('cap sis queda aïllat i cap disposició es repeteix per gir, reflexió o canvi de colors', () => {
  const seen = new Set<string>();
  let singleGroup = 0, noForcedStart = 0;
  for (const { paths } of levels) {
    const starts = paths.map(p => p[0]);
    expect(starts.every(x => near[x].some(y => starts.includes(y)))).toBe(true);
    if (starts.every(x => near[x].filter(y => !starts.includes(y)).length > 1)) noForcedStart++;
    const remaining = new Set(starts);
    const groups: number[][] = [];
    while (remaining.size) {
      const group = [remaining.values().next().value!];
      remaining.delete(group[0]);
      for (const x of group) for (const y of near[x]) if (remaining.delete(y)) group.push(y);
      groups.push(group);
    }
    if (groups.length === 1) singleGroup++;
    else {
      expect(groups.length).toBe(2);
      expect(groups[0].some(x => groups[1].some(y => dist(x, y) === 2))).toBe(true);
    }
    const signatures: string[] = [];
    let points = starts;
    for (let i = 0; i < 4; i++) {
      const mirror = points.map(x => x + 5 - 2 * (x % 6));
      for (const group of [mirror, points]) signatures.push([...group].sort((a, b) => a - b).join(','));
      points = points.map(x => (x % 6) * 6 + 5 - Math.floor(x / 6));
    }
    const key = signatures.sort()[0];
    expect(seen.has(key)).toBe(false);
    seen.add(key);
  }
  expect(singleGroup).toBe(4);
  expect(noForcedStart).toBe(12);
});

// Una estrella assenyala que encara queden alternatives després de descartar
// camins per caselles obligades i per incompatibilitat entre tres colors.
function needsMoreThanTriples(starts: number[]) {
  let options = routes(starts).map(paths => paths.map(path =>
    path.reduce((mask, x) => mask | (1n << BigInt(x)), 0n)));
  for (;;) {
    const reachable = options.map(paths => paths.reduce((a, b) => a | b));
    const required = options.map(paths => paths.reduce((a, b) => a & b));
    const next = options.map((paths, i) => {
      const others = options.filter((_, j) => i !== j);
      const onlyHere = reachable[i] & ~reachable.reduce((a, b, j) => j === i ? a : a | b, 0n);
      const blocked = required.reduce((a, b, j) => j === i ? a : a | b, 0n);
      return paths.filter(path => {
        if ((path & onlyHere) !== onlyHere || (path & blocked)) return false;
        for (let j = 0; j < others.length; j++) {
          for (let k = j + 1; k < others.length; k++) {
            if (!others[j].some(b => !(path & b) && others[k].some(c => !((path | b) & c)))) return false;
          }
        }
        return true;
      });
    });
    if (next.every((paths, i) => paths.length === options[i].length)) return next.some(paths => paths.length > 1);
    options = next;
  }
}

it('les estrelles destaquen els sis reptes que resisteixen la deducció per grups de tres colors', () => {
  const featured = levels.flatMap(({ paths }, i) => needsMoreThanTriples(paths.map(p => p[0])) ? [FIRST + i] : []);
  expect(featured).toEqual([43, 44, 47, 51, 59, 60]);
  expect(new Set(featured)).toEqual(FEATURED);
});
