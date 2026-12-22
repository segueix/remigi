/**
 * Els 140 nivells del RemiCrack del dia: el mateix joc de 15 jugades, amb un
 * objectiu de punts que puja, de dificultat mitjana a mitjana-difícil.
 * Execució: npx tsx tools/remicrack-dia-nivells.ts
 *
 * Un jugador automàtic tria sempre la jugada que fa més punts directes, sense
 * mirar les cadenes ni fer servir ajudes. Ens quedem amb els taulers on fa una
 * puntuació semblant i demanem una part cada cop més gran d’aquella puntuació. Així es pot arribar a tots els objectius.
 * Cada forma es juga en un procés a part, tres alhora.
 */
import { execFile } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { applyAction, boardMoves, createGame, rackDrops, shapeMask, type Action, type PlayResult } from '../apps/web/src/remicrackdia/motor';
import { levelStart } from '../apps/web/src/remicrackdia/nivells';
import { SHAPES } from '../apps/web/src/remicrackdia/regles';

const LEVELS = 140;
const POOL = 28;
const FROM = .5, TO = .8;

function autoScore(seed: number, index: number) {
  let game = createGame(levelStart(index, seed));
  const mask = shapeMask(game.shape);
  while (!game.finished) {
    const actions: Action[] = [...boardMoves(game.grid, mask).map(m => ({ t: 'swap' as const, a: m.a, b: m.b })),
      ...rackDrops(game.grid, mask, game.rack).map(d => ({ t: 'rack' as const, slot: d.slot, at: d.at }))];
    let best: PlayResult | undefined;
    for (const action of actions) {
      const out = applyAction(game, action);
      if (out.ok && (!best || out.result.steps[0].points > best.steps[0].points)) best = out.result;
    }
    game = best!.game;
  }
  return game.score;
}

interface Sample { seed: number; score: number }
const samples = (shape: number): Sample[] => Array.from({ length: POOL }, (_, i) => {
  const seed = 1000 * (shape + 1) + 100 + i;
  return { seed, score: autoScore(seed, shape) };
});
if (process.argv[2]) {
  console.log(JSON.stringify(samples(Number(process.argv[2]))));
  process.exit();
}

async function main() {
  // Cada forma té el seu repertori, perquè als nivells van rodant.
  const pool: Sample[][] = [];
  const waiting = SHAPES.map((_, shape) => shape);
  await Promise.all([1, 2, 3].map(async () => {
    for (let shape = waiting.shift(); shape !== undefined; shape = waiting.shift()) {
      const { stdout } = await promisify(execFile)('npx', ['tsx', fileURLToPath(import.meta.url), String(shape)]);
      pool[shape] = JSON.parse(stdout);
    }
  }));
  const all = pool.flat().map(p => p.score).sort((a, b) => a - b);
  const middle = all[Math.floor(all.length / 2)];
  console.log('Puntuació automàtica: mínim', all[0], 'mediana', middle, 'màxim', all[all.length - 1]);

  // Els últims nivells trien primer: han de tenir un tauler que doni per a l’objectiu.
  const levels: number[][] = [];
  for (let i = LEVELS - 1; i >= 0; i--) {
    const goal = Math.round(middle * (FROM + (TO - FROM) * i / (LEVELS - 1)) / 500) * 500;
    const list = pool[i % SHAPES.length];
    const best = list.filter(p => p.score >= goal).sort((a, b) => Math.abs(a.score - middle) - Math.abs(b.score - middle))[0];
    if (!best) throw new Error(`Falten taulers per al nivell ${i + 1}`);
    list.splice(list.indexOf(best), 1);
    levels.unshift([best.seed, goal]);
  }
  writeFileSync(new URL('../apps/web/src/remicrackdia/levels.ts', import.meta.url),
    '// Generat amb tools/remicrack-dia-nivells.ts. No s’edita a mà.\n/** La llavor del tauler i els punts que cal fer. */\nexport default [\n' +
    levels.map(l => '  ' + JSON.stringify(l) + ',\n').join('') + '] as [seed: number, goal: number][];\n');
}
void main();
