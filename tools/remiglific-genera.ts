/**
 * Catàleg offline del RemiGlífic d'una jugada. Es parteix d'un final,
 * es retiren dues fitxes i es reconstrueix una posició inicial legal.
 * Vegeu docs/REMIGLIFIC.md per a les opcions i els criteris de selecció.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRng, shuffleInPlace } from '@remigi/core';
import { parseCatalog, reconstructSingle, SINGLE_VERSION, type SingleCatalog, type SingleRecord } from '../apps/web/src/remiglific/cataleg';
import { bit, codeOfIndex, indexesOf, indexOfId, maskOfMelds, popcount } from '../apps/web/src/remiglific/fitxes';
import { ALL_MELDS, createSolver, hasRackMeld, partitions, plausible, uniquePartition, validPairs } from '../apps/web/src/remiglific/solver';
import { transferPlan } from '../apps/web/src/remiglific/trasllats';
import { canonicalKey, verifyGame } from '../apps/web/src/remiglific/verificacio';

const args = process.argv.slice(2);
const option = (name: string) => {
  const pos = args.indexOf('--' + name);
  if (pos < 0) return undefined;
  if (!args[pos + 1] || args[pos + 1].startsWith('--')) throw new Error('Falta el valor de --' + name);
  return args[pos + 1];
};
const seed = Number(option('llavor') ?? 20261218);
const count = Number(option('partides') ?? 365);
const attempts = Number(option('intents') ?? Math.max(10000, 700 * count));
const out = option('sortida');
const avoid = option('evita');
const repair = option('repara');
const stats = option('estadistiques');
if (![seed, count, attempts].every(Number.isSafeInteger) || count < 1 || attempts < count) throw new Error('Paràmetres incorrectes');
const random = createRng(seed);
const pick = <T>(a: T[]) => a[Math.floor(random() * a.length)];
const tiles = (list: number[]) => list.map(codeOfIndex).join('');
const boardText = (masks: number[]) => masks.map((m) => tiles(indexesOf(m))).join(' ');
const runs = new Set(ALL_MELDS.filter((m) => m.kind === 'run').map((m) => m.mask));
const runCount = (board: number[]) => board.filter((m) => runs.has(m)).length;
const sizes = (board: number[]) => board.map(popcount).sort().join('');
const family = (before: number[], after: number[], cost: number) => [runCount(before), runCount(after), cost].join('/');
const shapes = [
  [4, 4, 3, 3], [4, 4, 4, 3], [4, 4, 4, 4], [5, 3, 3, 3], [5, 4, 3, 3], [5, 4, 4, 3],
  [5, 5, 3, 3], [3, 3, 3, 3, 3], [4, 3, 3, 3, 3], [4, 4, 3, 3, 3], [4, 4, 4, 3, 3],
  [5, 3, 3, 3, 3], [5, 4, 3, 3, 3], [3, 3, 3, 3, 3, 3],
];
const pools = [3, 4, 5].map((n) => ALL_MELDS.map((m) => m.mask).filter((m) => popcount(m) === n));
function* pairs(list: number[]): Generator<[number, number]> {
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) yield [list[i], list[j]];
}

// Opcional, només per a sèries futures. Estadístiques anònimes de la sèrie
// anterior. S'eviten les famílies extremes, sense relaxar cap filtre.
const excluded = new Set<string>();
const feedback = new Map<string, number>();
if (stats && !avoid) throw new Error('Indica amb --evita el catàleg al qual corresponen les estadístiques');
if (avoid) {
  const old = parseCatalog(JSON.parse(readFileSync(avoid, 'utf8')));
  for (const game of old.games) excluded.add(canonicalKey(game));
  if (stats) {
    if (old.version !== SINGLE_VERSION) throw new Error('Cal un catàleg d’una jugada per calibrar');
    const samples = new Map<string, number[]>();
    for (const row of JSON.parse(readFileSync(stats, 'utf8'))) {
      const { id, hints, moves, seconds } = row;
      const game = old.games[id - 1];
      if (!game || ![id, hints, moves, seconds].every(Number.isInteger) ||
          hints < 0 || hints > 2 || seconds < 1 || seconds > 86399 || moves > 999) throw new Error('Estadístiques invàlides');
      const [before, after] = game.states.map((s) => s.board.map((m) => maskOfMelds([m])));
      const { minimum } = transferPlan(before, after);
      if (moves < minimum) throw new Error('Moviments impossibles');
      const key = family(before, after, minimum);
      const values = samples.get(key) ?? [];
      values.push(hints + Math.min(1, (moves - minimum) / minimum) + Math.min(1, seconds / 180));
      samples.set(key, values);
    }
    for (const [key, values] of samples) {
      if (values.length >= 10) feedback.set(key, -Math.abs(2 - values.sort((a, b) => a - b)[Math.floor(values.length / 2)]));
    }
  }
}

interface Candidate {
  record: SingleRecord;
  family: string;
  structure: string;
  cost: number;
  score: number;
}

const best = new Map<string, Candidate>();
let solver = createSolver();
let qualified = 0;
const seen = new Set<number>();
const fitsAlone = (board: number, tile: number) => solver.canPartition((board | bit(tile)) >>> 0);

// En reparar una sèrie publicada, mantenim cada id i el seu mínim. No
// canviem la data ni el contingut dels reptes que ja tenen el faristol net.
const records: SingleRecord[] = [];
const slots: { id: number; cost?: number }[] = [];
if (repair) {
  const raw = JSON.parse(readFileSync(repair, 'utf8')) as SingleCatalog;
  const catalog = parseCatalog(raw);
  if (catalog.version !== SINGLE_VERSION || option('partides')) throw new Error('Amb --repara cal un catàleg d’una jugada i ometre --partides');
  for (const game of catalog.games) {
    const key = canonicalKey(game);
    if (excluded.has(key)) throw new Error('Tauler repetit al repte ' + game.id);
    excluded.add(key);
    records.push(raw.games[game.id - 1]);
    if (!hasRackMeld(game.states[0].player.map((t) => indexOfId(t.id)))) continue;
    const [before, after] = game.states.map((state) => state.board.map((m) => maskOfMelds([m])));
    slots.push({ id: game.id, cost: transferPlan(before, after).minimum });
  }
} else {
  for (let id = 1; id <= count; id++) slots.push({ id });
}

function consider(before: number[], after: number[], initial: number, final: number, x: number, y: number) {
  if (before.length !== 4 || before.some((m) => popcount(m) > 5)) return;
  const changed = before.filter((m) => !after.includes(m)).length;
  if (changed < 3) return;
  const { minimum } = transferPlan(before, after);
  if (minimum < 6 || minimum > 8) return;
  const decoys = indexesOf(~final >>> 0).filter((t) => plausible(initial, t));
  let selected: number[] | undefined;
  let score = -Infinity;
  for (const [a, b] of pairs(decoys)) {
    const rack = [a, b, x, y];
    if (!fitsAlone(initial, a) && !fitsAlone(initial, b)) continue;
    if (validPairs(solver, initial, rack).length !== 1 || hasRackMeld(rack)) continue;
    qualified++;
    // Evitem que el color o un número repetit delatin la parella.
    const distinct = new Set(rack.map((i) => i % 8)).size + new Set(rack.map((i) => i >> 3)).size;
    const value = distinct + random();
    if (value > score) {
      selected = rack;
      score = value;
    }
  }
  if (!selected) return;
  const record = {
    id: 1, board: boardText(shuffleInPlace([...before], random)),
    player: tiles(shuffleInPlace(selected, random)), solution: boardText(after),
  };
  const key = canonicalKey(reconstructSingle(record));
  if (excluded.has(key)) return;
  const kind = family(before, after, minimum);
  const structure = [runCount(before), sizes(before), runCount(after), sizes(after)].join('/');
  score += 1.5 * (changed - 3) + (feedback.get(kind) ?? 0);
  // Preferim taulers mixtos, però quatre grups o quatre escales també
  // donen reptes de 6 a 8 moviments amb un faristol sense jugades fetes.
  if ([0, 4].includes(runCount(before))) score -= 1;
  if (score > (best.get(key)?.score ?? -Infinity)) best.set(key, { record, family: kind, structure, score, cost: minimum });
}

for (let t = 0; slots.length && t < attempts; t++) {
  if (solver.cacheSize > 1_200_000) solver = createSolver();
  const after: number[] = [];
  let final = 0;
  const shape = pick(shapes);
  for (const length of shape) {
    const meld = pick(pools[length - 3].filter((m) => !(m & final)));
    if (!meld) break;
    after.push(meld);
    final = (final | meld) >>> 0;
  }
  if (after.length !== shape.length || seen.has(final)) continue;
  seen.add(final);
  if (!uniquePartition(solver, final)) continue;
  for (const [x, y] of pairs(indexesOf(final))) {
    const initial = (final & ~bit(x) & ~bit(y)) >>> 0;
    if (!solver.canPartition(initial) || (fitsAlone(initial, x) && fitsAlone(initial, y))) continue;
    for (const before of partitions(solver, initial)) consider(before, after, initial, final, x, y);
  }
}
console.error(`${qualified} candidats vàlids · ${best.size} taulers diferents`);
if (best.size < slots.length) throw new Error('No hi ha prou taulers diferents. Augmenta --intents.');

// Selecció amb penalització de repeticions. Cap repte de menys de sis
// moviments es publica, fins i tot si no hi ha prou candidats.
const pool = [...best.values()];
const chosen: Candidate[] = [];
const frequency = new Map<string, number>();
for (const { id, cost } of slots) {
  const recent = chosen.slice(-7);
  const prev = recent.at(-1);
  let index = -1;
  let highest = -Infinity;
  pool.forEach((c, i) => {
    if (cost !== undefined && c.cost !== cost) return;
    const score = c.score - 0.3 * (frequency.get(c.structure) ?? 0)
      - (recent.some((p) => p.structure === c.structure) ? 5 : 0)
      - (prev?.family === c.family ? 4 : 0) - (prev?.cost === c.cost ? 1 : 0);
    if (score > highest) {
      highest = score;
      index = i;
    }
  });
  if (index < 0) throw new Error(`Falten reptes de ${cost} moviments. Augmenta --intents.`);
  const [candidate] = pool.splice(index, 1);
  records[id - 1] = { ...candidate.record, id };
  chosen.push(candidate);
  frequency.set(candidate.structure, (frequency.get(candidate.structure) ?? 0) + 1);
}
const rows = records.map((record) => {
  const { problems } = verifyGame(reconstructSingle(record), solver);
  if (problems.length) throw new Error(`Repte ${record.id} · ${problems.join(', ')}`);
  return JSON.stringify(record);
});
const json = `{"version":${SINGLE_VERSION},"games":[\n${rows.join(',\n')}\n]}\n`;
if (out) writeFileSync(out, json);
else process.stdout.write(json);
