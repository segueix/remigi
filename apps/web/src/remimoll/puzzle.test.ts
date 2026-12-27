import { describe, expect, it } from 'vitest';
import { LEVELS, MILESTONE } from '../series/progress';
import levels from './levels';
import { begin, canFinish, decode, DOCK, encode, fits, isDone, keyOf, moves, replay, shipAt, solve, step, type Level, type State } from './puzzle';

const all = levels.map(decode);
const load = (tile: number, to: number) => ({ tile, to });

/** Si es pot acabar, provant tots els moviments sense cap drecera. */
function finishable(level: Level) {
  const queue: State[] = [begin(level)], seen = new Set([JSON.stringify(queue[0])]);
  for (const state of queue) {
    if (isDone(level, state)) return true;
    for (const tile of level.queue) for (const to of [DOCK, 0, 1, 2]) {
      const next = step(level, state, { tile, to }), key = JSON.stringify(next);
      if (next && !seen.has(key)) { seen.add(key); queue.push(next); }
    }
  }
  return false;
}

describe('RemiMoll', () => {
  it('un vaixell només accepta fitxes que encara poden fer un grup o una escala de la seva mida', () => {
    expect(fits(3, [], 1)).toBe(true);
    expect(fits(3, [4], 14)).toBe(true);
    expect(fits(3, [4, 14], 24)).toBe(true);
    // Les escales es poden carregar en qualsevol ordre.
    expect(fits(3, [3], 5)).toBe(true);
    expect(fits(3, [3, 5], 4)).toBe(true);
    expect(fits(3, [3, 5], 6)).toBe(false);
    expect(fits(3, [3], 6)).toBe(false);
    expect(fits(4, [3], 6)).toBe(true);
    expect(fits(4, [3], 7)).toBe(false);
    expect(fits(3, [4, 14], 5)).toBe(false);
    // Del 9 d'un color no es passa a l'1 del següent.
    expect(fits(3, [9], 11)).toBe(false);
    expect(fits(4, [4, 14, 24], 34)).toBe(true);
  });

  it('carrega la primera de la cua o una del moll, i un vaixell ple deixa lloc al següent', () => {
    const level: Level = { queue: [1, 25, 2, 3, 24, 26], ships: [3, 3], moorings: 1, berths: 1 };
    const start = begin(level);
    expect(step(level, start, load(25, 0))).toBeNull();
    expect(step(level, start, load(1, 1))).toBeNull();
    const one = step(level, start, load(1, 0))!;
    expect(step(level, one, load(25, 0))).toBeNull();
    const kept = step(level, one, load(25, DOCK))!;
    expect(kept).toMatchObject({ next: 2, dock: [25] });
    // El moll és ple, i el que hi ha no s'hi torna a posar.
    expect(step(level, kept, load(2, DOCK))).toBeNull();
    expect(step(level, kept, load(25, DOCK))).toBeNull();
    const sailed = replay(level, [load(2, 0), load(3, 0)], kept);
    expect(sailed.cargo).toEqual([[1, 2, 3], []]);
    expect([sailed.spots, shipAt(level, sailed, 0)]).toEqual([[0, 0], 1]);
    const end = replay(level, [load(25, 0), load(24, 0), load(26, 0)], sailed);
    expect(isDone(level, end)).toBe(true);
    expect(shipAt(level, end, 0)).toBe(-1);
    expect(isDone(level, sailed)).toBe(false);
  });

  it('ocupa el primer lloc lliure del moll i les altres no es mouen', () => {
    const level: Level = { queue: [1, 25, 38, 2, 3, 26, 27, 37, 39], ships: [3, 3, 3], moorings: 2, berths: 2 };
    const state = replay(level, [load(1, DOCK), load(25, DOCK), load(1, 0)]);
    expect(state.dock).toEqual([0, 25]);
    expect(step(level, state, load(38, DOCK))!.dock).toEqual([38, 25]);
  });

  it('dos vaixells iguals són el mateix moviment, i la situació no depèn de l’amarrador', () => {
    const level: Level = { queue: [1, 25, 2, 3, 24, 26], ships: [3, 3], moorings: 2, berths: 1 };
    expect(moves(level, begin(level))).toEqual([load(1, 0), load(1, DOCK)]);
    const left = replay(level, [load(1, 0), load(25, 1)]), right = replay(level, [load(1, 1), load(25, 0)]);
    expect(keyOf(level, left)).toBe(keyOf(level, right));
    expect(keyOf(level, left)).not.toBe(keyOf(level, replay(level, [load(1, 0), load(25, DOCK)])));
    // Un vaixell de quatre no és com un de tres.
    expect(moves({ ...level, ships: [3, 4] }, begin(level))).toHaveLength(3);
  });

  it('sap quan les fitxes ja no poden omplir els vaixells', () => {
    const level: Level = { queue: [4, 14, 24, 5, 6], ships: [3], moorings: 1, berths: 2 };
    expect(canFinish(level, begin(level))).toBe(false);
    const both: Level = { queue: [4, 14, 24, 34, 5, 6], ships: [3, 3], moorings: 2, berths: 0 };
    expect(canFinish(both, begin(both))).toBe(true);
    // El 4 blau és l'únic que pot anar amb el 5 i el 6.
    expect(canFinish(both, replay(both, [load(4, 0)]))).toBe(true);
    expect(canFinish(both, replay(both, [load(4, 0), load(14, 0)]))).toBe(false);
  });

  it('la cerca encerta quan una cua es pot acabar', () => {
    const small: Level[] = [
      { queue: [1, 25, 2, 24, 3, 26], ships: [3, 3], moorings: 1, berths: 2 },
      { queue: [1, 25, 2, 24, 3, 26], ships: [3, 3], moorings: 1, berths: 1 },
      { queue: [1, 25, 2, 24, 3, 26], ships: [3, 3], moorings: 2, berths: 0 },
      { queue: [4, 14, 24, 34, 5, 6], ships: [3, 3], moorings: 2, berths: 0 },
      { queue: [4, 14, 24, 5, 6, 34], ships: [3, 3], moorings: 1, berths: 1 },
      { queue: [4, 7, 14, 6, 24, 5, 34], ships: [4, 3], moorings: 1, berths: 2 },
      { queue: [4, 7, 14, 6, 24, 5, 34], ships: [3, 4], moorings: 1, berths: 1 },
    ];
    const answers = small.map(finishable);
    expect(new Set(answers).size).toBe(2);
    small.forEach((level, i) => {
      const { way } = solve(level, begin(level));
      expect(!!way, 'cua ' + i).toBe(answers[i]);
      if (way) expect(isDone(level, replay(level, way))).toBe(true);
    });
  });

  it('té 140 nivells diferents, sense fitxes repetides i amb una plaça per fitxa', () => {
    expect(new Set(levels).size).toBe(LEVELS);
    expect(all).toHaveLength(LEVELS);
    all.forEach((level, i) => {
      const name = 'nivell ' + (i + 1), { queue, ships, moorings, berths } = level;
      expect(encode(level), name).toBe(levels[i]);
      expect(new Set(queue).size, name).toBe(queue.length);
      expect(queue.every(tile => tile % 10 > 0 && tile < 40), name).toBe(true);
      expect(ships.every(size => size === 3 || size === 4), name).toBe(true);
      expect(ships.reduce((sum, size) => sum + size, 0), name).toBe(queue.length);
      // El que cap al dibuix del port.
      expect(queue.length, name).toBeLessThanOrEqual(21);
      expect(ships.length, name).toBeGreaterThan(moorings);
      expect(moorings === 2 || moorings === 3, name).toBe(true);
      expect(berths === 1 || berths === 2, name).toBe(true);
    });
  });

  it('tots els nivells es poden acabar i la pista no fa esperar', () => {
    all.forEach((level, i) => {
      const { way, states } = solve(level, begin(level));
      expect(way, 'nivell ' + (i + 1)).not.toBeNull();
      expect(isDone(level, replay(level, way!)), 'nivell ' + (i + 1)).toBe(true);
      expect(states, 'nivell ' + (i + 1)).toBeLessThan(5_000);
    });
  });

  it('els últims trams del mapa tenen més fitxes que els primers', () => {
    const sizes = Array.from({ length: LEVELS / MILESTONE }, (_, s) => all[s * MILESTONE].queue.length);
    expect(Math.max(...sizes.slice(0, 5))).toBeLessThan(Math.min(...sizes.slice(5)));
    expect(Math.max(...sizes.slice(5, 11))).toBeLessThan(Math.min(...sizes.slice(11)));
  });
});
