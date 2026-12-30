import { describe, expect, it } from 'vitest';
import { LEVELS, MILESTONE } from '../series/progress';
import levels from './levels';
import { canFinish, clashOf, creases, decode, encode, fold, isDone, isSet, keyOf, landing, moves, press, replay, solve, type Sheet } from './puzzle';

const all = levels.map(decode);
const count = (sheet: Sheet) => sheet.piles.flat().length;
/** Un full escrit fila per fila. El 0 és una casella en blanc. */
const page = (...rows: number[][]): Sheet => ({ cols: rows[0].length, rows: rows.length, piles: rows.flat().map(tile => tile ? [tile] : []) });

/** Si es pot acabar, provant tots els plecs sense cap drecera. */
function finishable(from: Sheet) {
  const queue = [from], seen = new Set([JSON.stringify(from)]);
  for (const sheet of queue) {
    if (sheet.piles.every(pile => !pile.length)) return true;
    for (const crease of creases(sheet)) {
      const next = fold(sheet, crease), key = JSON.stringify(next);
      if (next && !seen.has(key)) { seen.add(key); queue.push(next); }
    }
  }
  return false;
}

describe('RemiPlec', () => {
  it('una pila marxa si és just un grup o una escala, en qualsevol ordre', () => {
    expect(isSet([5, 25, 15])).toBe(true);
    expect(isSet([5, 25, 15, 35])).toBe(true);
    expect(isSet([3, 1, 2])).toBe(true);
    expect(isSet([])).toBe(false);
    expect(isSet([7])).toBe(false);
    expect(isSet([1, 2])).toBe(false);
    expect(isSet([1, 2, 4])).toBe(false);
    // Del 9 d'un color no es passa a l'1 del següent.
    expect(isSet([8, 9, 11])).toBe(false);
  });

  it('només comparteixen casella fitxes totes del mateix número o totes del mateix color', () => {
    expect(clashOf([])).toBeNull();
    expect(clashOf([1, 9, 4])).toBeNull();
    expect(clashOf([7, 37])).toBeNull();
    expect(clashOf([3, 14])).toEqual([3, 14]);
    // De dues en dues lligarien amb el 5 blau, però totes juntes no.
    expect(clashOf([5, 15, 6])).toEqual([15, 6]);
  });

  it('la part petita gira i cau damunt de la gran, com en un mirall', () => {
    const sheet = page([1, 2, 0, 0, 11], [0, 0, 3, 0, 0]);
    expect(press(sheet, 2)).toEqual({ cols: 3, rows: 2, piles: [[2], [1], [11], [3], [], []] });
    expect(press(sheet, 3)).toEqual({ cols: 3, rows: 2, piles: [[1], [2, 11], [], [], [], [3]] });
    expect(press(sheet, 4)).toEqual({ cols: 4, rows: 2, piles: [[1], [2], [], [11], [], [], [3], []] });
    expect(press(sheet, -1)).toEqual({ cols: 5, rows: 1, piles: [[1], [2], [3], [], [11]] });
    // El que queda i el que gira, en columnes.
    expect(landing(sheet, 2)).toMatchObject({ flap: [0, 2], shift: 2 });
    expect(landing(sheet, 3)).toMatchObject({ flap: [3, 5], shift: 0 });
    // Per la meitat, la segona part cau damunt de la primera.
    expect(landing(page([1, 2]), 1)).toMatchObject({ flap: [1, 2], shift: 0 });
  });

  it('només deixa plegar pel full, i si cap casella no barreja fitxes', () => {
    const sheet = page([1, 12, 3, 0], [0, 0, 0, 24]);
    expect(creases(sheet)).toEqual([1, 2, 3, -1]);
    // 1 blau i 2 vermell no; 2 vermell i 3 blau tampoc.
    expect(moves(sheet)).toEqual([3, -1]);
    for (const crease of [0, 4, -2, 1]) expect(fold(sheet, crease), 'ratlla ' + crease).toBeNull();
    // El full d'abans no canvia.
    expect(sheet.piles[0]).toEqual([1]);
  });

  it('fa marxar tots els conjunts que queden fets d’un sol plec', () => {
    const sheet: Sheet = { cols: 2, rows: 2, piles: [[1, 2], [3], [7], [17, 27]] };
    expect(fold(sheet, 1)).toEqual({ cols: 1, rows: 2, piles: [[], []] });
    expect(isDone(replay(sheet, [1]))).toBe(true);
    // El 3 blau amb l'1 i el 2 dels altres no.
    expect(isDone(sheet)).toBe(false);
  });

  it('sap quan les fitxes ja no es poden repartir', () => {
    expect(canFinish(page([1, 2, 3]))).toBe(true);
    expect(canFinish(page([1, 2, 13]))).toBe(false);
    // L'1 i el 5 blaus ja són junts, i al mig falta el 4.
    expect(canFinish({ cols: 4, rows: 1, piles: [[1, 5], [2], [3], []] })).toBe(false);
    expect(canFinish({ cols: 4, rows: 1, piles: [[1, 5], [2], [3], [4]] })).toBe(true);
    // Dues piles començades es poden ajuntar, però si no lliguen no.
    expect(canFinish({ cols: 2, rows: 1, piles: [[7, 17], [27, 37]] })).toBe(true);
    expect(canFinish({ cols: 2, rows: 1, piles: [[7, 17], [6, 8]] })).toBe(false);
  });

  it('la cerca encerta quan un full es pot acabar', () => {
    const small = [page([1, 2, 3]), page([1, 3, 2]), page([1, 0, 2, 3]), page([5, 15, 0], [0, 0, 25]), page([5, 0], [15, 25], [4, 3]), page([1, 11], [2, 12], [3, 13]), page([1, 2, 13], [3, 23, 33])];
    const answers = small.map(finishable);
    expect(new Set(answers).size).toBe(2);
    small.forEach((sheet, i) => {
      const { way } = solve(sheet);
      expect(!!way, 'full ' + i).toBe(answers[i]);
      if (way) expect(isDone(replay(sheet, way))).toBe(true);
    });
    // I també enmig d'una partida, amb sortida o sense.
    let good = 0, bad = 0;
    for (const level of all) for (const first of moves(level)) for (const second of moves(fold(level, first)!)) {
      const sheet = replay(level, [first, second]), possible = finishable(sheet);
      expect(!!solve(sheet).way, keyOf(sheet)).toBe(possible);
      if (possible) good++; else bad++;
    }
    expect(Math.min(good, bad)).toBeGreaterThan(200);
  });

  it('té 140 nivells diferents, sense fitxes repetides i amb les vores ocupades', () => {
    expect(new Set(levels).size).toBe(LEVELS);
    expect(all).toHaveLength(LEVELS);
    all.forEach((sheet, i) => {
      const name = 'nivell ' + (i + 1), tiles = sheet.piles.flat();
      expect(encode(sheet), name).toBe(levels[i]);
      expect(new Set(tiles).size, name).toBe(tiles.length);
      expect(tiles.every(tile => tile % 10 > 0 && tile < 40), name).toBe(true);
      expect(sheet.piles, name).toHaveLength(sheet.cols * sheet.rows);
      expect(sheet.cols >= 5 && sheet.cols <= 6 && sheet.rows >= 5 && sheet.rows <= 6, name).toBe(true);
      const used = sheet.piles.flatMap((pile, cell) => pile.length ? [cell] : []);
      for (const [axis, last] of [[(cell: number) => cell % sheet.cols, sheet.cols - 1], [(cell: number) => Math.floor(cell / sheet.cols), sheet.rows - 1]] as const) {
        expect(used.some(cell => axis(cell) === 0) && used.some(cell => axis(cell) === last), name).toBe(true);
      }
    });
  });

  it('tots els nivells es poden acabar i la pista no fa esperar', () => {
    all.forEach((sheet, i) => {
      const { way, states } = solve(sheet), name = 'nivell ' + (i + 1);
      expect(way, name).not.toBeNull();
      expect(isDone(replay(sheet, way!)), name).toBe(true);
      expect(way!.length, name).toBeGreaterThan(3);
      expect(moves(sheet).length, name).toBeGreaterThan(1);
      expect(states, name).toBeLessThan(1_000);
    });
  });

  it('cap nivell es resol fent sempre el plec més gros o el més petit', () => {
    for (const way of [1, -1]) all.forEach((sheet, i) => {
      let now = sheet;
      while (moves(now).length) {
        const after = moves(now).map(crease => fold(now, crease)!).filter(canFinish);
        if (!after.length) break;
        now = after.reduce((a, b) => way * b.cols * b.rows < way * a.cols * a.rows ? b : a);
      }
      expect(isDone(now), 'nivell ' + (i + 1)).toBe(false);
    });
  });

  it('els últims trams del mapa tenen més fitxes que els primers', () => {
    const sizes = Array.from({ length: LEVELS / MILESTONE }, (_, s) => count(all[s * MILESTONE]));
    expect(Math.max(...sizes.slice(0, 5))).toBeLessThan(Math.min(...sizes.slice(7)));
    expect(sizes[13]).toBe(Math.max(...sizes));
  });
});
