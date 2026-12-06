import { describe, expect, it } from 'vitest';
import type { NumberTile, TileColor } from '@remigi/core';
import {
  COLS,
  MAX_NUMBER,
  ROWS,
  applyGravity,
  countBonusLines,
  stepPoints,
  emptyGrid,
  fallInterval,
  pressureFactor,
  stackHeight,
  findMatches,
  findTile,
  isEscala,
  isTrio,
  landingRow,
  levelFor,
  randomTile,
  resolveAll,
  swapTiles,
  usefulSwap,
  type Grid,
} from './tretigis';

let n = 0;
const t = (color: TileColor, value: number): NumberTile => ({ id: `t${++n}`, kind: 'number', color, value });

/** Una graella petita de 4×4 amb fitxes posades a mà: `put(grid, fila, col, fitxa)`. */
function grid4(): Grid {
  return emptyGrid(4, 4);
}
function put(grid: Grid, row: number, col: number, tile: NumberTile): NumberTile {
  grid[row]![col] = tile;
  return tile;
}

describe('Tretigis: combinacions', () => {
  it('un trio és el mateix número en tres colors diferents', () => {
    expect(isTrio(t('red', 4), t('blue', 4), t('black', 4))).toBe(true);
    expect(isTrio(t('red', 4), t('red', 4), t('black', 4))).toBe(false);
    expect(isTrio(t('red', 4), t('blue', 5), t('black', 4))).toBe(false);
  });

  it('una escala són tres números seguits del mateix color, pujant o baixant', () => {
    expect(isEscala(t('red', 2), t('red', 3), t('red', 4))).toBe(true);
    expect(isEscala(t('blue', 6), t('blue', 5), t('blue', 4))).toBe(true);
    expect(isEscala(t('blue', 3), t('blue', 5), t('blue', 4))).toBe(false);
    expect(isEscala(t('blue', 3), t('red', 4), t('blue', 5))).toBe(false);
  });

  it('troba combinacions en horitzontal i en vertical', () => {
    const g = grid4();
    put(g, 3, 0, t('red', 1));
    put(g, 3, 1, t('blue', 1));
    put(g, 3, 2, t('orange', 1));
    put(g, 1, 3, t('black', 5));
    put(g, 2, 3, t('black', 4));
    put(g, 3, 3, t('black', 3));
    const found = findMatches(g).map(({ row, col }) => `${row},${col}`).sort();
    expect(found).toEqual(['1,3', '2,3', '3,0', '3,1', '3,2', '3,3']);
  });

  it('una escala de quatre o un trio de quatre colors desapareix sencer', () => {
    const g = grid4();
    put(g, 3, 0, t('red', 3));
    put(g, 3, 1, t('blue', 3));
    put(g, 3, 2, t('orange', 3));
    put(g, 3, 3, t('black', 3));
    put(g, 0, 0, t('blue', 1));
    put(g, 1, 0, t('blue', 2));
    put(g, 2, 0, t('blue', 3));
    expect(findMatches(g)).toHaveLength(7);
  });

  it('no compta tres fitxes iguals ni línies amb forats', () => {
    const g = grid4();
    put(g, 3, 0, t('red', 2));
    put(g, 3, 1, t('red', 2));
    put(g, 3, 2, t('red', 2));
    put(g, 2, 0, t('red', 1));
    put(g, 0, 0, t('red', 3));
    expect(findMatches(g)).toEqual([]);
  });
});

describe('Tretigis: línies de quatre', () => {
  it('el trio dels quatre colors i l’escala de quatre donen bonificació; un trio normal, no', () => {
    const g = grid4();
    put(g, 3, 0, t('red', 3));
    put(g, 3, 1, t('blue', 3));
    put(g, 3, 2, t('orange', 3));
    put(g, 3, 3, t('black', 3));
    put(g, 0, 0, t('blue', 6));
    put(g, 1, 0, t('blue', 5));
    put(g, 2, 0, t('blue', 4));
    expect(countBonusLines(g)).toBe(1);
    g[3]![0] = t('blue', 3);
    expect(countBonusLines(g)).toBe(1); // ara l'escala 6-5-4-3 en vertical, i a baix ja no hi ha quatre colors
    g[0]![0] = t('red', 6);
    expect(countBonusLines(g)).toBe(0);
  });

  it('cada línia de quatre val 50 punts més, també multiplicats per la cadena', () => {
    expect(stepPoints(4, 1, 1)).toBe(90);
    expect(stepPoints(4, 2, 1)).toBe(180);
    expect(resolveAll((() => {
      const g = grid4();
      put(g, 3, 0, t('red', 2));
      put(g, 3, 1, t('blue', 2));
      put(g, 3, 2, t('orange', 2));
      put(g, 3, 3, t('black', 2));
      return g;
    })())[0]!.points).toBe(90);
  });
});

