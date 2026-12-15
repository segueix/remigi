import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  POINTS,
  SIZE,
  canHammer,
  fullMask,
  removedValue,
  renewTiles,
  scoringMoves,
  clearSet,
  createRng,
  emptyGrid,
  findMatches,
  freeSwap,
  freeSwapTargets,
  hammer,
  isEscala,
  isTrio,
  playMove,
  type Grid,
  type Piece,
} from './remicrack';
import { CHRISTMAS_ELEMENTS, ELEMENTS, placeElements, withSeason } from './elements';
import { createLevelBoard, levelLayout } from './nivells';
import { emptyCells } from './remicrack';
import {
  LEVELS_AT_START,
  LEVELS_PER_DAY,
  DAYS_KEY,
  START_HELPS,
  dailyGift,
  daysBetween,
  gainHelp,
  markSeen,
  openLevels,
  parseGame,
  readHelps,
  readSeen,
  resetAll,
  spendHelp,
} from './desat';

let n = 0;
const t = (color: 'red' | 'blue' | 'black' | 'orange', value: number): Piece => ({ id: `t${++n}`, kind: 'tile', color, value });
const bulb = (color: 'red' | 'blue' | 'black' | 'orange'): Piece => ({ id: `b${++n}`, kind: 'tile', color, value: 1, special: 'bombeta' });
const star = (): Piece => ({ id: `s${++n}`, kind: 'estrella' });

/** Un tauler ple sense cap combinació. */
function quietGrid(): Grid {
  const g = emptyGrid();
  const colors = ['red', 'blue', 'black', 'orange'] as const;
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) g[r]![c] = t(colors[(r + c) % 4]!, ((r * 2 + c * 3) % 2) * 3 + 1 + ((r + c) % 2 === 0 ? 0 : 1));
  return g;
}

describe('la bombeta de l’arbre', () => {
  it('respecta el rang del nivell en escales ascendents i descendents', () => {
    const limited = { ...bulb('red'), wildMax: 3 } as Piece;
    expect(isEscala([t('red', 2), t('red', 3), limited])).toBe(false);
    expect(isEscala([limited, t('red', 3), t('red', 2)])).toBe(false);
    expect(isEscala([t('red', 1), t('red', 2), limited])).toBe(true);
    expect(isEscala([t('red', 3), limited, t('red', 1)])).toBe(true);
    expect(isEscala([t('red', 2), t('red', 3), { ...limited, wildMax: 4 } as Piece])).toBe(true);
  });
  it('fa de qualsevol número del seu color en una escala', () => {
    expect(isEscala([t('red', 3), bulb('red'), t('red', 5)])).toBe(true);
    expect(isEscala([bulb('blue'), t('blue', 2), t('blue', 3)])).toBe(true);
    expect(isEscala([t('red', 3), bulb('blue'), t('red', 5)])).toBe(false);
  });

  it('fa de qualsevol número en un trio, però només amb el seu color', () => {
    expect(isTrio([t('red', 4), bulb('blue'), t('black', 4)])).toBe(true);
    expect(isTrio([t('red', 4), bulb('red'), t('black', 4)])).toBe(false);
    expect(isTrio([t('red', 4), bulb('orange'), t('black', 5)])).toBe(false);
  });

  const row4 = (g: Grid) => findMatches(g).filter((m) => m.dir === 'row' && m.cells[0]!.row === 4);
  const has = (set: { removed: { row: number; col: number }[] }, row: number, col: number) =>
    set.removed.some((p) => p.row === row && p.col === col);

  it('esclata quan és en un trio i trenca totes les peces del voltant', () => {
    const g = quietGrid();
    g[4]![0] = t('red', 4);
    g[4]![1] = bulb('blue');
    g[4]![2] = t('black', 4);
    expect(has(clearSet(quietGrid(), []), 3, 1)).toBe(false);
    const set = clearSet(g, row4(g));
    expect(set.bulbs).toEqual([{ pos: { row: 4, col: 1 }, color: 'blue' }]);
    expect(set.events).toContain('bombeta');
    for (const [r, c] of [[3, 0], [3, 1], [3, 2], [5, 0], [5, 1], [5, 2]] as const) expect(has(set, r, c)).toBe(true);
    expect(has(set, 3, 3)).toBe(false);
  });

  it('esclata quan la toca un raig, i les bombetes veïnes esclaten en cadena', () => {
    const g = quietGrid();
    g[4]![0] = t('red', 3);
    g[4]![1] = t('blue', 3);
    g[4]![2] = t('black', 3);
    g[4]![6] = bulb('orange');
    g[5]![7] = bulb('red');
    const set = clearSet(g, row4(g));
    expect(set.bulbs.map((b) => b.color)).toEqual(['orange', 'red']);
    // La de la línia trenca el voltant; la veïna, el seu.
    expect(has(set, 3, 5)).toBe(true);
    expect(has(set, 6, 6)).toBe(true);
    expect(has(set, 6, 8)).toBe(true);
    expect(has(set, 7, 7)).toBe(false);
  });

  it('amb gel no esclata: només perd la protecció', () => {
    const g = quietGrid();
    g[4]![0] = t('red', 3);
    g[4]![1] = t('blue', 3);
    g[4]![2] = t('black', 3);
    g[4]![6] = { ...(bulb('orange') as object), guard: 'gel' } as Piece;
    const set = clearSet(g, row4(g));
    expect(set.bulbs).toEqual([]);
    expect(has(set, 3, 6)).toBe(false);
  });

  it('en una partida, el pas porta les bombetes que han esclatat', () => {
    const g = quietGrid();
    g[4]![0] = t('red', 3);
    g[4]![1] = t('blue', 3);
    g[5]![2] = t('black', 3);
    g[4]![6] = bulb('orange');
    const result = playMove(g, { row: 4, col: 2 }, { row: 5, col: 2 }, createRng(9), { help: 0 });
    expect(result.used).toBe(true);
    expect(result.steps[0]!.bulbs?.[0]?.color).toBe('orange');
  });
});

