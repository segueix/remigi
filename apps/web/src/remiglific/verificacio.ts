import type { Meld, NumberTile } from '@remigi/core';
import { HUMAN_STEPS, STEP_ACTORS, type ReferenceGame } from './cataleg';
import { GLYPH_COLORS, MAX_NUMBER, bit, codeOfIndex, indexOfId, maskOf, maskOfMelds } from './fitxes';
import { isMeldMask, validPairs, type Solver } from './solver';

/*
 * La verificació matemàtica d'una partida del catàleg, amb el cercador exacte.
 * La fan servir el validador (`tools/remiglific-valida.ts`), el generador i
 * les proves; mai el navegador.
 *
 * Per a cada torn humà es proven totes les parelles del faristol (15, 6 i 1):
 * n'hi ha d'haver exactament una que permeti repartir la taula més les dues
 * fitxes en combinacions legals, i ha de ser la del catàleg. A més:
 * - les dues fitxes no poden ser aportacions independents (cadascuna jugable sola);
 * - la parella no pot limitar-se a allargar una sola combinació sense tocar-ne cap altra;
 * - des de la versió 2 del catàleg (`strictRack`), el jugador no pot baixar
 *   mai tres fitxes o més: ni una combinació que ja tingui al faristol, ni
 *   cap altre grup de tres o més fitxes que entri a la taula. Així, «baixa'n
 *   dues» és el màxim que es pot fer, i no una limitació arbitrària.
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

export interface VerifyOptions {
  /** El jugador no pot baixar mai tres fitxes o més (catàlegs des de la versió 2). */
  strictRack?: boolean;
}

/** La primera versió del catàleg en què el jugador no pot baixar mai tres fitxes o més. */
export const STRICT_RACK_FROM_VERSION = 2;

const idx = (t: NumberTile) => indexOfId(t.id);
const pairCode = (a: number, b: number) => [a, b].sort((x, y) => x - y).map(codeOfIndex).join('+');

export function verifyGame(game: ReferenceGame, solver: Solver, options: VerifyOptions = {}): GameCheck {
  const problems: string[] = [];
  const turns: TurnCheck[] = [];
  for (const k of HUMAN_STEPS) {
    const state = game.states[k];
    const boardMask = maskOfMelds(state.board);
    const rack = state.player.map(idx);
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
    if (options.strictRack) {
      const more = playableBeyondPair(solver, boardMask, rack);
      if (more) problems.push(`pas ${k + 1}: es poden baixar ${more.length} fitxes (${more.map(codeOfIndex).join('+')}) i només n'hi hauria d'haver dues`);
    }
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
  if (robotSteps !== STEP_ACTORS.filter((a) => a !== 'jugador').length) problems.push('falten intervencions dels robots');
  return { id: game.id, turns, robotSteps, robotSimpleAdds, problems };
}

/**
 * Un grup de tres fitxes o més del faristol que es podria baixar alhora (amb
 * la taula reorganitzada), o null si no n'hi ha cap. Es comprova cada mida
 * (de 3 fins al faristol sencer), perquè que no entrin tres fitxes no vol dir
 * que no n'hi puguin entrar quatre.
 */
export function playableBeyondPair(solver: Solver, boardMask: number, rack: readonly number[]): number[] | null {
  for (let size = 3; size <= rack.length; size++) {
    for (const subset of subsetsOf(rack, size)) {
      if (solver.canPartition(subset.reduce((m, i) => (m | bit(i)) >>> 0, boardMask))) return subset;
    }
  }
  return null;
}

function subsetsOf<T>(list: readonly T[], size: number): T[][] {
  if (size === 0) return [[]];
  if (list.length < size) return [];
  const [first, ...rest] = list;
  return [...subsetsOf(rest, size - 1).map((s) => [first, ...s]), ...subsetsOf(rest, size)];
}

/** La parella entra sencera en una sola combinació de la taula, i prou. */
export function onlyExtends(board: readonly Meld[], x: number, y: number): boolean {
  return board.some((meld) => isMeldMask((maskOfMelds([meld]) | bit(x) | bit(y)) >>> 0));
}

/*
 * El mateix problema amb els colors intercanviats o la numeració invertida
 * (v → 9 − v) té la mateixa forma canònica: la més petita de les 48
 * transformacions del repartiment inicial.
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
        maskOf(start.player.map(map)),
        start.botA.map(map).join(','),
        start.botB.map(map).join(','),
      ].join('|');
      if (best === null || key < best) best = key;
    }
  }
  return best!;
}
