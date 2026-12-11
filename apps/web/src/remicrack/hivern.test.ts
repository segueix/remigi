import { describe, expect, it } from 'vitest';
import {
  SIZE,
  applyGravity,
  countDice,
  coverPiece,
  createBoard,
  createRng,
  emptyGrid,
  isFixed,
  playMove,
  spawnPiece,
  type Grid,
  type Piece,
  type TilePiece,
} from './remicrack';
import { CHRISTMAS_ELEMENTS, ELEMENT_ORDER, isSeasonElement, type ElementId, ICE_FROM, SNOW_FROM, TARGET_EFFECT, debutsAt, elementsFactor, isChristmasDate, levelCover, withCover } from './elements';
import { createLevelBoard, levelLayout } from './nivells';
import { parseGame } from './desat';
import { CHORDS, MELODY } from './nadala';

let n = 0;
const t = (color: 'red' | 'blue' | 'black' | 'orange', value: number): TilePiece => ({ id: `t${++n}`, kind: 'tile', color, value });

/** Un tauler ple sense cap combinació. */
function quietGrid(): Grid {
  const g = emptyGrid();
  const colors = ['red', 'blue', 'black', 'orange'] as const;
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) g[r]![c] = t(colors[(r + c) % 4]!, ((r * 2 + c * 3) % 2) * 3 + 1 + ((r + c) % 2 === 0 ? 0 : 1));
  return g;
}

describe('neu i glaç', () => {
  it('alguns nivells en porten: neu al 2 i cada 5, glaç al 5 i cada 5', () => {
    expect(levelCover(1)).toBeNull();
    expect(levelCover(SNOW_FROM)).toBe('neu');
    expect(levelCover(ICE_FROM)).toBe('glac');
    expect(levelCover(7)).toBe('neu');
    expect(levelCover(10)).toBe('glac');
    expect(levelCover(8)).toBeNull();
    for (let level = 15; level <= 300; level += 5) {
      expect(levelCover(level)).toBeNull();
      expect(levelCover(level + 1)).toBe('glac');
    }
    expect(withCover(['bloc'], 7)).toEqual(['bloc', 'neu']);
  });

  it('no es mouen ni cauen: fan de terra', () => {
    const snow = coverPiece('neu', t('red', 2), 'n1');
    expect(isFixed(snow)).toBe(true);
    const g = emptyGrid();
    g[5]![0] = snow;
    g[2]![0] = t('blue', 1);
    const after = applyGravity(g);
    expect(after[5]![0]).toBe(snow);
    expect(after[4]![0]?.kind).toBe('tile');
  });

  it('una combinació al costat trenca la neu (i destapa la fitxa) i esquerda el glaç', () => {
    // Fila 0: vermell 3, blau 3, (canvi) negre 3 → trio.
    const g = quietGrid();
    const under = t('orange', 6);
    g[0]![0] = t('red', 3);
    g[0]![1] = t('blue', 3);
    g[0]![2] = t('red', 6);
    g[0]![3] = t('black', 3);
    g[0]![4] = t('blue', 6);
    g[1]![1] = coverPiece('neu', under, 'neu');
    g[1]![2] = coverPiece('glac', t('red', 5), 'glac');
    const r = playMove(g, { row: 0, col: 2 }, { row: 0, col: 3 }, createRng(3), { help: 0 });
    expect(r.used).toBe(true);
    const first = r.steps[0]!;
    expect(first.events).toEqual(expect.arrayContaining(['neu', 'glac']));
    expect(first.grid[1]![1]).toEqual(under);
    expect(first.grid[1]![2]).toMatchObject({ kind: 'glac', hp: 1 });
  });

  it('es col·loquen en una placa a la meitat de baix, tapant fitxes', () => {
    for (const level of [2, 5, 7, 10, 12, 16]) {
      const base = levelLayout(level);
      const { grid, layout } = createLevelBoard({ ...base, elements: withCover(base.elements, level) }, createRng(level * 7));
      const cover = levelCover(level)!;
      if (!layout.elements.includes(cover)) continue;
      const covers = grid.flatMap((row, r) => row.map((p) => ({ p, r }))).filter(({ p }) => p?.kind === cover);
      expect(covers.length).toBeGreaterThanOrEqual(5);
      for (const { p, r } of covers) {
        expect(r).toBeGreaterThanOrEqual(3);
        expect((p as { under?: Piece }).under?.kind).toBe('tile');
      }
    }
  });

  it('es desen amb la fitxa de sota', () => {
    const game = (grid: Grid) => JSON.parse(JSON.stringify({ grid, rng: { s: 1, n: 1 }, help: 0.5, score: 0, movesLeft: 5, moves: 20, target: 100, level: 5 }));
    const grid = quietGrid();
    grid[4]![4] = coverPiece('glac', t('blue', 2), 'g1');
    const saved = parseGame(game(grid));
    expect(saved?.grid[4]![4]).toMatchObject({ kind: 'glac', hp: 2, under: { kind: 'tile', color: 'blue', value: 2 } });
    // Una peça amb `under` que no és neu ni glaç no és vàlida.
    expect(parseGame(game(quietGrid()))).not.toBeNull();
    const bad = quietGrid();
    bad[0]![0] = { id: 'x', kind: 'caixa', hp: 1, under: t('red', 1) } as Piece;
    expect(parseGame(game(bad))).toBeNull();
  });
});

