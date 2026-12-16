/**
 * La simulació del RemiCrack del dia: dos jugadors automàtics juguen els
 * mateixos reptes del dia amb un comodí nou cada 32, 48 o 64 fitxes de
 * reposició, i es comparen les jugades disponibles, els torns amb comodí, els
 * punts de cadena, l'ús del faristol i els punts finals.
 *
 *     npx tsx tools/remicrack-dia-simulacio.ts            (escriu docs/REMICRACK-DIA-SIMULACIO.md)
 *     npx tsx tools/remicrack-dia-simulacio.ts --sense-escriure
 *     npx tsx tools/remicrack-dia-simulacio.ts --dies 14
 *
 * Només importa el motor pur (`apps/web/src/remicrackdia/`), com les proves.
 *
 * - A l'atzar: tria una jugada qualsevol entre totes les vàlides (intercanvis
 *   de veïnes i baixades del faristol, totes amb la mateixa probabilitat).
 * - Millor jugada visible: tria la jugada que fa més punts directes (el que es
 *   veu al tauler: la combinació, la línia sencera i les bonificacions; no les
 *   cascades, que depenen de fitxes que encara no s'han vist). En cas d'empat,
 *   la primera.
 *
 * Cap dels dos fa servir les ajudes del dia (així es mesura el tauler). Per
 * provar els intervals es canvia `JOKERS.every` en temps d'execució: el valor
 * del joc continua sent el de `regles.ts`.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FIRST_DAY, dailyGame } from '../apps/web/src/remicrackdia/diari';
import { applyAction, boardMoves, countJokers, rackDrops, shapeMask, type Action, type Game } from '../apps/web/src/remicrackdia/motor';
import { JOKERS, RULES_VERSION, TOTAL_MOVES } from '../apps/web/src/remicrackdia/regles';

const args = process.argv.slice(2);
const write = !args.includes('--sense-escriure');
const daysArg = args.indexOf('--dies');
const DAYS = daysArg >= 0 ? Number(args[daysArg + 1]) : 42;
const INTERVALS = [32, 48, 64];

type Policy = 'atzar' | 'millor';

interface Totals {
  games: number;
  score: number[];
  chain: number;
  direct: number;
  options: number;
  optionTurns: number;
  /** Torns que comencen amb algun comodí al tauler o al faristol. */
  jokerTurns: number;
  jokersIn: number;
  rackTurns: number;
  rackOptionTurns: number;
  unblocked: number;
}

const empty = (): Totals => ({ games: 0, score: [], chain: 0, direct: 0, options: 0, optionTurns: 0, jokerTurns: 0, jokersIn: 0, rackTurns: 0, rackOptionTurns: 0, unblocked: 0 });

