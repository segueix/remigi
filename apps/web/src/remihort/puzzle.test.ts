import { describe, expect, it } from 'vitest';
import { LEVELS, MILESTONE } from '../series/progress';
import levels from './levels';
import { canFinish, canSow, decode, encode, isDone, isRipe, keyOf, moves, replay, scatter, solve, sow, type Beds } from './puzzle';

const all = levels.map(decode);

/** Si es pot acabar, provant totes les sembrades sense cap drecera. */
function finishable(from: Beds) {
  const queue = [from], seen = new Set([JSON.stringify(from)]);
  for (const beds of queue) {
    if (beds.every(bed => !bed.length)) return true;
    beds.forEach((_, at) => {
      const next = sow(beds, at), key = JSON.stringify(next);
      if (next && !seen.has(key)) { seen.add(key); queue.push(next); }
    });
  }
  return false;
}

describe('RemiHort', () => {
  it('un solc s’ha de collir si totes les fitxes fan un grup o una escala, en qualsevol ordre', () => {
    expect(isRipe([5, 25, 15])).toBe(true);
    expect(isRipe([3, 1, 2])).toBe(true);
    expect(isRipe([1, 2, 4, 5, 3])).toBe(true);
    expect(isRipe([1, 2])).toBe(false);
    expect(isRipe([])).toBe(false);
    expect(isRipe([1, 2, 4])).toBe(false);
    // Amb una fitxa de més ja no val.
    expect(isRipe([5, 25, 15, 6])).toBe(false);
    // Del 9 d'un color no es passa a l'1 del següent.
    expect(isRipe([8, 9, 11])).toBe(false);
  });

  it('sembra de baix a dalt, una fitxa a cada solc de la dreta', () => {
    const beds: Beds = [[], [1, 25, 38], [7], [], [19], []];
    expect(scatter(beds, 1)).toEqual([[], [], [7, 1], [25], [19, 38], []]);
    expect(sow(beds, 1)).toEqual([[], [], [7, 1], [25], [19, 38], []]);
    // Els solcs d'abans no canvien.
    expect(beds[1]).toEqual([1, 25, 38]);
  });

  it('només deixa sembrar si a la dreta hi ha un solc per a cada fitxa', () => {
    const beds: Beds = [[1, 12, 23], [4, 25], [6, 38], [9]];
    expect(moves(beds)).toEqual([0, 1]);
    expect([canSow(beds, 2), canSow(beds, 3), canSow(beds, 9), canSow([[], [1], []], 0)]).toEqual([false, false, false, false]);
    expect(sow(beds, 2)).toBeNull();
  });

  it('cull tots els solcs que queden fets d’una sola sembrada', () => {
    const beds: Beds = [[3, 24], [1, 2], [4, 14], [35]];
    expect(sow(beds, 0)).toEqual([[], [], [], [35]]);
    expect(isDone(sow(beds, 0)!)).toBe(false);
    expect(isDone(replay([[3, 24], [1, 2], [4, 14]], [0]))).toBe(true);
  });

  it('sap quan les fitxes ja no es poden repartir', () => {
    // El 5 i el 14 són a l'últim solc i no es mouran més: no poden sortir junts.
    expect(canFinish([[4, 24], [], [6, 7], [5, 14]])).toBe(false);
    expect(canFinish([[4, 24], [], [], [14]])).toBe(true);
    expect(canFinish([[4], [24], [14, 7], [], []])).toBe(false);
    // Un grup marxa quan en té tres, i la quarta quedaria sola.
    expect(canFinish([[4], [24], [14, 34], [], []])).toBe(false);
  });

  it('la cerca encerta quan un hort es pot acabar', () => {
    const small: Beds[] = [
      [[1, 2], [3], [], []], [[1], [2], [3], []], [[2, 1], [], [3]], [[1, 4], [2, 14], [3, 24], []],
      [[4, 1], [14, 2], [24, 3], [], []], [[1], [], [2, 3]], [[1, 14], [24], [3, 2], [4], []], [[3, 14, 1], [], [2], [24], [4], []],
    ];
    const answers = small.map(finishable);
    expect(new Set(answers).size).toBe(2);
    small.forEach((beds, i) => {
      const { way } = solve(beds);
      expect(!!way, 'hort ' + i).toBe(answers[i]);
      if (way) expect(isDone(replay(beds, way))).toBe(true);
    });
    // I també enmig d'una partida, amb sortida o sense.
    let good = 0, bad = 0;
    for (const level of all.slice(0, 40)) for (const first of moves(level)) for (const second of moves(sow(level, first)!)) {
      const beds = replay(level, [first, second]), possible = finishable(beds);
      expect(!!solve(beds).way, keyOf(beds)).toBe(possible);
      if (possible) good++; else bad++;
    }
    expect(Math.min(good, bad)).toBeGreaterThan(20);
  });

  it('té 140 nivells diferents, sense fitxes repetides i sense cap solc ja fet', () => {
    expect(new Set(levels).size).toBe(LEVELS);
    expect(all).toHaveLength(LEVELS);
    all.forEach((beds, i) => {
      const name = 'nivell ' + (i + 1), tiles = beds.flat();
      expect(encode(beds), name).toBe(levels[i]);
      expect(new Set(tiles).size, name).toBe(tiles.length);
      expect(tiles.every(tile => tile % 10 > 0 && tile < 40), name).toBe(true);
      expect(beds.some(isRipe), name).toBe(false);
      // El que cap al dibuix de l'hort i de la caixa.
      expect(beds.length >= 6 && beds.length <= 8, name).toBe(true);
      expect(Math.max(...beds.map(bed => bed.length)), name).toBeLessThanOrEqual(4);
      expect(tiles.length, name).toBeLessThanOrEqual(19);
    });
  });

  it('tots els nivells es poden acabar i la pista no fa esperar', () => {
    all.forEach((beds, i) => {
      const { way, states } = solve(beds), name = 'nivell ' + (i + 1);
      expect(way, name).not.toBeNull();
      expect(isDone(replay(beds, way!)), name).toBe(true);
      expect(way!.length, name).toBeLessThanOrEqual(28);
      expect(states, name).toBeLessThan(5_000);
    });
  });

  it('cap nivell es resol sembrant sempre el primer solc o sempre l’últim', () => {
    for (const pick of [0, -1]) all.forEach((beds, i) => {
      let now = beds;
      while (moves(now).length) now = sow(now, moves(now).at(pick)!)!;
      expect(isDone(now), 'nivell ' + (i + 1)).toBe(false);
    });
  });

  it('els últims trams del mapa tenen més fitxes que els primers', () => {
    const sizes = Array.from({ length: LEVELS / MILESTONE }, (_, s) => all[s * MILESTONE].flat().length);
    expect(Math.max(...sizes.slice(0, 2))).toBeLessThan(Math.min(...sizes.slice(6)));
    expect(sizes[13]).toBe(Math.max(...sizes));
  });
});
