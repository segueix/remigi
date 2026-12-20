/**
 * node tools/togans-valida.mjs  (Node 22.18 o posterior)
 * Reconstrueix el nivell expert des de totes les posicions dels sisos.
 * Amb --genera escriu els 156 nous reptes en JSON a la sortida estàndard.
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

// El graf dels sisos ha de ser connex amb enllaços de fins a tres passos.
// Si un color ja té una única sortida, no passarà el filtre de les ternes.
function candidate(starts) {
  if (starts.some(x => neighbors[x].filter(y => !starts.includes(y)).length < 2)) return false;
  const group = new Set([starts[0]]);
  for (const x of group) for (const y of starts) if (distance(x, y) <= 3) group.add(y);
  return group.size === 6;
}

// Precalculem els camins de sis caselles de cada origen. Les màscares de
// 36 bits permeten descartar solapaments sense recórrer les sis caselles.
const bit = cells.map(x => 1n << BigInt(x));
const allRoutes = cells.map(start => {
  const routes = [];
  function extend(path) {
    if (path.length === 6) return routes.push({ path, mask: BigInt(key(path)) });
    for (const x of neighbors[path.at(-1)]) {
      if (!path.includes(x)) extend([...path, x]);
    }
  }
  extend([start]);
  return routes;
});

function score(starts) {
  const fixed = BigInt(key(starts));
  const options = starts.map(x => allRoutes[x].filter(p => (p.mask & fixed) === bit[x]));
  const routes = options.flat();

  // Cobertura exacta. En cas d'empat triem la primera casella en ordre de
  // lectura per reproduir el recompte de nodes del calibratge original.
  let nodes = 0;
  const solutions = [];
  const counts = new Uint16Array(36);
  function search(empty, available, chosen) {
    nodes++;
    if (!empty.length) return solutions.push(chosen);
    counts.fill(0);
    for (const { path } of available) for (const x of path) counts[x]++;
    const next = empty.reduce((a, b) => counts[a] <= counts[b] ? a : b);
    if (!counts[next]) return;
    for (const { path, mask } of available) {
      if (!(mask & bit[next])) continue;
      search(empty.filter(x => !path.includes(x)),
        available.filter(p => !(mask & p.mask)), [...chosen, path]);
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
  const choices = options.map(list => new Set(list.map(p => p.path[1])));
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
  return { difficulty, spread, options, paths: solutions[0] };
}

// Eliminem camins fins que ja no se'n pugui treure cap més. Per a cada
// camí exigim que pugui conviure amb qualsevol parella (o trio) de colors
// restants. Els camins dels altres colors tampoc es poden trepitjar.
function prune(options, size) {
  for (;;) {
    const reachable = options.map(list => list.reduce((a, p) => a | p.mask, 0n));
    const required = options.map(list => list.reduce((a, p) => a & p.mask, -1n));
    const next = options.map((list, i) => {
      const must = reachable[i] & ~reachable.reduce((a, mask, j) => i === j ? a : a | mask, 0n);
      const avoid = required.reduce((a, mask, j) => i === j ? a : a | mask, 0n);
      const others = options.filter((_, j) => i !== j).sort((a, b) => a.length - b.length);
      const groups = [];
      for (let a = 0; a < others.length; a++) {
        for (let b = a + 1; b < others.length; b++) {
          if (size === 3) groups.push([others[a], others[b]]);
          else for (let c = b + 1; c < others.length; c++) groups.push([others[a], others[b], others[c]]);
        }
      }
      return list.filter(({ mask }) => (mask & must) === must && !(mask & avoid) &&
        groups.every(([a, b, c]) => a.some(x => !(mask & x.mask) &&
          b.some(y => !((mask | x.mask) & y.mask) &&
            (!c || c.some(z => !((mask | x.mask | y.mask) & z.mask)))))));
    });
    if (next.every((list, i) => list.length === options[i].length)) return next;
    options = next;
  }
}

// Variem l'orientació i l'ordre dels colors de manera reproduïble.
// L'ordre en què el cercador troba els camins no ha de donar cap pista.
function present({ canonical, paths }) {
  let seed = canonical % 2147483647;
  function pick(n) {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  }
  const orientation = pick(8);
  const result = paths.map(path => path.map(x => {
    if (orientation >= 4) x += 5 - 2 * (x % 6);
    for (let j = 0; j < orientation % 4; j++) x = 6 * (x % 6) + 5 - Math.floor(x / 6);
    return x;
  }));
  for (let i = 5; i > 0; i--) {
    const j = pick(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return { paths: result, visible: [] };
}

let total = 0, close = 0;
const eligible = [], extension = [];
function enumerate(starts, next) {
  if (starts.length < 6) {
    for (let x = next; x <= 30 + starts.length; x++) enumerate([...starts, x], x + 1);
    return;
  }
  total++;
  const original = compact(starts);
  if (original) close++;
  const consider = candidate(starts);
  if (!original && !consider) return;
  const keys = orientations(starts);
  const canonical = Math.min(...keys);
  if (key(starts) !== canonical) return;
  const rating = score(starts);
  if (!rating) return;
  if (original) eligible.push({ canonical, ...rating });
  if (!consider) return;
  const triples = prune(rating.options, 3);
  if (triples.some(list => new Set(list.map(p => p.path[1])).size < 2)) return;
  const fours = prune(triples, 4);
  // Comptem els camins alternatius que sobreviuen a cada passada.
  // Una alternativa que resisteix els dos filtres compta dues vegades.
  const alternatives = lists => lists.reduce((sum, list) => sum + list.length - 1, 0);
  extension.push({ canonical, paths: rating.paths, rating: alternatives(triples) + alternatives(fours),
    fours: alternatives(fours), difficulty: rating.difficulty });
}
enumerate([], 0);

const experts = eligible.sort((a, b) => a.spread - b.spread).slice(0, 60)
  .sort((a, b) => a.difficulty - b.difficulty).slice(40);
const prior = new Set(experts.map(x => x.canonical));
const added = extension.filter(x => !prior.has(x.canonical))
  .sort((a, b) => a.rating - b.rating || a.fours - b.fours || a.difficulty - b.difficulty || a.canonical - b.canonical);
assert.equal(total, 1947792);
assert.equal(experts.length, 20);
assert.equal(extension.length, 160);
assert.equal(added.length, 156);
if (process.argv.includes('--genera')) {
  console.log(JSON.stringify(added.map(present)));
  process.exit(0);
}
const format = n => n.toLocaleString('ca');
console.log(`${format(total)} posicions · ${format(close)} amb la proximitat original · ${eligible.length} candidats originals`);
console.log(`${experts.length} originals + ${added.length} nous · dificultat estimada dels nous de ${added[0].rating} a ${added.at(-1).rating}`);
const ordered = [...experts, ...added];
assert.equal(levels.length, ordered.length);
for (const [i, { paths, visible }] of levels.entries()) {
  const label = `Repte ${i + 41}`;
  assert.deepEqual(visible, [], `${label} amb arribades visibles`);
  assert.equal(paths.length, 6, `${label} sense sis camins`);
  assert.deepEqual(paths.flat().sort((a, b) => a - b), cells, `${label} amb cobertura incorrecta`);
  for (const path of paths) {
    assert(path.length === 6 && path.every((x, j) => !j || neighbors[x].includes(path[j - 1])), `${label} amb un camí invàlid`);
  }
  const canonical = Math.min(...orientations(paths.map(path => path[0])));
  assert.equal(canonical, ordered[i].canonical, `${label} diferent de l’original o fora d’ordre`);
}
console.log(`✓ Catàleg complet amb ${levels.length} reptes de solució única.`);
