import { describe, expect, it } from 'vitest';
import { parseGame } from './partida';
import { createTileBag, createFestiveTileBag, emptyGrid } from './tretigis';

describe('la partida desada del Tretigis', () => {
  it('una partida desada es torna a llegir igual (també passant per JSON)', () => {
    const draw = createTileBag();
    const grid = emptyGrid();
    grid[9]![0] = draw();
    grid[9]![1] = draw();
    const game = { grid, falling: { tile: draw(), row: 2, col: 3 }, next: draw(), score: 120, cleared: 6, placed: 9 };
    expect(parseGame(JSON.parse(JSON.stringify(game)))).toEqual(game);
    expect(parseGame(JSON.parse(JSON.stringify({ ...game, falling: null })))?.falling).toBeNull();
  });

  it('el que no és una partida vàlida es descarta', () => {
    const draw = createTileBag();
    const base = { grid: emptyGrid(), falling: null, next: draw(), score: 0, cleared: 0, placed: 0 };
    expect(parseGame(null)).toBeNull();
    expect(parseGame({ ...base, grid: emptyGrid(9) })).toBeNull();
    expect(parseGame({ ...base, score: -1 })).toBeNull();
    expect(parseGame({ ...base, next: { id: 'x', kind: 'number', color: 'green', value: 3 } })).toBeNull();
    expect(parseGame({ ...base, next: { id: 'x', kind: 'number', color: 'red', value: 9 } })).toBeNull();
    const ple = emptyGrid();
    ple[2]![3] = draw();
    // La fitxa que cau no pot ser on ja n'hi ha una.
    expect(parseGame({ ...base, grid: ple, falling: { tile: draw(), row: 2, col: 3 } })).toBeNull();
  });
});

it('recupera les boles de Nadal del tauler, la caiguda i la següent fitxa', () => {
  const draw = createFestiveTileBag(() => 0);
  const grid = emptyGrid();
  grid[9]![0] = draw();
  const saved = { grid, falling: { tile: draw(), row: 0, col: 2 }, next: draw(), score: 0, cleared: 0, placed: 1 };
  expect(parseGame(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
});
