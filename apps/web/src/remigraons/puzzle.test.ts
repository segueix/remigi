import { expect, it } from 'vitest';
import slides from '../togans/circuit';
import stairs from './levels';
import { complete, finished, fits, legal, pickAt, put, start, targetOf, tipFor, trim, wrong, type Level } from './puzzle';

/** Segueix les pistes fins al final. */
function follow(level: Level) {
  let rows = start(level), steps = 0;
  for (let tip = tipFor(level, rows); tip; tip = tipFor(level, rows)) {
    expect(fits(rows, targetOf(rows, tip)!, tip.cell)).toBe(true);
    rows = put(rows, tip.path, tip.rung, tip.cell);
    expect(legal(level, rows)).toBe(true);
    steps++;
  }
  return { rows, steps };
}

it('les pistes porten a la solució, amb arribades visibles o sense', () => {
  for (const level of [stairs[0], stairs[30], stairs[139], slides[0], slides[139]]) {
    const { rows, steps } = follow(level);
    expect(rows).toEqual(level.paths);
    expect(finished(rows)).toBe(true);
    const n = level.paths.length;
    expect(steps).toBe(n * (n - 1) - level.visible.length);
  }
});

it('un camí amb l’arribada visible creix pels dos extrems', () => {
  const level = stairs[30], path = level.visible[0], rows = start(level), goal = level.paths[path], last = goal.length - 1;
  expect(targetOf(rows, pickAt(level, rows, path, 0))).toMatchObject({ rung: 1, step: 1, from: goal[0] });
  expect(targetOf(rows, pickAt(level, rows, path, last))).toMatchObject({ rung: last - 1, step: -1, from: goal[last] });
  // Quan només falta un graó, ha de tocar els dos trams.
  const gap = goal.map((x, i) => i === 2 ? -1 : x);
  const almost = rows.map((cells, i) => i === path ? gap : cells);
  expect(targetOf(almost, { path, step: 1 })).toMatchObject({ rung: 2, other: goal[3] });
});

it('«Comprova» conserva els trams correctes', () => {
  const level = { ...slides[0], visible: [] };
  const [first] = level.paths;
  let rows = put(start(level), 0, 1, first[1]);
  const target = targetOf(rows, { path: 0, step: 1 })!;
  const bad = Array.from({ length: 36 }, (_, x) => x).find(x => x !== first[2] && fits(rows, target, x))!;
  rows = put(rows, 0, 2, bad);
  expect(wrong(level, rows)).toEqual([bad]);
  expect(trim(level, rows)[0]).toEqual([first[0], first[1], -1, -1, -1, -1]);
  expect(trim(level, level.paths)).toEqual(level.paths);
});

it('rebutja els desats que no poden ser', () => {
  const level = slides[0], rows = start(level);
  expect(legal(level, rows)).toBe(true);
  expect(complete(rows[0])).toBe(false);
  for (const bad of [null, [], rows.slice(1), put(rows, 0, 2, level.paths[0][2]), put(rows, 0, 1, rows[1][0]), put(rows, 0, 0, 99)]) {
    expect(legal(level, bad)).toBe(false);
  }
});
