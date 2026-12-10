import { describe, expect, it } from 'vitest';
import { POINTS, SIZE, clearSet, createRng, emptyGrid, findMatches, isEscala, isStar, isTrio, playMove, type Grid, type Piece } from './remicrack';
import { ELEMENTS, SEASON_ELEMENTS, TARGET_EFFECT, debutsAt, seasonOf, withSeason } from './elements';
import { createLevelBoard, levelLayout } from './nivells';
import { parseGame } from './desat';

const t = (color: 'red' | 'blue' | 'orange' | 'black', value: number): Piece => ({ id: `${color}${value}-${Math.random()}`, kind: 'tile', color, value });
const confeti = (color: 'red' | 'blue' | 'orange' | 'black'): Piece => ({ id: `c-${Math.random()}`, kind: 'tile', color, value: 1, special: 'confeti' });

function quietGrid(): Grid {
  const g = emptyGrid();
  const colors = ['red', 'blue', 'black', 'orange'] as const;
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) g[r]![c] = t(colors[(r + c) % 4]!, ((r * 2 + c * 3) % 2) * 3 + 1 + ((r + c) % 2 === 0 ? 0 : 1));
  return g;
}
const row4 = (g: Grid) => findMatches(g).filter((m) => m.dir === 'row' && m.cells[0]!.row === 4);

describe('el febrer: el confeti de Carnestoltes i el cor de Sant Valentí', () => {
  it('tot el febrer, cada any; amb el seu factor i la seva presentació al camí', () => {
    expect(seasonOf(new Date(2027, 1, 14))).toBe('febrer');
    expect(seasonOf(new Date(2030, 1, 28))).toBe('febrer');
    expect(SEASON_ELEMENTS.febrer).toEqual(['confeti', 'cor']);
    expect(withSeason(['llufa', 'tortell', 'bloc'], new Date(2027, 1, 3))).toEqual(['bloc', 'confeti', 'cor']);
    expect(debutsAt(1, new Date(2027, 1, 3))).toEqual(expect.arrayContaining(['confeti', 'cor']));
    expect(ELEMENTS.confeti.group).toBe('febrer');
    expect(TARGET_EFFECT.confeti).toBeGreaterThan(0);
    expect(TARGET_EFFECT.cor).toBeGreaterThan(0);
  });

  it('surt un sol cor a dalt i confeti en lloc dels daus', () => {
    const base = levelLayout(12);
    const { grid } = createLevelBoard({ ...base, elements: withSeason(base.elements, new Date(2027, 1, 14)) }, createRng(5));
    const hearts = grid.flatMap((row, r) => row.map((p) => (p?.kind === 'cor' ? r : -1))).filter((r) => r >= 0);
    expect(hearts).toHaveLength(1);
    expect(hearts[0]).toBeLessThanOrEqual(2);
    expect(grid.flat().some((p) => p?.kind === 'tile' && p.special === 'confeti')).toBe(true);
    expect(grid.flat().some((p) => p?.kind === 'die' || p?.kind === 'estrella' || p?.kind === 'tortell')).toBe(false);
  });

  it('el confeti fa de qualsevol número del seu color i, quan s’esborra, s’emporta les del seu color de les dues diagonals', () => {
    expect(isTrio([t('red', 4), confeti('blue'), t('black', 4)])).toBe(true);
    expect(isEscala([t('red', 3), confeti('red'), t('red', 5)])).toBe(true);
    const g = quietGrid();
    g[4]![0] = t('red', 3);
    g[4]![1] = confeti('blue');
    g[4]![2] = t('black', 3);
    const set = clearSet(g, row4(g));
    const burst = set.bulbs.find((b) => b.kind === 'confeti')!;
    expect(burst.pos).toEqual({ row: 4, col: 1 });
    expect(burst.hooks!.length).toBeGreaterThan(0);
    for (const h of burst.hooks!) {
      expect(Math.abs(h.row - 4)).toBe(Math.abs(h.col - 1));
      expect(g[h.row]![h.col]).toMatchObject({ color: 'blue' });
    }
    expect(set.events).toContain('confeti');
  });

  it('cada fitxa enconfetiada suma punts, amb el seu rètol', () => {
    const g = quietGrid();
    g[4]![0] = t('red', 3);
    g[4]![1] = confeti('blue');
    g[5]![2] = t('black', 3);
    const step = playMove(g, { row: 4, col: 2 }, { row: 5, col: 2 }, createRng(3), { help: 0 }).steps[0]!;
    const hooks = step.bulbs!.reduce((n, b) => n + (b.hooks?.length ?? 0), 0);
    expect(step.label).toMatch(/enconfetiad.* \(\+\d+\)$/);
    expect(step.points).toBeGreaterThanOrEqual(hooks * POINTS.llufa);
  });

  it('el cor: un raig que hi passa fa esclatar tot el tauler i hi deixa dues fitxes ×2', () => {
    const g = quietGrid();
    g[4]![0] = t('red', 3);
    g[4]![1] = t('blue', 3);
    g[5]![2] = t('black', 3);
    g[4]![6] = { id: 'cor', kind: 'cor' };
    expect(isStar(g[4]![6])).toBe(true);
    const result = playMove(g, { row: 4, col: 2 }, { row: 5, col: 2 }, createRng(9), { help: 0 });
    const step = result.steps.find((s) => s.star)!;
    expect(step.starKind).toBe('cor');
    expect(step.label).toMatch(/^Cor de Sant Valentí: tot el tauler, valor ×50 .*hi deixa 2 fitxes ×2$/);
    expect(step.cors).toHaveLength(POINTS.cors);
    for (const p of step.cors!) expect(step.grid[p.row]![p.col]).toMatchObject({ kind: 'tile', special: 'doble' });
    expect(step.events).toContain('cor');
  });

  it('el cor i el confeti es desen', () => {
    const base = levelLayout(12);
    const layout = { ...base, elements: withSeason(base.elements, new Date(2027, 1, 14)) };
    const { grid, cells } = createLevelBoard(layout, createRng(5));
    const saved = { grid, cells, rng: createRng(1), score: 0, movesLeft: 20, target: 5000, moves: 20, help: 0.1, hintsLeft: 1, stats: {}, mask: layout.mask.map((row) => row.map((on) => (on ? '1' : '0')).join('')), numbers: layout.numbers, level: 12, family: layout.family, version: 4 };
    expect(parseGame(JSON.parse(JSON.stringify(saved)))!.grid).toEqual(grid);
  });
});
