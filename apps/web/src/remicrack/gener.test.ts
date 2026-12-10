import { describe, expect, it } from 'vitest';
import { POINTS, SIZE, clearSet, countDice, createBoard, createRng, emptyGrid, findMatches, isBulb, isEscala, isStar, isTrio, playMove, spawnPiece, type Grid, type Piece } from './remicrack';
import {
  CHRISTMAS_ELEMENTS,
  ELEMENTS,
  JANUARY_ELEMENTS,
  TARGET_EFFECT,
  debutsAt,
  dicedAsBulbs,
  elementsFactor,
  SEASON_CALENDAR,
  SEASON_ELEMENTS,
  isChristmasDate,
  seasonOf,
  seasonOfPieces,
  withSeason,
} from './elements';
import { createLevelBoard, levelLayout } from './nivells';
import { parseGame } from './desat';

const t = (color: 'red' | 'blue' | 'orange' | 'black', value: number): Piece => ({ id: `${color}${value}-${Math.random()}`, kind: 'tile', color, value });
const llufa = (color: 'red' | 'blue' | 'orange' | 'black'): Piece => ({ id: `f-${Math.random()}`, kind: 'tile', color, value: 1, special: 'llufa' });

/** Un tauler sense cap combinació (el mateix dels tests de Nadal). */
function quietGrid(): Grid {
  const g = emptyGrid();
  const colors = ['red', 'blue', 'black', 'orange'] as const;
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) g[r]![c] = t(colors[(r + c) % 4]!, ((r * 2 + c * 3) % 2) * 3 + 1 + ((r + c) % 2 === 0 ? 0 : 1));
  return g;
}
const row4 = (g: Grid) => findMatches(g).filter((m) => m.dir === 'row' && m.cells[0]!.row === 4);
const has = (set: { removed: { row: number; col: number }[] }, row: number, col: number) => set.removed.some((p) => p.row === row && p.col === col);

describe('les temporades', () => {
  it('desembre, Nadal; gener, Reis i llufes; febrer, Carnestoltes i Sant Valentí; la resta, res; i cada any torna', () => {
    expect(seasonOf(new Date(2026, 11, 9))).toBe('nadal');
    expect(seasonOf(new Date(2027, 0, 1))).toBe('gener');
    expect(seasonOf(new Date(2027, 0, 31))).toBe('gener');
    expect(seasonOf(new Date(2027, 1, 1))).toBe('febrer');
    expect(seasonOf(new Date(2027, 2, 1))).toBeNull();
    expect(seasonOf(new Date(2027, 11, 1))).toBe('nadal');
    expect(seasonOf(new Date(2028, 0, 6))).toBe('gener');
    expect(isChristmasDate(new Date(2027, 0, 1))).toBe(false);
    expect(withSeason([], new Date(2027, 0, 17))).toEqual([...JANUARY_ELEMENTS]);
    // Els de Nadal no es barregen amb els de gener.
    expect(withSeason(['bombeta', 'estrella', 'bloc'], new Date(2027, 0, 17))).toEqual(['bloc', ...JANUARY_ELEMENTS]);
    expect(withSeason(['llufa', 'tortell'], new Date(2027, 11, 17))).toEqual([...CHRISTMAS_ELEMENTS]);
    expect(debutsAt(1, new Date(2027, 0, 6))).toEqual([...JANUARY_ELEMENTS]);
    expect(ELEMENTS.llufa.group).toBe('gener');
    expect(ELEMENTS.tortell.group).toBe('gener');
  });

  it('el factor dels de gener és el dels seus bessons fins que es recalibren, i va a part', () => {
    expect(TARGET_EFFECT.llufa).toBeGreaterThan(0);
    expect(TARGET_EFFECT.tortell).toBeGreaterThan(0);
    const gener = TARGET_EFFECT.llufa * TARGET_EFFECT.tortell;
    expect(elementsFactor([...JANUARY_ELEMENTS])).toBeCloseTo(gener, 10);
    expect(elementsFactor(['mirall', ...JANUARY_ELEMENTS])).toBeCloseTo(Math.min(2.5, Math.max(0.75, TARGET_EFFECT.mirall)) * gener, 10);
  });
});

