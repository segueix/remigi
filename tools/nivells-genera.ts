/**
 * Els 140 casos del circuit del RemiSospita, de dificultat mitjana a
 * mitjana-difícil, i els 140 taulers a l’atzar del RemiQuatre, el RemiGlífic i
 * el RemiDoku, tots de dificultat mitjana-difícil.
 * Execució: npx tsx tools/nivells-genera.ts
 *
 * Cada joc es mesura amb la seva pròpia lògica, no amb temps de jugadors:
 * - RemiQuatre: passos forçats i cruïlles d’un tauler amb solució única.
 * - RemiSospita: sumes que cal creuar a cada pista fins a completar el cas.
 * - RemiGlífic: fitxes de la taula que cal moure i mida de la taula.
 * - RemiDoku: mida del tauler, números fixos i fitxes per posar.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { makeRng } from '../apps/web/src/remidoku/remidoku';
import { puzzleFor, type GameSpec } from '../apps/web/src/remidoku/modes';
import { cells, color, puzzle, solutions, type Board } from '../apps/web/src/remiquatre/game';
import { completions, discrepancies, generate, hint, initialValues } from '../apps/web/src/remisospita/puzzle';
import { hintFor } from '../apps/web/src/remiglific/partida';
import { readRecord, type SingleCatalog } from '../apps/web/src/remiglific/cataleg';

const LEVELS = 140;
const src = new URL('../apps/web/src/', import.meta.url);
const note = '// Generat amb tools/nivells-genera.ts. No s’edita a mà.\n';
const rng = makeRng(20261223);
const pick = (n: number) => Math.floor(rng() * n);

interface Scored<T> { value: T; cost: number }
/** Agafa 140 mostres repartides per un tros de l’escala, de 0 a 1, i les ordena. */
function spread<T>(list: Scored<T>[], from = .5, to = .88) {
  const sorted = [...list].sort((a, b) => a.cost - b.cost);
  return Array.from({ length: LEVELS }, (_, i) => sorted[Math.round((from + (to - from) * i / (LEVELS - 1)) * (sorted.length - 1))]);
}
function report(name: string, list: Scored<unknown>[]) {
  console.log(name, 'dificultat per sèries:', Array.from({ length: 14 }, (_, s) => list[s * 10 + 5].cost).join(', '));
}

function fourCost(start: Board, answer: Board) {
  const board = [...start];
  const clash = (i: number, t: number) => cells.some(j => board[j] >= 0 && j !== i && (j >> 2 === i >> 2 || j % 4 === i % 4) &&
    (color(board[j]) === color(t) || board[j] % 4 === t % 4));
  let cost = 0;
  while (board.includes(-1)) {
    const free = cells.filter(t => !board.includes(t));
    const empty = cells.filter(i => board[i] < 0).map(i => ({ i, fits: free.filter(t => !clash(i, t)) }));
    const naked = empty.find(e => e.fits.length === 1);
    const hidden = empty.find(e => empty.filter(o => o.fits.includes(answer[e.i])).length === 1);
    const next = naked ?? hidden ?? empty.sort((a, b) => a.fits.length - b.fits.length)[0];
    cost += naked ? 1 : hidden ? 2 : 8 * next.fits.length;
    board[next.i] = answer[next.i];
  }
  return cost;
}
const four = new Map<string, Scored<Board>>();
for (let tries = 0; tries < 8000; tries++) {
  const answer = solutions(puzzle(pick(55296)))[pick(2)];
  const given = new Set<number>();
  const count = 4 + pick(4);
  while (given.size < count) given.add(pick(16));
  const start = answer.map((t, i) => given.has(i) ? t : -1);
  if (solutions(start).length === 1) four.set(start.join(), { value: start, cost: fourCost(start, answer) });
}
const fourLevels = spread([...four.values()]);
report('RemiQuatre', fourLevels);
// Cada casella és un dígit hexadecimal. El punt és un buit.
writeFileSync(new URL('remiquatre/levels.ts', src), note + 'export default [\n' +
  fourLevels.map(l => "  '" + l.value.map(t => t < 0 ? '.' : t.toString(16)).join('') + "',\n").join('') + '];\n');

const cases: Scored<number>[] = [];
for (let seed = 1; seed <= 1200; seed++) {
  const p = generate('nivell-' + seed);
  const board = initialValues(p);
  const answer = completions(p.zones, board).find(b => discrepancies(b, p.sums).length === 1)!;
  let cost = 0;
  while (board.includes(0)) {
    const { cells: [cell], sums, question } = hint(p, board);
    if (!question) throw new Error('El cas ' + seed + ' no es pot deduir');
    cost += 2 ** sums.length;
    board[cell] = answer[cell];
  }
  cases.push({ value: seed, cost });
}
const caseLevels = spread(cases, .4, .85);
report('RemiSospita', caseLevels);
writeFileSync(new URL('remisospita/levels.ts', src), note + '// Llavors de `generate`, amb el prefix «nivell-».\nexport default [' + caseLevels.map(l => l.value).join(', ') + '];\n');

const catalog = JSON.parse(readFileSync(new URL('remiglific/cataleg/RemiGlific-dau.json', src), 'utf8')) as SingleCatalog;
// Al catàleg només n'hi ha 200: en queden fora els 60 més fàcils.
const glyphLevels = spread(catalog.games.map(({ id }) => {
  const game = readRecord(catalog, id);
  return { value: id, cost: hintFor(game, 0).toMove.size * 100 + game.states[0].board.flat().length };
}), 60 / (catalog.games.length - 1), 1);
report('RemiGlífic', glyphLevels);
writeFileSync(new URL('remiglific/levels.ts', src), note + '// Identificadors de cataleg/RemiGlific-dau.json.\nexport default [' + glyphLevels.map(l => l.value).join(', ') + '];\n');

// Els mateixos graus que `diceSpec`: 5 × 5 amb 3 fixos i 6 × 6 amb 5 i amb 4.
const doku = ([['normal', 3, 40], ['dificil', 5, 50], ['dificil', 4, 50]] as const).flatMap(([level, clues, count]) => {
  const group: Scored<number>[] = [];
  while (group.length < count) {
    const seed = Math.floor(rng() * 2 ** 32);
    const spec: GameSpec = { day: '2026-12-23', level, seed, label: '', options: { clues } };
    group.push({ value: seed, cost: puzzleFor(spec).pool.length });
  }
  return group.sort((a, b) => a.cost - b.cost);
});
report('RemiDoku', doku);
writeFileSync(new URL('remidoku/levels.ts', src), note + '// Llavors: 40 de 5 × 5 amb 3 números fixos i 50 de 6 × 6 amb 5 i 50 més amb 4.\nexport default [\n' +
  Array.from({ length: 14 }, (_, s) => '  ' + doku.slice(s * 10, s * 10 + 10).map(l => l.value).join(', ') + ',\n').join('') + '];\n');