describe('l’estrella de Nadal', () => {
  it('un raig que hi passa fa esclatar tot el tauler', () => {
    const g = quietGrid();
    g[0]![0] = t('red', 3);
    g[0]![1] = t('blue', 3);
    g[0]![2] = t('black', 3);
    g[0]![5] = star();
    const matches = findMatches(g).filter((m) => m.dir === 'row' && m.cells[0]!.row === 0);
    expect(matches.length).toBeGreaterThan(0);
    const set = clearSet(g, matches);
    expect(set.star).toEqual({ row: 0, col: 5 });
    expect(set.events).toContain('estrella');
    // Totes les peces del tauler.
    const pieces = g.flat().filter(Boolean).length;
    expect(set.removed.length).toBe(pieces);
  });

  it('no combina i no s’activa si no hi passa cap raig', () => {
    const g = quietGrid();
    g[0]![0] = t('red', 3);
    g[0]![1] = t('blue', 3);
    g[0]![2] = t('black', 3);
    g[3]![4] = star();
    const set = clearSet(g, findMatches(g).filter((m) => m.dir === 'row' && m.cells[0]!.row === 0));
    expect(set.star).toBeNull();
    expect(set.removed.some((p) => p.row === 3 && p.col === 4)).toBe(false);
    expect(isTrio([star(), t('red', 2), t('blue', 2)])).toBe(false);
  });

  it('una bomba al costat no la desperta (només un raig)', () => {
    const g = quietGrid();
    g[4]![0] = { ...(t('red', 3) as object), special: 'bomba' } as Piece;
    g[4]![1] = t('blue', 3);
    g[4]![2] = t('black', 3);
    g[5]![1] = star();
    const set = clearSet(g, findMatches(g).filter((m) => m.dir === 'row' && m.cells[0]!.row === 4));
    expect(set.star).toBeNull();
    expect(set.removed.some((p) => p.row === 5 && p.col === 1)).toBe(false);
  });

  it('en una partida, la jugada que la toca buida el tauler i dona molts punts', () => {
    const g = quietGrid();
    g[0]![0] = t('red', 3);
    g[0]![1] = t('blue', 3);
    g[1]![2] = t('black', 3);
    g[0]![2] = t('orange', 6);
    g[0]![6] = star();
    const result = playMove(g, { row: 0, col: 2 }, { row: 1, col: 2 }, createRng(9), { help: 0 });
    expect(result.used).toBe(true);
    expect(result.steps[0]!.star).toEqual({ row: 0, col: 6 });
    expect(result.steps[0]!.removed.length).toBe(SIZE * SIZE);
    // Cap estrella nova: només n'hi ha una per partida.
    expect(result.grid.flat().some((p) => p?.kind === 'estrella')).toBe(false);
  });

  it('les fitxes que esborra valen ×50, tot sumat, a més dels punts de la jugada', () => {
    const g = quietGrid();
    g[0]![0] = t('red', 3);
    g[0]![1] = t('blue', 3);
    g[1]![2] = t('black', 3);
    g[0]![2] = t('orange', 6);
    g[0]![6] = star();
    const before = playMove(g, { row: 0, col: 2 }, { row: 1, col: 2 }, createRng(9), { help: 0 });
    const step = before.steps[0]!;
    // El valor de les fitxes del tauler just abans d'esclatar (amb l'intercanvi fet).
    const swappedGrid = g.map((row) => [...row]);
    [swappedGrid[0]![2], swappedGrid[1]![2]] = [swappedGrid[1]![2]!, swappedGrid[0]![2]!];
    const value = removedValue(swappedGrid, step.removed);
    expect(value).toBeGreaterThan(SIZE * SIZE);
    expect(step.points).toBeGreaterThanOrEqual(POINTS.starValue * value);
    expect(step.label).toContain(`+${POINTS.starValue * value}`);
  });

  it('el valor de les fitxes: el número, el de sota la neu i el gel, i la cara dels daus', () => {
    const g = emptyGrid();
    g[0]![0] = t('red', 4);
    g[0]![1] = { id: 'n', kind: 'neu', under: t('blue', 2) } as Piece;
    g[0]![2] = { id: 'd', kind: 'die', face: 5 } as Piece;
    g[0]![3] = { id: 'x', kind: 'bloc' };
    expect(removedValue(g, [0, 1, 2, 3].map((col) => ({ row: 0, col })))).toBe(11);
  });
});

