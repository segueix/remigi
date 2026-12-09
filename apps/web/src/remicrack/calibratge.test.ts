/**
 * Calibratge de RemiCrack (lent: no s'executa amb `npm test`). Per executar-lo:
 *
 *     RC_CALIBRATGE=1 npx vitest run src/remicrack/calibratge.test.ts --silent=false --reporter=verbose
 *
 * Escriu les taules per la sortida; els resultats es resumeixen a
 * `docs/REMICRACK.md`.
 */
import { describe, it } from 'vitest';
import { firstMoveReport, gameReport, type Player } from './calibratge';
import { SHAPE_ORDER, legacyLayout, levelLayout, type Family, type Layout } from './nivells';
import { fullMask } from './remicrack';
import { FAMILY_FACTOR, levelParams } from './dificultat';
import { ELEMENT_ORDER, type ElementId } from './elements';

const on = Boolean(process.env.RC_CALIBRATGE);
const part = process.env.RC_PART ?? 'tot';
const pct = (n: number) => `${n.toFixed(1)} %`;

/** Les 18 formes (la dels nivells 1–18) i, com a referència, el quadrat de 9×9 amb què es va calibrar el grau. */
function shapesByFamily(): Map<string, Layout[]> {
  const byFamily = new Map<string, Layout[]>();
  byFamily.set('quadrat 9×9 (referència)', [legacyLayout(1)]);
  SHAPE_ORDER.forEach((family, i) => byFamily.set(family, [levelLayout(i + 1)]));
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
      ['nivell 1 (ajuda 10 %)', help, target],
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
          const factor = FAMILY_FACTOR[family as Family] ?? 1;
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

  it.runIf(part === 'corba')('la corba de dificultat: victòries i ★★★ per grau, en tres formes', () => {
    const games = Number(process.env.RC_PARTIDES ?? 60);
    console.log(`\nCorba de dificultat · ${games} partides per grau i forma`);
    console.log('grau | forma | objectiu | moviments | ajuda | jugador | mediana | passa | ★★★');
    for (const step of [0, 4, 8, 12, 16, 20, 24, 30, 36]) {
      for (const level of [1, 10, 18]) {
        const layout = levelLayout(level);
        const p = levelParams(step, 0, layout.family);
        for (const player of ['atzar', 'linies'] as Player[]) {
          const r = gameReport({ mask: layout.mask, numbers: layout.numbers }, player, p.target, p.help, p.moves, games, step + 1);
          console.log(`${step} | ${layout.family} | ${p.target} | ${p.moves} | ${p.help.toFixed(3)} | ${player} | ${Math.round(r.median)} | ${pct(r.wins)} | ${pct(r.threeStars)}`);
        }
      }
    }
  }, 3_600_000);

  it.runIf(part === 'elements')('cada element: com canvien els punts (al quadrat, grau 12)', () => {
    const games = Number(process.env.RC_PARTIDES ?? 60);
    const layout = levelLayout(1);
    const p = levelParams(12, 0, layout.family);
    const run = (elements: typeof ELEMENT_ORDER[number][]) => {
      let med = 0;
      let wins = 0;
      for (const player of ['atzar', 'linies'] as Player[]) {
        const r = gameReport({ mask: layout.mask, numbers: layout.numbers, elements }, player, p.target, p.help, p.moves, games, 7);
        med += r.median / 2;
        wins += r.wins / 2;
      }
      return { med, wins };
    };
    const base = run([]);
    console.log(`\nElements · quadrat · grau 12 · objectiu ${p.target} · ${games} partides per jugador`);
    console.log(`element | mediana | relació | passa`);
    console.log(`(cap) | ${Math.round(base.med)} | 1 | ${pct(base.wins)}`);
    for (const id of ELEMENT_ORDER) {
      const r = run([id]);
      console.log(`${id} | ${Math.round(r.med)} | ${(r.med / base.med).toFixed(2)} | ${pct(r.wins)}`);
    }
  }, 3_600_000);

  it.runIf(part === 'nadal')('els elements de Nadal: bombetes, estrella i tots dos (al quadrat, grau 12)', () => {
    const games = Number(process.env.RC_PARTIDES ?? 60);
    const layout = levelLayout(1);
    const p = levelParams(12, 0, layout.family);
    const run = (elements: ElementId[]) => {
      let med = 0;
      for (const player of ['atzar', 'linies'] as Player[]) med += gameReport({ mask: layout.mask, numbers: layout.numbers, elements }, player, p.target, p.help, p.moves, games, 7).median / 2;
      return med;
    };
    const base = run([]);
    console.log(`\nNadal · quadrat · grau 12 · ${games} partides per jugador`);
    for (const ids of [['bombeta'], ['estrella'], ['bombeta', 'estrella'], ['neu'], ['glac']] as ElementId[][])
      console.log(`${ids.join('+')} | ${Math.round(run(ids))} | ${(run(ids) / base).toFixed(2)}`);
  }, 3_600_000);
});
