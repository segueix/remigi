/**
 * node tools/togans-valida.mjs  (Node 22.18 o posterior)
 * Reconstrueix el nivell expert des de totes les posicions dels sisos.
 * El catàleg només s'utilitza al final, per contrastar els resultats.
 */
import assert from 'node:assert/strict';
import levels from '../apps/web/src/togans/levels.ts';

const cells = Array.from({ length: 36 }, (_, i) => i);
const distance = (x, y) => Math.abs(x % 6 - y % 6) + Math.abs(Math.floor(x / 6) - Math.floor(y / 6));
const neighbors = cells.map(x => cells.filter(y => distance(x, y) === 1));

// Cada casella aporta un bit. El nombre resultant de 36 bits és un enter exacte.
const key = starts => starts.reduce((n, x) => n + 2 ** x, 0);
function orientations(starts) {
  const keys = new Set();
  for (let i = 0; i < 4; i++) {
    keys.add(key(starts));
    keys.add(key(starts.map(x => x + 5 - 2 * (x % 6))));
    starts = starts.map(x => 6 * (x % 6) + 5 - Math.floor(x / 6));
  }
  return keys;
}

function compact(starts) {
  if (starts.some(x => !neighbors[x].some(y => starts.includes(y)))) return false;
  const remaining = new Set(starts);
  const groups = [];
  while (remaining.size) {
    if (groups.length === 2) return false;
    const group = [remaining.values().next().value];
    remaining.delete(group[0]);
    for (const x of group) for (const y of neighbors[x]) if (remaining.delete(y)) group.push(y);
    groups.push(group);
  }
  return groups.length === 1 || groups[0].some(x => groups[1].some(y => distance(x, y) === 2));
}

function score(starts) {
  // Cada camí ocupa exactament sis caselles i només conté un sis.
  const routes = [];
  function extend(path) {
    if (path.length === 6) return routes.push(path);
    for (const x of neighbors[path.at(-1)]) {
      if (!starts.includes(x) && !path.includes(x)) extend([...path, x]);
    }
  }
  for (const x of starts) extend([x]);

  // Cobertura exacta. En cas d'empat triem la primera casella en ordre de
  // lectura per reproduir el recompte de nodes del calibratge original.
  let nodes = 0;
  const solutions = [];
  function search(empty, available, chosen) {
    nodes++;
    if (!empty.length) return solutions.push(chosen);
    const byCell = cells.map(() => []);
    for (const path of available) for (const x of path) byCell[x].push(path);
    const next = empty.reduce((a, b) => byCell[a].length <= byCell[b].length ? a : b);
    for (const path of byCell[next]) {
      search(empty.filter(x => !path.includes(x)),
        available.filter(p => !p.some(x => path.includes(x))), [...chosen, path]);
      if (solutions.length > 1) return;
    }
  }
  search(cells, routes, []);
  if (solutions.length !== 1) return;

  const bends = solutions[0].map(path => path.slice(1, -1)
    .filter((x, i) => path[i] + path[i + 2] !== 2 * x).length);
  const turns = bends.reduce((a, b) => a + b, 0);
  if (turns < 6 || bends.filter(n => n === 0).length > 1) return;

  // Comptem els inicis possibles sense repetir cap casella per als cincs.
  const choices = starts.map(x => new Set(routes.filter(p => p[0] === x).map(p => p[1])));
  function count(used) {
    if (used.length === 6) return 1;
    let total = 0;
    for (const x of choices[used.length]) if (!used.includes(x)) total += count([...used, x]);
    return total;
  }
  const shared = cells.filter(x => !starts.includes(x) && neighbors[x].filter(y => starts.includes(y)).length >= 2).length;
  const difficulty = Number((8 * Math.log(count([])) + 6 * Math.log(nodes) + 1.35 * turns + 1.4 * shared).toFixed(2));

  // Al prototip es triaven primer els 60 taulers més compactes. Un candidat
  // expert amb les sortides més disperses quedava fora en aquesta fase.
  const distances = starts.flatMap((x, i) => starts.slice(0, i).map(y => distance(x, y)));
  const center = starts.reduce((n, x) => n + (x % 6 - 2.5) ** 2 + (Math.floor(x / 6) - 2.5) ** 2, 0);
  const spread = distances.reduce((a, b) => a + b, 0) + center * .3 + bends.filter(n => n === 0).length * 2
    + Math.max(...distances) * .6 - shared * .5;
  return { difficulty, spread };
}

let total = 0, close = 0;
const eligible = [];
function enumerate(starts, next) {
  if (starts.length < 6) {
    for (let x = next; x <= 30 + starts.length; x++) enumerate([...starts, x], x + 1);
    return;
  }
  total++;
  if (!compact(starts)) return;
  close++;
  const keys = orientations(starts);
  const canonical = Math.min(...keys);
  if (key(starts) !== canonical) return;
  const rating = score(starts);
  if (rating) eligible.push({ canonical, ...rating });
}
enumerate([], 0);

const experts = eligible.sort((a, b) => a.spread - b.spread).slice(0, 60)
  .sort((a, b) => a.difficulty - b.difficulty).slice(40);
const format = n => n.toLocaleString('ca');
console.log(`${format(total)} posicions · ${format(close)} amb sisos pròxims · ${eligible.length} taulers aptes sense simetries repetides`);
console.log(`${experts.length} reptes experts · dificultat ${format(experts[0].difficulty)}–${format(experts.at(-1).difficulty)}`);

assert.equal(experts.length, 20);
assert.equal(levels.length, experts.length);
for (const [i, { paths, visible }] of levels.entries()) {
  const label = `Repte ${i + 41}`;
  assert.deepEqual(visible, [], `${label} amb arribades visibles`);
  assert.equal(paths.length, 6, `${label} sense sis camins`);
  assert.deepEqual(paths.flat().sort((a, b) => a - b), cells, `${label} amb cobertura incorrecta`);
  for (const path of paths) {
    assert(path.length === 6 && path.every((x, j) => !j || neighbors[x].includes(path[j - 1])), `${label} amb un camí invàlid`);
  }
  const canonical = Math.min(...orientations(paths.map(path => path[0])));
  assert.equal(canonical, experts[i].canonical, `${label} diferent de l’original o fora d’ordre`);
}
console.log(`✓ Catàleg complet amb ${levels.length} reptes de solució única.`);