describe('el calendari de temporades', () => {
  it('cada mes del calendari té el seu element gran i el comú, i cada any tornen', () => {
    const months = SEASON_CALENDAR.map((s) => s.month);
    expect(new Set(months).size).toBe(months.length);
    for (const s of SEASON_CALENDAR) {
      expect(ELEMENTS[s.star].group).toBe(s.id);
      expect(ELEMENTS[s.bulb].group).toBe(s.id);
      expect(SEASON_ELEMENTS[s.id]).toEqual([s.bulb, s.star]);
      for (const year of [2026, 2027, 2031]) expect(seasonOf(new Date(year, s.month, 15))).toBe(s.id);
    }
    expect(seasonOf(new Date(2027, 2, 1))).toBeNull();
  });

  it('una partida desada es queda amb les peces de la seva temporada', () => {
    expect(seasonOfPieces([null, { kind: 'tile', special: 'llufa' }])).toBe('gener');
    expect(seasonOfPieces([{ kind: 'estrella' }])).toBe('nadal');
    expect(seasonOfPieces([{ kind: 'tile' }, { kind: 'die' }])).toBeNull();
  });
});

describe('la llufa dels Innocents', () => {
  it('surt en lloc dels daus, al tauler i a les peces noves', () => {
    expect(dicedAsBulbs([...JANUARY_ELEMENTS])).toBe('llufa');
    expect(dicedAsBulbs([...CHRISTMAS_ELEMENTS])).toBe('bombeta');
    expect(dicedAsBulbs(['bloc'])).toBe(false);
    const grid = createBoard(createRng(5), { bulbs: 'llufa' });
    expect(countDice(grid)).toBe(0);
    expect(grid.flat().filter((p) => p?.kind === 'tile' && p.special === 'llufa').length).toBeGreaterThan(0);
    expect(grid.flat().some((p) => p?.kind === 'tile' && p.special === 'bombeta')).toBe(false);
    const p = spawnPiece(emptyGrid(), { row: 0, col: 0 }, createRng(1), { help: 0, dieChance: 1, bulbs: 'llufa' });
    expect(p).toMatchObject({ kind: 'tile', special: 'llufa' });
    expect(isBulb(p)).toBe(true);
  });

  it('fa de qualsevol número del seu color i, quan s’esborra, penja les del seu color de la fila i la columna (en cadena)', () => {
    expect(isTrio([t('red', 4), llufa('blue'), t('black', 4)])).toBe(true);
    expect(isEscala([t('red', 3), llufa('red'), t('red', 5)])).toBe(true);
    expect(isEscala([t('red', 3), llufa('blue'), t('red', 5)])).toBe(false);
    const g = quietGrid();
    g[4]![0] = t('red', 3);
    g[4]![1] = t('blue', 3);
    g[4]![2] = t('black', 3);
    // La llufa taronja de la fila 4 penja les taronges de la columna 6: (1,6), una altra llufa, i (5,6).
    g[4]![6] = llufa('orange');
    g[1]![6] = llufa('orange');
    const set = clearSet(g, row4(g));
    expect(set.bulbs).toEqual([
      { pos: { row: 4, col: 6 }, color: 'orange', kind: 'llufa', hooks: [{ row: 1, col: 6 }, { row: 5, col: 6 }] },
      // La de (1,6), penjada, fa el mateix a la seva fila: la taronja de (1,2).
      { pos: { row: 1, col: 6 }, color: 'orange', kind: 'llufa', hooks: [{ row: 1, col: 2 }] },
    ]);
    expect(set.hooks).toBe(3);
    expect(set.events).toContain('llufa');
    expect(set.events).not.toContain('bombeta');
    expect(has(set, 5, 6)).toBe(true);
    expect(has(set, 1, 2)).toBe(true);
    // No crema el voltant, com la bombeta: les veïnes d'altres colors es queden.
    expect(has(set, 3, 5)).toBe(false);
    expect(has(set, 5, 7)).toBe(false);
  });

  it('cada fitxa penjada suma punts, amb el rètol de les llufes', () => {
    const g = quietGrid();
    g[4]![0] = t('red', 3);
    g[4]![1] = t('blue', 3);
    g[5]![2] = t('black', 3);
    g[4]![6] = llufa('orange');
    const result = playMove(g, { row: 4, col: 2 }, { row: 5, col: 2 }, createRng(3), { help: 0 });
    const step = result.steps[0]!;
    expect(step.bulbs?.[0]?.kind).toBe('llufa');
    const hooks = step.bulbs!.reduce((n, b) => n + (b.hooks?.length ?? 0), 0);
    expect(hooks).toBeGreaterThan(0);
    expect(step.label).toMatch(/penjad.* per les llufes \(\+\d+\)$/);
    expect(step.points).toBeGreaterThanOrEqual(hooks * POINTS.llufa);
  });
});