describe('ajudes', () => {
  it('l’intercanvi lliure: les caselles amb què es pot canviar una fitxa són les veïnes que es poden moure', () => {
    const g = quietGrid();
    g[3]![4] = { ...t('red', 2), guard: 'gel' } as Piece;
    g[4]![3] = { id: 'x', kind: 'bloc' };
    const targets = freeSwapTargets(g, { row: 4, col: 4 }, fullMask()).map((p) => `${p.row},${p.col}`).sort();
    expect(targets).toEqual(['4,5', '5,4']);
    // A la vora, només les que hi ha; una peça que no es pot moure no en té cap.
    expect(freeSwapTargets(g, { row: 0, col: 0 }).length).toBe(2);
    expect(freeSwapTargets(g, { row: 4, col: 3 })).toEqual([]);
  });

  it('«Fitxes noves» torna a sortejar les fitxes normals i deixa el gel, les especials, els daus i els obstacles', () => {
    const g = quietGrid();
    g[2]![2] = { ...t('red', 2), guard: 'gel' } as Piece;
    g[3]![3] = bulb('blue');
    g[4]![4] = { id: 'd', kind: 'die', face: 3 } as Piece;
    g[5]![5] = { id: 'x', kind: 'bloc' };
    g[6]![6] = { id: 'n', kind: 'neu', under: t('black', 1) } as Piece;
    const next = renewTiles(g, createRng(4), { help: 0, numbers: 5, mask: fullMask() })!;
    expect(next).not.toBeNull();
    for (const [r, c] of [[2, 2], [3, 3], [4, 4], [5, 5], [6, 6]] as const) expect(next[r]![c]).toEqual(g[r]![c]);
    expect(findMatches(next)).toEqual([]);
    expect(scoringMoves(next).length).toBeGreaterThan(0);
    const changed = next.flat().filter((p, i) => p?.id !== g.flat()[i]?.id).length;
    expect(changed).toBe(SIZE * SIZE - 5);
    for (const p of next.flat()) if (p?.kind === 'tile' && !p.special) expect(p.value).toBeLessThanOrEqual(5);
  });

  it('el martell treu una peça sense gastar moviment i les de sobre cauen', () => {
    const g = quietGrid();
    const above = g[2]![3]!;
    const result = hammer(g, { row: 3, col: 3 }, createRng(1), { help: 0 });
    expect(result.used).toBe(true);
    expect(result.steps[0]!.label).toBe('Fitxa fora!');
    expect(result.steps[0]!.events).toContain('martell');
    expect(result.steps[0]!.grid[3]![3]!.id).toBe(above.id);
  });

  it('el martell no pica el gerro, la clau, el cadenat ni l’estrella', () => {
    for (const kind of ['gerro', 'clau', 'cadenat', 'estrella'] as const) expect(canHammer({ id: 'x', kind })).toBe(false);
    expect(canHammer({ id: 'x', kind: 'bloc' })).toBe(true);
    const g = quietGrid();
    g[4]![4] = star();
    expect(hammer(g, { row: 4, col: 4 }, createRng(1), { help: 0 }).used).toBe(false);
  });

  it('el martell treu sencera una fitxa amb gel o cadena', () => {
    const g = quietGrid();
    g[5]![5] = { ...(g[5]![5] as object), guard: 'cadena' } as Piece;
    const id = g[5]![5]!.id;
    const result = hammer(g, { row: 5, col: 5 }, createRng(1), { help: 0 });
    expect(result.grid.flat().some((p) => p?.id === id)).toBe(false);
  });

  it('l’intercanvi lliure canvia dues peces encara que no combinin', () => {
    const g = quietGrid();
    const a = g[6]![6]!;
    const b = g[6]![7]!;
    const result = freeSwap(g, { row: 6, col: 6 }, { row: 6, col: 7 }, createRng(1), { help: 0 });
    expect(result.used).toBe(true);
    const ids = result.grid.flat().map((p) => p?.id);
    expect(ids).toContain(a.id);
    expect(ids).toContain(b.id);
    // No veïnes: no val.
    expect(freeSwap(g, { row: 0, col: 0 }, { row: 2, col: 2 }, createRng(1), { help: 0 }).used).toBe(false);
  });
});