describe('Tretigis: moviments', () => {
  it('la gravetat fa caure les fitxes fins al fons', () => {
    const g = grid4();
    const a = put(g, 0, 1, t('red', 1));
    const b = put(g, 2, 1, t('red', 2));
    const after = applyGravity(g);
    expect(after[3]![1]).toBe(b);
    expect(after[2]![1]).toBe(a);
    expect(after[0]![1]).toBeNull();
  });

  it('intercanvia només amb la casella del costat', () => {
    const g = grid4();
    const a = put(g, 3, 0, t('red', 1));
    const b = put(g, 3, 1, t('blue', 2));
    const swapped = swapTiles(g, { row: 3, col: 0 }, { row: 3, col: 1 })!;
    expect(swapped[3]![0]).toBe(b);
    expect(swapped[3]![1]).toBe(a);
    expect(swapTiles(g, { row: 3, col: 0 }, { row: 3, col: 2 })).toBeNull();
    expect(swapTiles(g, { row: 3, col: 0 }, { row: 2, col: 1 })).toBeNull();
    expect(swapTiles(g, { row: 2, col: 0 }, { row: 3, col: 0 })).toBeNull();
    expect(swapTiles(g, { row: 3, col: 0 }, { row: 3, col: -1 })).toBeNull();
  });

  it('si la casella del costat és buida, la fitxa hi passa i cau', () => {
    const g = grid4();
    put(g, 3, 0, t('red', 1));
    const top = put(g, 2, 0, t('blue', 2));
    const moved = swapTiles(g, { row: 2, col: 0 }, { row: 2, col: 1 })!;
    expect(findTile(moved, top.id)).toEqual({ row: 3, col: 1 });
  });

  it('pujar una fitxa a una casella buida no és cap moviment; pujar-la canviant-la amb la de dalt, sí', () => {
    const g = grid4();
    const low = put(g, 3, 0, t('red', 1));
    const high = put(g, 2, 0, t('blue', 2));
    expect(usefulSwap(g, { row: 2, col: 0 }, { row: 1, col: 0 })).toBeNull();
    const up = usefulSwap(g, { row: 3, col: 0 }, { row: 2, col: 0 })!;
    expect(findTile(up, low.id)).toEqual({ row: 2, col: 0 });
    expect(findTile(up, high.id)).toEqual({ row: 3, col: 0 });
    // Cap a la dreta, a una casella buida, sí que es mou (i cau).
    expect(usefulSwap(g, { row: 2, col: 0 }, { row: 2, col: 1 })).not.toBeNull();
  });

  it('la fitxa que cau s’atura damunt de la primera que troba', () => {
    const g = grid4();
    put(g, 2, 2, t('red', 1));
    expect(landingRow(g, 2)).toBe(1);
    expect(landingRow(g, 0)).toBe(3);
  });

  it('les combinacions es treuen en cadena i cada pas val més', () => {
    const g = grid4();
    // A baix, un trio; quan desapareix, les de dalt cauen i fan una escala.
    put(g, 3, 0, t('red', 5));
    put(g, 3, 1, t('blue', 5));
    put(g, 3, 2, t('black', 5));
    put(g, 3, 3, t('blue', 1));
    put(g, 2, 0, t('orange', 1));
    put(g, 2, 1, t('orange', 2));
    put(g, 1, 2, t('orange', 3));
    const steps = resolveAll(g);
    expect(steps.length).toBe(2);
    expect(steps[0]!.points).toBe(30);
    expect(steps[1]!.points).toBe(60);
    const last = steps.at(-1)!.grid;
    expect(findMatches(last)).toEqual([]);
  });
});

describe('Tretigis: fitxes i ritme', () => {
  it('les fitxes van de l’1 a MAX_NUMBER', () => {
    const values = new Set(Array.from({ length: 400 }, () => randomTile().value));
    expect(Math.min(...values)).toBe(1);
    expect(Math.max(...values)).toBe(MAX_NUMBER);
  });

  it('la graella és de 6×10 i el nivell puja cada 15 fitxes eliminades', () => {
    expect(COLS).toBe(6);
    expect(ROWS).toBe(10);
    expect(levelFor(0)).toBe(1);
    expect(levelFor(15)).toBe(2);
  });

  it('el ritme s’accelera a poc a poc i cada cop menys', () => {
    expect(fallInterval(0)).toBe(1000);
    const values = [0, 15, 30, 60, 90, 150, 250, 1000].map((n) => fallInterval(n));
    // Sempre més ràpid, sense passar mai del mínim...
    for (let i = 1; i < values.length; i++) expect(values[i]!).toBeLessThan(values[i - 1]!);
    expect(values.at(-1)!).toBeGreaterThanOrEqual(300);
    // ...i cada 15 fitxes, el canvi és més petit que l'anterior (cap salt brusc).
    const step = (n: number) => fallInterval(n) - fallInterval(n + 15);
    expect(step(0)).toBeLessThan(120);
    expect(step(60)).toBeLessThan(step(0));
    expect(step(150)).toBeLessThan(step(60));
  });

  it('quan la pila passa de mitja graella, el ritme s’alenteix fins a un 60 %', () => {
    const g = emptyGrid();
    expect(stackHeight(g)).toBe(0);
    g[ROWS - 1]![0] = randomTile();
    g[3]![2] = randomTile();
    expect(stackHeight(g)).toBe(ROWS - 3);
    expect(pressureFactor(5)).toBe(1);
    expect(pressureFactor(10)).toBeCloseTo(1.6);
    expect(fallInterval(90, 4)).toBe(fallInterval(90));
    expect(fallInterval(90, 8)).toBeGreaterThan(fallInterval(90, 6));
    expect(Math.abs(fallInterval(90, 10) - fallInterval(90) * 1.6)).toBeLessThanOrEqual(1);
  });
});
