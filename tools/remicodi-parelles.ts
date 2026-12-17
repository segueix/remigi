/**
 * Calibratge exhaustiu del dau. Executa'l amb npx tsx tools/remicodi-parelles.ts.
 * El jugador només veu els marcs. Agrupem els secrets que donarien la mateixa
 * resposta per jugar tot el catàleg en un arbre de decisions.
 */
import { createRng } from '../packages/core/src/core/random';
import {
  DICE_COUNT, MAX_TRIES, RULES, codeCount, diceCodeAt, sameRow, tileHints,
  type Code, type Hint, type Rules,
} from '../apps/web/src/remicodi/codi';
import {
  canOmit, isLegalRow, knowledgeOf, type Clue, type Knowledge,
} from '../apps/web/src/remicodi/regles';

const index = (hints: Hint[]) => hints.reduce((n, h) => n * 3 + (h === 'green' ? 2 : h === 'blue' ? 1 : 0), 0);
const first = [0, 1, 2, 3];

/** Les fitxes mai provades són intercanviables. Puntua només un representant de cada cas. */
function representative(k: Knowledge, row: Code): boolean {
  const tried = new Set<number>();
  for (const id of row) {
    if (!k.fresh.includes(id) || tried.has(id)) continue;
    if (k.fresh[tried.size] !== id) return false;
    tried.add(id);
  }
  return true;
}

/** Minimitza la mida esperada del grup restant. En cas d'empat prefereix una possible solució. */
function bestRow(k: Knowledge, candidates: Code[]): Code {
  if (candidates.length <= 2) return candidates[0];
  let best = candidates[0];
  let score = Infinity;
  const counts = new Int32Array(81);
  function tryRow(guess: Code) {
    counts.fill(0);
    let sum = 0;
    for (const secret of candidates) {
      const bucket = index(tileHints(secret, guess));
      sum += 2 * counts[bucket]++ + 1;
      if (sum >= score) return;
    }
    best = guess;
    score = sum;
  }
  for (const guess of candidates) if (representative(k, guess)) tryRow(guess);
  if (canOmit(k)) {
    // Deixar una descoberta fora permet provar dues noves o una nova i una possible parella.
    const options = [...new Set(k.discovered), ...k.fresh.slice(0, 2)];
    for (const a of options) for (const b of options) for (const c of options) for (const d of options) {
      const row = [a, b, c, d];
      if (representative(k, row) && isLegalRow(k, row)) tryRow(row);
    }
  }
  return best;
}

function simulate(rules: Rules, strategy: 'referència' | 'candidat') {
  const random = createRng(0xc0d14);
  const codes = Array.from({ length: rules.pair ? DICE_COUNT : codeCount() }, (_, i) => diceCodeAt(i));
  const results: number[][] = [[], []];
  function visit(candidates: Code[], clues: Clue[]) {
    const k = knowledgeOf(clues, rules);
    const guess = !clues.length ? first : strategy === 'referència' ? bestRow(k, candidates)
      : candidates[Math.floor(random() * candidates.length)];
    if (!isLegalRow(k, guess) || clues.some(c => sameRow(c.guess, guess))) throw Error('Intent no vàlid');
    const groups = new Map<number, { hints: Hint[]; remaining: Code[] }>();
    for (const secret of candidates) {
      if (!isLegalRow(k, secret)) throw Error('La solució ha quedat bloquejada');
      if (sameRow(secret, guess)) {
        results[new Set(secret).size === 3 ? 1 : 0].push(clues.length + 1);
        continue;
      }
      const hints = tileHints(secret, guess);
      const key = index(hints);
      const group = groups.get(key) ?? { hints, remaining: [] as Code[] };
      group.remaining.push(secret);
      groups.set(key, group);
    }
    for (const { hints, remaining } of groups.values()) {
      if (remaining.length === candidates.length) throw Error('Intent sense informació');
      visit(remaining, [...clues, { guess, hints }]);
    }
  }
  visit(codes, []);
  const all = results.flat();
  if (all.length !== codes.length) throw Error('Falten resultats');
  const summary = (sample: number[]) => ({
    total: sample.length,
    mitjana: (sample.reduce((s, n) => s + n, 0) / sample.length).toFixed(4),
    maxim: Math.max(...sample),
    resolts: sample.filter(n => n <= MAX_TRIES).length,
    perIntent: Array.from({ length: MAX_TRIES }, (_, i) => sample.filter(n => n === i + 1).length),
  });
  console.log(rules.version, strategy, summary(all));
  if (rules.pair) console.log('Sense parella', summary(results[0]), 'Amb parella', summary(results[1]));
}

for (const rules of [RULES[3], RULES[4]]) {
  simulate(rules, 'referència');
  simulate(rules, 'candidat');
}
