import { applyMove, createEngine, createGame, isValidMeld, type Meld, type Tile, type TileColor } from '@remigi/core';
import { describe, expect, test } from 'vitest';
import { playMarks, rackDuring, revealSteps, turnTiming } from './director';

const COLORS: Record<string, TileColor> = { r: 'red', b: 'blue', k: 'black', o: 'orange' };
function t(code: string): Tile {
  const color = COLORS[code[0]];
  const value = Number(code.slice(1, -1));
  return { id: `${color}-${value}-${code.slice(-1)}`, kind: 'number', color, value };
}
const meld = (codes: string): Meld => codes.split(' ').map(t);
const ids = (board: Meld[]) => board.map((m) => m.map((tile) => tile.id).join(',')).sort();

describe('la jugada, pas a pas', () => {
  test('les jugades noves apareixen d’una en una i l’última taula és la definitiva', () => {
    const before = [meld('r1a r2a r3a')];
    const after = [meld('r1a r2a r3a'), meld('b5a b6a b7a'), meld('k9a o9a b9a')];
    const steps = revealSteps(before, after);
    expect(steps).toHaveLength(2);
    expect(ids(steps[0])).toEqual(ids([meld('r1a r2a r3a'), meld('b5a b6a b7a')]));
    expect(steps[1]).toEqual(after);
  });

  test('en una reordenació, les fitxes que encara no s’han mogut es queden a la seva jugada', () => {
    const before = [meld('r3a r4a r5a r6a')];
    const after = [meld('r3a r4a r5a'), meld('r6a b6a k6a')];
    const steps = revealSteps(before, after);
    expect(steps).toHaveLength(2);
    // Primer pas: la primera jugada nova, i el 6 vermell encara a part.
    expect(ids(steps[0])).toEqual(ids([meld('r3a r4a r5a'), meld('r6a')]));
    expect(steps[1]).toEqual(after);
    // Cap fitxa no surt mai repetida.
    for (const board of steps) {
      const all = board.flat().map((tile) => tile.id);
      expect(new Set(all).size).toBe(all.length);
    }
  });

  test('allargar una jugada és un sol pas', () => {
    const steps = revealSteps([meld('r1a r2a r3a')], [meld('r1a r2a r3a r4a')]);
    expect(steps).toEqual([[meld('r1a r2a r3a r4a')]]);
  });

  test('en una partida sencera, cada pas acaba a la taula bona i el faristol només perd el que baixa', () => {
    const engine = createEngine({ seed: 4 });
    let state = createGame({
      seed: 4,
      players: ['A', 'B', 'C'].map((name) => ({ name, kind: 'ai' as const, aiLevel: 'expert' })),
    });
    let plays = 0;
    while (state.status === 'playing' && state.turn < 300) {
      const next = applyMove(state, engine.play(state).move);
      if (next.board !== state.board && JSON.stringify(next.board) !== JSON.stringify(state.board)) {
        plays += 1;
        const steps = revealSteps(state.board, next.board);
        expect(steps[steps.length - 1].every(isValidMeld)).toBe(true);
        expect(steps[steps.length - 1]).toEqual(next.board);
        const rack = state.players[state.currentPlayer].rack;
        for (const board of steps) {
          const left = rackDuring(rack, board);
          expect(left.length + board.flat().length).toBe(rack.length + state.board.flat().length);
        }
        const marks = playMarks(state, next.board);
        expect([...marks.values()].filter((m) => m === 'played')).toHaveLength(
          rack.length - next.players[state.currentPlayer].rack.length,
        );
      }
      state = next;
    }
    expect(plays).toBeGreaterThan(5);
  });
});

describe('ritme', () => {
  test('sense jugada és més ràpid que amb jugada, i el mode ràpid escurça tot', () => {
    const normal = turnTiming(1);
    const fast = turnTiming(2);
    expect(normal.sortNumbers + normal.sortColors + normal.drawn).toBeLessThan(normal.prepare + normal.reveal + normal.hold);
    for (const key of Object.keys(normal) as (keyof typeof normal)[]) expect(fast[key]).toBeLessThan(normal[key]);
  });
});