describe('el tortell de Reis', () => {
  it('surt un sol tortell a dalt, amb llufes, i cap estrella ni bombeta', () => {
    for (let level = 1; level <= 20; level++) {
      const base = levelLayout(level);
      const { grid, layout } = createLevelBoard({ ...base, elements: withSeason(base.elements, new Date(2027, 0, 6)) }, createRng(level * 17));
      if (!layout.elements.length) continue;
      const cakes = grid.flatMap((row, r) => row.map((p, c) => (p?.kind === 'tortell' ? r : -1))).filter((r) => r >= 0);
      expect(cakes).toHaveLength(1);
      expect(cakes[0]).toBeLessThanOrEqual(2);
      expect(grid.flat().some((p) => p?.kind === 'estrella' || (p?.kind === 'tile' && p.special === 'bombeta'))).toBe(false);
      expect(grid.flat().some((p) => p?.kind === 'tile' && p.special === 'llufa')).toBe(true);
    }
  });

  it('un raig que hi passa fa esclatar tot el tauler, amb el rètol del tortell', () => {
    const g = quietGrid();
    g[4]![0] = t('red', 3);
    g[4]![1] = t('blue', 3);
    g[5]![2] = t('black', 3);
    g[4]![6] = { id: 'tortell', kind: 'tortell' };
    expect(isStar(g[4]![6])).toBe(true);
    // Puja el 3 negre: trio a la fila 4, i el raig de la fila toca el tortell.
    const result = playMove(g, { row: 4, col: 2 }, { row: 5, col: 2 }, createRng(9), { help: 0 });
    expect(result.used).toBe(true);
    const step = result.steps.find((s) => s.star);
    expect(step).toBeDefined();
    expect(step!.starKind).toBe('tortell');
    expect(step!.label).toMatch(/^Tortell de Reis: tot el tauler, valor ×50 .*els tres Reis hi deixen 3 comodins$/);
    // La sorpresa: tres comodins (els tres Reis) al tauler que queda.
    expect(step!.reis).toHaveLength(POINTS.reis);
    for (const p of step!.reis!) expect(step!.grid[p.row]![p.col]).toMatchObject({ kind: 'tile', special: 'comodi' });
    expect(step!.events).toContain('tortell');
    expect(step!.removed.length).toBeGreaterThan(70);
    expect(step!.points).toBeGreaterThan(POINTS.starValue * 70);
  });

  it('es desa i es torna a llegir', () => {
    const layout = { ...levelLayout(10), elements: [...JANUARY_ELEMENTS], intro: null };
    const { grid, cells } = createLevelBoard(layout, createRng(9));
    expect(grid.flat().some((p) => p?.kind === 'tortell')).toBe(true);
    const saved = {
      grid,
      cells,
      rng: createRng(9),
      score: 0,
      movesLeft: 20,
      target: 5000,
      moves: 20,
      help: 0.1,
      hintsLeft: 1,
      stats: {},
      mask: layout.mask.map((row) => row.map((on) => (on ? '1' : '0')).join('')),
      numbers: layout.numbers,
      level: 10,
      family: layout.family,
      version: 3,
    };
    const back = parseGame(JSON.parse(JSON.stringify(saved)))!;
    expect(back).not.toBeNull();
    expect(back.grid).toEqual(grid);
  });
});