describe('Nadal, tot el desembre', () => {
  it('les dates (l’1 de gener ja és gener: Reis i llufes)', () => {
    expect(isChristmasDate(new Date(2026, 11, 1))).toBe(true);
    expect(isChristmasDate(new Date(2026, 11, 31))).toBe(true);
    expect(isChristmasDate(new Date(2027, 0, 1))).toBe(false);
    expect(isChristmasDate(new Date(2027, 11, 1))).toBe(true);
  });

  it('les bombetes surten en lloc dels daus', () => {
    const grid = createBoard(createRng(5), { bulbs: true });
    expect(countDice(grid)).toBe(0);
    expect(grid.flat().filter((p) => p?.kind === 'tile' && p.special === 'bombeta').length).toBeGreaterThan(0);
    const g = emptyGrid();
    const p = spawnPiece(g, { row: 0, col: 0 }, createRng(1), { help: 0, dieChance: 1, bulbs: true });
    expect(p).toMatchObject({ kind: 'tile', special: 'bombeta' });
    expect(spawnPiece(g, { row: 0, col: 0 }, createRng(1), { help: 0, dieChance: 1 }).kind).toBe('die');
    // El nivell de Nadal: cap dau en començar.
    const base = levelLayout(1);
    const { grid: board } = createLevelBoard({ ...base, elements: [...CHRISTMAS_ELEMENTS] }, createRng(9));
    expect(countDice(board)).toBe(0);
  });

  it('el factor de Nadal (bombetes i estrella) es multiplica a part, fora del límit dels altres elements', () => {
    // Els valors es recalibren sols (calibrat.ts): es comprova la regla, no els números. Abans les bombetes
    // abaixaven l'objectiu (sense daus es feien menys punts); des que esclaten, poden pujar-lo.
    const nadal = CHRISTMAS_ELEMENTS.reduce((acc, id) => acc * TARGET_EFFECT[id], 1);
    expect(nadal).toBeGreaterThan(0);
    expect(elementsFactor([...CHRISTMAS_ELEMENTS])).toBeCloseTo(nadal, 10);
    expect(elementsFactor(['mirall', ...CHRISTMAS_ELEMENTS])).toBeCloseTo(Math.min(2.5, Math.max(0.75, TARGET_EFFECT.mirall)) * nadal, 10);
    // El dels altres elements és el producte, acotat entre 0,75 i 2,5; el de Nadal, a sobre.
    const ids = ELEMENT_ORDER.filter((id) => !isSeasonElement(id));
    for (let i = 0; i < ids.length; i++) {
      const combo = [ids[i]!, ids[(i * 7 + 3) % ids.length]!, ids[(i * 11 + 5) % ids.length]!];
      const product = combo.reduce((acc, id) => acc * TARGET_EFFECT[id], 1);
      expect(elementsFactor(combo)).toBeCloseTo(Math.min(2.5, Math.max(0.75, product)), 10);
    }
    const many = Array<ElementId>(30).fill('mirall');
    expect(elementsFactor(many)).toBeCloseTo(Math.min(2.5, Math.max(0.75, TARGET_EFFECT.mirall ** 30)), 10);
  });

  it('al camí: les de Nadal al nivell 1, el primer temps del mes al 2, el segon al 5 i cada element al seu nivell', () => {
    const dec = new Date(2026, 11, 7);
    const may = new Date(2027, 4, 7);
    expect(debutsAt(1, dec)).toEqual([...CHRISTMAS_ELEMENTS]);
    expect(debutsAt(1, may)).toEqual([]);
    expect(debutsAt(2, dec)).toEqual(['neu']);
    expect(debutsAt(5, dec)).toEqual(['glac']);
    // Al maig, el temps del maig: bassals i sorra.
    expect(debutsAt(2, may)).toEqual(['bassal']);
    expect(debutsAt(4, may)).toEqual(['comodi']);
    expect(debutsAt(5, may)).toEqual(['sorra']);
    expect(debutsAt(7, may)).toEqual(['bloc']);
    expect(debutsAt(6, may)).toEqual([]);
  });

  it('la nadala: 16 compassos de 3 temps, cadascun amb el seu acord', () => {
    expect(MELODY).toHaveLength(16);
    expect(CHORDS).toHaveLength(16);
    for (const bar of MELODY) expect(bar.reduce((sum, [, beats]) => sum + beats, 0)).toBe(3);
  });
});
