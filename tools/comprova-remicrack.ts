/**
 * Informe de la temporada actual després de recalibrar. Sense faristol ni
 * impuls. RC_DES, RC_FINS, RC_PARTIDES i RC_GRAU permeten ampliar la mostra.
 * El recompte és orientatiu i no altera els llindars.
 */
import { chooseMove } from '../apps/web/src/remicrack/calibratge';
import { START_PROGRESS } from '../apps/web/src/remicrack/dificultat';
import { moveProgress } from '../apps/web/src/remicrack/objectius';
import { newGame, spawnOf, starsOf } from '../apps/web/src/remicrack/partida';
import { createRng, playMove } from '../apps/web/src/remicrack/remicrack';

const start = Number(process.env.RC_DES ?? 1);
const end = Number(process.env.RC_FINS ?? 90);
const games = Number(process.env.RC_PARTIDES ?? 10);
if (![start, end, games].every(Number.isSafeInteger) || start < 1 || end < start || games < 2)
  throw new Error('Cal un tram vàlid i almenys dues partides per nivell.');

console.log('Nivell | Grau | Forma | Rang | Missió | Moviments | Punts | 0/1/2/3 estrelles | Cadenes');
for (let level = start; level <= end; level++) {
  const step = Number(process.env.RC_GRAU ?? Math.min(42, (level - 1) * 0.6));
  if (!Number.isFinite(step) || step < 0 || step > 1000) throw new Error('Grau incorrecte');
  const results = [0, 0, 0, 0];
  let moves = 0;
  let chains = 0;
  let label = '';
  for (let i = 0; i < games; i++) {
    const c = newGame({ ...START_PROGRESS, level, step }, level, false, false, 701234 + i * 104729);
    const pick = createRng(501 + i * 3);
    const { mask, family, numbers } = c.layout;
    label = [level, step.toFixed(1), family, numbers, c.objective?.kind ?? 'punts', c.moves, c.target].join(' | ');
    for (let turn = 0; turn < 100 && c.movesLeft > 0 && starsOf(c) < 3; turn++) {
      const pair = chooseMove(c.grid, i % 2 ? 'linies' : 'atzar', pick, mask, c.cells);
      if (!pair) break;
      const used = c.moves - c.movesLeft;
      if (used >= c.moves / 2 && c.score < ((c.target * used) / c.moves) * 0.8) c.help = Math.min(0.45, c.help + 0.05);
      const r = playMove(c.grid, pair[0], pair[1], c.rng, spawnOf(c));
      if (c.objective) c.objectiveDone += moveProgress(c.objective, r.steps, c.grid, c.cells).reduce((a, b) => a + b, 0);
      c.grid = r.grid;
      c.cells = r.cells ?? c.cells;
      c.score += r.points;
      c.movesLeft += r.moves - 1;
      moves++;
      if (r.steps.some(s => s.kind === 'match' && s.chain >= 2)) chains++;
    }
    const stars = starsOf(c);
    results[stars] = (results[stars] ?? 0) + 1;
  }
  console.log(label, '|', results.join('/'), '|', Math.round(100 * chains / Math.max(1, moves)) + '%',
    results[3] === 0 ? '· revisa ★★★' : '');
}
