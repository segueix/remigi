import { describe, expect, it } from 'vitest';
import { LEVELS, MILESTONE } from '../series/progress';
import levels from './levels';
import { begin, canBite, canFinish, decode, digests, encode, explore, isDone, MUSHROOM, replay, solve, step, wayTo, type Level, type State } from './puzzle';

const all = levels.map(decode);
const tilesOf = (level: Level) => level.cells.filter(tile => tile > 0);
/** Un tauler a partir d'un dibuix: un número és una fitxa, `.` és buida, `#` un bolet i `@` el cap. */
function draw(...rows: string[]): Level {
  const cells = rows.flatMap(row => row.trim().split(/\s+/)), cols = cells.length / rows.length;
  return { cols, start: cells.indexOf('@'), cells: cells.map(c => c === '#' ? MUSHROOM : Number(c) || 0) };
}

/** Si es pot acabar, mirant totes les passes sense cap drecera. */
function finishable(level: Level) {
  const queue: State[] = [begin(level)], seen = new Set([JSON.stringify(queue[0])]);
  for (const state of queue) {
    if (isDone(state)) return true;
    for (const to of [state.path[0] - level.cols, state.path[0] + 1, state.path[0] + level.cols, state.path[0] - 1]) {
      const next = step(level, state, to), key = JSON.stringify(next);
      if (next && !seen.has(key)) { seen.add(key); queue.push(next); }
    }
  }
  return false;
}

describe('RemiEruga', () => {
  it('només paeix tres fitxes que fan un grup o una escala per ordre', () => {
    expect(digests([4, 14, 24])).toBe(true);
    expect(digests([3, 4, 5])).toBe(true);
    expect(digests([5, 4, 3])).toBe(true);
    expect(digests([3, 5, 4])).toBe(false);
    expect(digests([9, 10, 11])).toBe(false);
    expect(digests([4, 14, 15])).toBe(false);
    expect(digests([4, 14])).toBe(false);
  });

  it('cada fitxa queda darrere el cap i, quan en paeix tres, el cos torna al seu lloc', () => {
    const level = draw('@ 28 1 2 3', '. . . . .');
    let state = begin(level);
    state = step(level, state, 1)!;
    expect(state).toMatchObject({ path: [1, 0], body: [28] });
    state = replay(level, [2, 3], state);
    expect(state).toMatchObject({ path: [3, 2, 1, 0], body: [2, 1, 28] });
    state = step(level, state, 4)!;
    expect(state).toMatchObject({ path: [4, 3], body: [28] });
    expect(state.left.every(tile => !tile)).toBe(true);
    expect(isDone(state)).toBe(false);
  });

  it('no pot sortir del tauler, passar pels bolets ni per sobre d’ella mateixa', () => {
    const level = draw('@ 1 .', '. 12 #', '. . .');
    const from = begin(level);
    for (const to of [-3, 4, 2, 8]) expect(step(level, from, to), 'casella ' + to).toBeNull();
    expect(step(level, replay(level, [1, 2]), 5)).toBeNull();
    // No es pot girar sobre la fitxa que porta, però sí que pot anar on era la cua.
    expect(step(level, step(level, from, 1)!, 0)).toBeNull();
    const ring = draw('@ 1', '. 12');
    const curled = replay(ring, [1, 3, 2]);
    expect(curled.path).toEqual([2, 3, 1]);
    expect(step(ring, curled, 3)).toBeNull();
    expect(step(ring, curled, 0)!.path).toEqual([0, 2, 3]);
    const long = draw('@ 1', '23 12');
    expect(step(long, replay(long, [1, 3, 2]), 0)!.path).toEqual([0, 2, 3, 1]);
    // De punta a punta d'una fila no s'hi passa.
    expect(step(draw('. @', '1 .'), begin(draw('. @', '1 .')), 2)).toBeNull();
  });

  it('va a les fitxes pel camí més curt sense menjar res més', () => {
    const level = draw('@ 1 5', '. # .', '. . .');
    expect(wayTo(level, begin(level), 1)).toEqual([1]);
    expect(wayTo(level, begin(level), 2)).toEqual([3, 6, 7, 8, 5, 2]);
    expect(wayTo(level, begin(level), 4)).toBeNull();
    expect(explore(level, begin(level)).bites.map(bite => bite.tile)).toEqual([1, 5]);
    expect(canBite(level, begin(level))).toBe(true);
  });

  it('sap quan les fitxes ja no es poden repartir', () => {
    expect(canFinish([], [])).toBe(true);
    expect(canFinish([], [1, 0, 3, 2])).toBe(true);
    expect(canFinish([], [1, 3, 2, 14])).toBe(false);
    // Amb l'1 a sobre del 2, l'escala només pot baixar cap a un 0 que no existeix.
    expect(canFinish([1, 2], [3])).toBe(false);
    expect(canFinish([2, 1], [3])).toBe(true);
    // Les del davant es poden acabar abans.
    expect(canFinish([14, 2, 1], [3, 24, 34])).toBe(true);
    expect(canFinish([14, 2, 1], [3, 24])).toBe(false);
  });

  it('la cerca encerta quan un tauler es pot acabar', () => {
    const small = [
      draw('@ 1 .', '. 2 .', '. 3 .'), draw('@ 1 3', '. # 2'), draw('1 # 2', '. @ .', '3 # .'),
      draw('4 14 @', '# 24 .', '1 2 3'), draw('4 14 @', '3 24 #', '1 2 .'), draw('@ 4 1 2', '# 14 24 3'), draw('1 4 2', '@ 14 3', '24 # .'),
    ];
    const answers = small.map(finishable);
    expect(new Set(answers).size).toBe(2);
    small.forEach((level, i) => {
      const { way } = solve(level, begin(level));
      expect(!!way, 'tauler ' + i).toBe(answers[i]);
      if (way) expect(isDone(replay(level, way))).toBe(true);
    });
  });

  it('té 140 nivells diferents, amb conjunts sencers i sense fitxes repetides', () => {
    expect(new Set(levels).size).toBe(LEVELS);
    all.forEach((level, i) => {
      const name = 'nivell ' + (i + 1), tiles = tilesOf(level);
      expect(encode(level), name).toBe(levels[i]);
      expect(level.cells.length % level.cols, name).toBe(0);
      expect(level.cells[level.start], name).toBe(0);
      expect(new Set(tiles).size, name).toBe(tiles.length);
      expect(tiles.every(tile => tile % 10 > 0 && tile < 40), name).toBe(true);
      expect(tiles.length % 3, name).toBe(0);
    });
  });

  it('tots els nivells es poden acabar i la pista no fa esperar', () => {
    all.forEach((level, i) => {
      const { way, states } = solve(level, begin(level));
      expect(way, 'nivell ' + (i + 1)).not.toBeNull();
      expect(isDone(replay(level, way!)), 'nivell ' + (i + 1)).toBe(true);
      expect(states, 'nivell ' + (i + 1)).toBeLessThan(25_000);
    });
  });

  it('els últims trams del mapa tenen més fitxes que els primers', () => {
    const sums = Array.from({ length: LEVELS / MILESTONE }, (_, s) =>
      all.slice(s * MILESTONE, (s + 1) * MILESTONE).reduce((sum, level) => sum + tilesOf(level).length, 0) / MILESTONE);
    expect(Math.max(...sums.slice(0, 3))).toBeLessThan(Math.min(...sums.slice(3)));
    expect(Math.max(...sums.slice(3, 10))).toBeLessThan(Math.min(...sums.slice(10)));
  });
});