describe('Nadal als nivells', () => {
  it('al desembre, tots els nivells porten bombetes i una estrella', () => {
    expect(withSeason([], new Date(2026, 11, 7))).toEqual([...CHRISTMAS_ELEMENTS]);
    expect(withSeason(['bloc'], new Date(2026, 11, 31))).toEqual(['bloc', ...CHRISTMAS_ELEMENTS]);
    // Al gener, els de gener; el desembre de l'any següent, tornen els de Nadal.
    expect(withSeason(['bloc'], new Date(2027, 0, 1))).toEqual(['bloc', 'llufa', 'tortell']);
    expect(withSeason(['bloc'], new Date(2027, 1, 1))).toEqual(['bloc', 'confeti', 'cor']);
    expect(withSeason(['bloc'], new Date(2027, 2, 1))).toEqual(['bloc']);
    expect(withSeason(['bloc'], new Date(2027, 11, 1))).toEqual(['bloc', ...CHRISTMAS_ELEMENTS]);
    expect(withSeason(['bloc'], new Date(2026, 10, 30))).toEqual(['bloc']);
    expect(ELEMENTS.bombeta.group).toBe('nadal');
  });

  it('el tauler en porta una sola estrella i cap combinació feta', () => {
    for (let level = 1; level <= 30; level++) {
      const base = levelLayout(level);
      const { grid, layout } = createLevelBoard({ ...base, elements: withSeason(base.elements, new Date(2026, 11, 7)) }, createRng(level * 31));
      if (!layout.elements.length) continue;
      expect(grid.flat().filter((p) => p?.kind === 'estrella')).toHaveLength(1);
      expect(grid.flat().some((p) => p?.kind === 'tile' && p.special === 'bombeta')).toBe(true);
      expect(findMatches(grid)).toHaveLength(0);
    }
  });

  it('les bombetes no fan cap combinació en posar-les', () => {
    const base = levelLayout(1);
    for (let seed = 1; seed < 20; seed++) {
      const { grid } = createLevelBoard(base, createRng(seed));
      const cells = emptyCells();
      if (placeElements(grid, cells, base.mask, ['bombeta'], createRng(seed), base.numbers, null)) expect(findMatches(grid)).toHaveLength(0);
    }
  });

  it('una partida desada amb bombetes i l’estrella es pot reprendre', () => {
    const g = quietGrid();
    g[0]![0] = bulb('red');
    g[1]![1] = star();
    const saved = parseGame({ grid: g, rng: { s: 1, n: 1 }, score: 0, movesLeft: 10, target: 100, moves: 20, help: 0 });
    expect(saved).not.toBeNull();
  });
});

