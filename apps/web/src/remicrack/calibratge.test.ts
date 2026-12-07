/**
 * Calibratge de RemiCrack (lent: no s'executa amb `npm test`). Per executar-lo:
 *
 *     RC_CALIBRATGE=1 npx vitest run src/remicrack/calibratge.test.ts
 *
 * Escriu les taules per la sortida; els resultats es resumeixen a
 * `docs/REMICRACK.md`.
 */
import { describe, it } from 'vitest';
import { firstMoveReport, gameReport, type Player } from './calibratge';
import { levelLayout, sameMask, type Family, type Layout } from './nivells';
import { fullMask } from './remicrack';
import { FAMILY_FACTOR, levelParams } from './dificultat';

const on = Boolean(process.env.RC_CALIBRATGE);
const part = process.env.RC_PART ?? 'tot';
const pct = (n: number) => `${n.toFixed(1)} %`;

/** Les formes diferents de cada família que surten als nivells 1–100. */
function shapesByFamily(): Map<Family, Layout[]> {
  const byFamily = new Map<Family, Layout[]>();
  for (let level = 1; level <= 100; level++) {
    const layout = levelLayout(level);
    const list = byFamily.get(layout.family) ?? [];
    if (!list.some((l) => sameMask(l.mask, layout.mask))) list.push(layout);
    byFamily.set(layout.family, list);
  }
  return byFamily;
}

describe.skipIf(!on)('calibratge', () => {
  const help = levelParams(0).help;
  const target = levelParams(0).target;

  it.runIf(part === 'tot' || part === 'quadrat')('referència: quadrat de 9×9, 400 inicis, 6, 5 i 4 números', () => {
    console.log(`\nQuadrat 9×9 · objectiu ${target} · ajuda ${help}`);
    console.log('números | jugades inicials (mitjana) | mínim | ★★★ al 1r moviment');
    for (const numbers of [6, 5, 4]) {
      const r = firstMoveReport({ mask: fullMask(), numbers }, target, help, 400);
      console.log(`${numbers} | ${r.meanMoves.toFixed(1)} | ${r.minMoves} | ${pct(r.threeStarsFirst)}`);
    }
  }, 600_000);

  it.runIf(part === 'tot' || part === 'siluetes')('cada silueta: jugades inicials i ★★★ al primer moviment amb 6, 5 i 4 números', () => {
    console.log(`\nSiluetes (nivells 1–100) · objectiu ${target} · ajuda ${help} · 400 inicis per variant`);
    console.log('família | variants | números | jugades inicials | mínim | ★★★ al 1r moviment');
    const starts = Number(process.env.RC_INICIS ?? 400);
    for (const [family, layouts] of shapesByFamily()) {
      for (const numbers of [6, 5, 4]) {
        let moves = 0;
        let min = Infinity;
        let three = 0;
        for (const [i, l] of layouts.entries()) {
          const r = firstMoveReport({ mask: l.mask, numbers }, target, help, Math.ceil(starts / layouts.length), i + 1);
          moves += r.meanMoves;
          min = Math.min(min, r.minMoves);
          three += r.threeStarsFirst;
        }
        console.log(`${family} | ${layouts.length} | ${numbers} | ${(moves / layouts.length).toFixed(1)} | ${min} | ${pct(three / layouts.length)}`);
      }
    }
  }, 1_800_000);

  it.runIf(part === 'tot' || part === 'partides')('partides: mediana i victòries, jugador a l’atzar i jugador de línies', () => {
    const games = Number(process.env.RC_PARTIDES ?? 60);
    // L'objectiu del quadrat sense ajuda (el sostre) i amb l'ajuda del nivell 1.
    for (const [label, h, t] of [
      ['nivell 1 (ajuda 15 %)', help, target],
      ['sostre (sense ajuda)', 0, levelParams(40).target],
    ] as const) {
      if (process.env.RC_CONDICIO && !label.startsWith(process.env.RC_CONDICIO)) continue;
      console.log(`\nPartides de 20 moviments · ${label} · objectiu base ${t} · ${games} partides per família`);
      console.log('família | números | factor | jugador | mediana | mitjana | passa | ★★★ | bloquejos');
      for (const [family, layouts] of shapesByFamily()) {
        for (const player of ['atzar', 'linies'] as Player[]) {
          let med = 0;
          let mean = 0;
          let wins = 0;
          let three = 0;
          let blocked = 0;
          const factor = FAMILY_FACTOR[family];
          for (const [i, l] of layouts.entries()) {
            const r = gameReport({ mask: l.mask, numbers: l.numbers }, player, Math.round(t * factor), h, 20, Math.ceil(games / layouts.length), i + 1);
            med += r.median;
            mean += r.mean;
            wins += r.wins;
            three += r.threeStars;
            blocked += r.blocked;
          }
          const n = layouts.length;
          console.log(
            `${family} | ${layouts[0]!.numbers} | ${factor} | ${player} | ${Math.round(med / n)} | ${Math.round(mean / n)} | ${pct(wins / n)} | ${pct(three / n)} | ${blocked}`,
          );
        }
      }
    }
  }, 3_600_000);
});