/** Un generador petit i reproduïble per al jugador a l'atzar. */
function lcg(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function playGame(start: Game, policy: Policy, seed: number, t: Totals) {
  const random = lcg(seed);
  let game = start;
  const mask = shapeMask(game.shape);
  while (!game.finished) {
    const swaps = boardMoves(game.grid, mask).map((m): Action => ({ t: 'swap', a: m.a, b: m.b }));
    const drops = rackDrops(game.grid, mask, game.rack).map((d): Action => ({ t: 'rack', slot: d.slot, at: d.at }));
    const all = [...swaps, ...drops];
    t.options += all.length;
    t.optionTurns++;
    if (drops.length) t.rackOptionTurns++;
    if (countJokers(game.grid, game.rack) > 0) t.jokerTurns++;
    let action: Action;
    if (policy === 'atzar') action = all[Math.floor(random() * all.length)]!;
    else {
      let best = -1;
      action = all[0]!;
      for (const a of all) {
        const out = applyAction(game, a);
        if (!out.ok) continue;
        const direct = out.result.steps[0]!.points;
        if (direct > best) {
          best = direct;
          action = a;
        }
      }
    }
    if (action.t === 'rack') t.rackTurns++;
    const out = applyAction(game, action);
    if (!out.ok) throw new Error(`Jugada refusada: ${out.why}`);
    if (out.result.unblocked) t.unblocked++;
    game = out.result.game;
  }
  t.games++;
  t.score.push(game.score);
  t.chain += game.chain;
  t.direct += game.direct;
  t.jokersIn += game.jokersIn.length;
}

const results = new Map<string, Totals>();
const started = Date.now();
for (const every of INTERVALS) {
  (JOKERS as { every: number }).every = every;
  for (const policy of ['atzar', 'millor'] as Policy[]) {
    const t = empty();
    for (let d = 0; d < DAYS; d++) {
      const day = addDays(FIRST_DAY, d);
      // Els mateixos taulers per a tots els intervals (el comodí només canvia les reposicions).
      playGame(dailyGame(day), policy, 1000 + d, t);
    }
    results.set(`${every}-${policy}`, t);
    process.stderr.write(`· cada ${every}, ${policy}: ${((Date.now() - started) / 1000).toFixed(0)} s\n`);
  }
}
(JOKERS as { every: number }).every = 48;

const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
};
const f1 = (n: number) => n.toLocaleString('ca', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const pct = (n: number) => `${Math.round(n * 100)} %`;

const lines: string[] = [];
lines.push('# RemiCrack del dia: simulació');
lines.push('');
lines.push(`Generat per \`tools/remicrack-dia-simulacio.ts\` (regles \`${RULES_VERSION}\`): ${DAYS} reptes del dia seguits des del ${FIRST_DAY} (les set formes, ${DAYS / 7} vegades cada una), els mateixos taulers per a cada interval de comodí. Cap jugador fa servir les ajudes.`);
lines.push('');
lines.push('- **A l’atzar**: una jugada vàlida qualsevol (intercanvi o baixada del faristol).');
lines.push('- **Millor visible**: la jugada amb més punts directes (sense comptar les cascades, que no es veuen).');
lines.push('');
lines.push('| Comodí cada | Jugador | Punts (mitjana) | Mediana | Mín.–màx. | Directes | Cadena | Jugades disponibles per torn | Torns amb comodí | Comodins nous | Torns amb el faristol | Torns amb baixada possible | Desbloquejos |');
lines.push('|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const every of INTERVALS) {
  for (const policy of ['atzar', 'millor'] as Policy[]) {
    const t = results.get(`${every}-${policy}`)!;
    const turns = t.games * TOTAL_MOVES;
    lines.push(
      `| ${every} | ${policy === 'atzar' ? 'A l’atzar' : 'Millor visible'} | ${f1(avg(t.score))} | ${f1(median(t.score))} | ${Math.min(...t.score)}–${Math.max(...t.score)} | ${f1(t.direct / t.games)} | ${f1(t.chain / t.games)} | ${f1(t.options / t.optionTurns)} | ${pct(t.jokerTurns / turns)} | ${f1(t.jokersIn / t.games)} | ${f1(t.rackTurns / t.games)} de ${TOTAL_MOVES} | ${pct(t.rackOptionTurns / turns)} | ${t.unblocked} |`,
    );
  }
}
lines.push('');
const base = results.get('48-millor')!;
const r32 = results.get('32-millor')!;
const r64 = results.get('64-millor')!;
lines.push('## Lectura');
lines.push('');
lines.push(
  `- Amb 48, el jugador de la millor jugada visible fa ${f1(avg(base.score))} punts de mitjana (${f1(base.chain / base.games)} de cadena) i rep ${f1(base.jokersIn / base.games)} comodins nous per partida; amb 32, ${f1(avg(r32.score))} (${f1(r32.jokersIn / r32.games)} comodins), i amb 64, ${f1(avg(r64.score))} (${f1(r64.jokersIn / r64.games)}).`,
);
lines.push(
  `- La diferència entre jugar a l’atzar i triar la millor jugada visible (${f1(avg(results.get('48-atzar')!.score))} contra ${f1(avg(base.score))} amb 48) diu quant pesen les decisions davant de l’atzar de les caigudes.`,
);
lines.push(`- El faristol: el jugador a l’atzar el fa servir ${f1(results.get('48-atzar')!.rackTurns / results.get('48-atzar')!.games)} torns de ${TOTAL_MOVES}, i el de la millor jugada visible, ${f1(base.rackTurns / base.games)}.`);
lines.push(
  `- L’interval del comodí canvia poc la puntuació (${f1((avg(r32.score) / avg(base.score) - 1) * 100)} % amb 32 i ${f1((avg(r64.score) / avg(base.score) - 1) * 100)} % amb 64, respecte de 48), però sí quants torns hi ha un comodí a l’abast. Es manté 48 com a valor inicial fins a les proves de joc.`,
);
lines.push('');
const text = lines.join('\n') + '\n';
process.stdout.write(text);
if (write) {
  writeFileSync(fileURLToPath(new URL('../docs/REMICRACK-DIA-SIMULACIO.md', import.meta.url)), text);
  process.stderr.write('Escrit a docs/REMICRACK-DIA-SIMULACIO.md\n');
}