/** Un `localStorage` de mentida. */
function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  };
}

describe('nivells oberts, ajudes i presentacions', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', fakeStorage());
  });

  it('10 nivells de sortida i 5 de nous cada dia', () => {
    expect(LEVELS_PER_DAY).toBe(5);
    expect(openLevels(1, new Date(2026, 11, 7, 10))).toBe(LEVELS_AT_START);
    expect(openLevels(1, new Date(2026, 11, 7, 23, 59))).toBe(10);
    expect(openLevels(5, new Date(2026, 11, 8, 0, 1))).toBe(15);
    expect(openLevels(5, new Date(2026, 11, 10, 9))).toBe(25);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
  });

  it('qui ja jugava conserva els nivells que tenia', () => {
    expect(openLevels(34, new Date(2026, 11, 7))).toBe(35);
    expect(openLevels(34, new Date(2026, 11, 8))).toBe(40);
  });

  it('en passar de 10 a 5 nivells per dia, no es perd cap nivell obert', () => {
    // Registre d'abans (sense `perDay`): va començar fa dos dies amb 10, avui en tenia 30.
    localStorage.setItem(DAYS_KEY, JSON.stringify({ start: '2026-12-06', base: 10 }));
    expect(openLevels(27, new Date(2026, 11, 8, 12))).toBe(30);
    expect(openLevels(27, new Date(2026, 11, 8, 23))).toBe(30);
    expect(openLevels(27, new Date(2026, 11, 9, 8))).toBe(35);
    expect(JSON.parse(localStorage.getItem(DAYS_KEY)!)).toEqual({ start: '2026-12-08', base: 30, perDay: 5 });
  });

  it('les ajudes: dues de cada per començar, es gasten i es guanyen', () => {
    expect(readHelps().martell).toBe(START_HELPS);
    expect(spendHelp('martell').martell).toBe(START_HELPS - 1);
    expect(gainHelp('canvi').canvi).toBe(START_HELPS + 1);
    spendHelp('moviments');
    spendHelp('moviments');
    expect(spendHelp('moviments').moviments).toBe(0);
  });

  it('un regal cada dia (el primer dia ja es tenen les de sortida)', () => {
    expect(dailyGift(new Date(2026, 11, 7))).toBeNull();
    expect(dailyGift(new Date(2026, 11, 7, 20))).toBeNull();
    const id = dailyGift(new Date(2026, 11, 8));
    expect(id).not.toBeNull();
    expect(readHelps()[id!]).toBe(START_HELPS + 1);
    expect(dailyGift(new Date(2026, 11, 8, 22))).toBeNull();
  });

  it('cada element es presenta una sola vegada; començar de zero ho oblida', () => {
    markSeen(['bombeta']);
    expect(readSeen().has('bombeta')).toBe(true);
    resetAll();
    expect(readSeen().size).toBe(0);
    expect(readHelps().martell).toBe(START_HELPS);
  });
});
