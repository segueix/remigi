import type { Meld, NumberTile } from '@remigi/core';
import { HUMAN_STEPS, STEP_ACTORS, type ReferenceGame } from './cataleg';
import { GLYPH_COLORS, MAX_NUMBER, bit, codeOfIndex, indexOfId, maskOf, maskOfMelds } from './fitxes';
import { hasRackMeld, isMeldMask, plausible, uniquePartition, validPairs, type Solver } from './solver';

import { transferPlan } from './trasllats';

/*
 * La verificació matemàtica d'una partida del catàleg, amb el cercador exacte.
 * La fan servir el validador (`tools/remiglific-valida.ts`), el generador i
 * les proves; mai el navegador.
 *
 * Per a cada torn humà es proven totes les parelles del faristol (15, 6 i 1):
 * n'hi ha d'haver exactament una que permeti repartir la taula més les dues
 * fitxes en combinacions legals, i ha de ser la del catàleg. A més:
 * - les dues fitxes no poden ser aportacions independents (cadascuna jugable sola);
 * - la parella no pot limitar-se a allargar una sola combinació sense tocar-ne cap altra.
 * Els passos dels robots ja es comproven en reconstruir (`cataleg.ts`): cada
 * robot juga la seva fitxa i la taula queda legal.
 */

export interface TurnCheck {
  step: number;
  pairsExamined: number;
  validPairs: string[];
}

export interface GameCheck {
  id: number;
  turns: TurnCheck[];
  robotSteps: number;
  /** Intervencions dels robots que només afegeixen la fitxa a una combinació, sense tocar-ne cap altra. */
  robotSimpleAdds: number;
  problems: string[];
}

const idx = (t: NumberTile) => indexOfId(t.id);
const pairCode = (a: number, b: number) => [a, b].sort((x, y) => x - y).map(codeOfIndex).join('+');

export function verifyGame(game: ReferenceGame, solver: Solver): GameCheck {
  const problems: string[] = [];
  const turns: TurnCheck[] = [];
  const single = game.steps.length === 1;
  for (const k of single ? [0] : HUMAN_STEPS) {
    const state = game.states[k];
    const boardMask = maskOfMelds(state.board);
    const rack = state.player.map(idx);
    if (single && hasRackMeld(rack)) problems.push('el faristol ja conté un grup o una escala');
    const pairs = validPairs(solver, boardMask, rack);
    const reference = game.steps[k].added.map(idx);
    const refCode = pairCode(reference[0], reference[1]);
    const codes = pairs.map(([a, b]) => pairCode(a, b));
    turns.push({ step: k + 1, pairsExamined: (rack.length * (rack.length - 1)) / 2, validPairs: codes });
    if (codes.length !== 1) problems.push(`pas ${k + 1}: hi ha ${codes.length} parelles vàlides (${codes.join(', ') || 'cap'}) i n'hi ha d'haver una`);
    else if (codes[0] !== refCode) problems.push(`pas ${k + 1}: la parella vàlida és ${codes[0]}, però el catàleg diu ${refCode}`);
    const [x, y] = reference;
    if (solver.canPartition((boardMask | bit(x)) >>> 0) && solver.canPartition((boardMask | bit(y)) >>> 0)) {
      problems.push(`pas ${k + 1}: ${codeOfIndex(x)} i ${codeOfIndex(y)} es podrien jugar cadascuna sola`);
    }
    if (onlyExtends(state.board, x, y)) problems.push(`pas ${k + 1}: ${refCode} només allarga una combinació`);
  }
  let robotSteps = 0;
  let robotSimpleAdds = 0;
  game.steps.forEach((step, k) => {
    if (step.actor === 'jugador') return;
    robotSteps++;
    const before = game.states[k].board;
    if (step.changed.length === 1) {
      const changed = maskOfMelds(step.changed);
      const without = (changed & ~bit(idx(step.added[0]))) >>> 0;
      if (before.some((meld) => maskOfMelds([meld]) === without)) robotSimpleAdds++;
    }
  });
  if (single) {
    const [start, end] = game.states;
    const mask = maskOfMelds(start.board);
    const before = start.board.map((m) => maskOfMelds([m]));
    const after = end.board.map((m) => maskOfMelds([m]));
    const plan = transferPlan(before, after);
    if (!uniquePartition(solver, maskOfMelds(end.board))) problems.push('hi ha més d’un repartiment final');
    if (before.filter((m) => !after.includes(m)).length < 3) problems.push('canvien menys de tres combinacions');
    if (plan.minimum < 6 || plan.minimum > 8) problems.push('el mínim de moviments queda fora de 6–8');
    if (end.player.some((t) => !plausible(mask, idx(t)))) problems.push('hi ha una distracció impossible de combinar');
    if (!end.player.some((t) => solver.canPartition((mask | bit(idx(t))) >>> 0))) problems.push('cap esquer jugable sol');
  } else if (robotSteps !== STEP_ACTORS.filter((a) => a !== 'jugador').length) problems.push('falten intervencions dels robots');
  return { id: game.id, turns, robotSteps, robotSimpleAdds, problems };
}

/** La parella entra sencera en una sola combinació de la taula, i prou. */
export function onlyExtends(board: readonly Meld[], x: number, y: number): boolean {
  return board.some((meld) => isMeldMask((maskOfMelds([meld]) | bit(x) | bit(y)) >>> 0));
}

/*
 * El mateix problema amb els colors intercanviats o la numeració invertida
 * (v → 9 − v) té la mateixa forma canònica: la més petita de les 48
 * transformacions del repartiment inicial. En el format breu descartem
 * també els taulers bessons que només canvien les opcions del faristol.
 */
const PERMUTATIONS: number[][] = (() => {
  const out: number[][] = [];
  const go = (rest: number[], acc: number[]) => {
    if (rest.length === 0) out.push(acc);
    rest.forEach((c, i) => go([...rest.slice(0, i), ...rest.slice(i + 1)], [...acc, c]));
  };
  go([0, 1, 2, 3], []);
  return out;
})();

export function canonicalKey(game: ReferenceGame): string {
  const start = game.states[0];
  let best: string | null = null;
  for (const perm of PERMUTATIONS) {
    for (const invert of [false, true]) {
      const map = (t: NumberTile) => {
        const color = perm[GLYPH_COLORS.indexOf(t.color)];
        const value = invert ? MAX_NUMBER + 1 - t.value : t.value;
        return color * MAX_NUMBER + value - 1;
      };
      const melds = start.board.map((m) => maskOf(m.map((t) => map(t as NumberTile)))).sort((a, b) => a - b);
      const key = [
        melds.join(','),
        game.steps.length === 1 ? 0 : maskOf(start.player.map(map)),
        start.botA.map(map).join(','),
        start.botB.map(map).join(','),
      ].join('|');
      if (best === null || key < best) best = key;
    }
  }
  return best!;
}
