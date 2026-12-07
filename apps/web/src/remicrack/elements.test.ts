import { describe, expect, it } from 'vitest';
import {
  SIZE,
  applyGravity,
  clearSet,
  countDice,
  createRng,
  emptyCells,
  emptyGrid,
  findMatches,
  fullMask,
  isEscala,
  isTrio,
  moveKind,
  nextRandom,
  playMove,
  scoringMoves,
  type Cells,
  type ElementEvent,
  type Grid,
  type Mask,
  type Piece,
  type TilePiece,
} from './remicrack';
import {
  ALL_ELEMENTS_LEVEL,
  ELEMENTS,
  ELEMENT_ORDER,
  FIRST_ELEMENT_LEVEL,
  MAX_PER_LEVEL,
  introducedAt,
  levelElements,
  spawnExtras,
  type ElementId,
} from './elements';
import { createLevelBoard, levelLayout } from './nivells';
import { parseGame } from './desat';
import { ELEMENT_SFX } from './so';

let n = 0;
const t = (color: TilePiece['color'], value: number, extra: Partial<TilePiece> = {}): Piece => ({ id: `t${++n}`, kind: 'tile', color, value, ...extra });
const d = (face: number, trucat = false): Piece => ({ id: `d${++n}`, kind: 'die', face, ...(trucat ? { trucat } : {}) });

/** Un tauler ple (dins la màscara) sense cap combinació. */
function quietGrid(mask: Mask = fullMask()): Grid {
  const g = emptyGrid();
  const colors = ['red', 'blue', 'black', 'orange'] as const;
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++)
      if (mask[r]![c]) g[r]![c] = t(colors[(r + c) % 4]!, ((r * 2 + c * 3) % 2) * 3 + 1 + ((r + c) % 2 === 0 ? 0 : 1));
  return g;
}

const fits = (grid: Grid, mask: Mask) => grid.every((row, r) => row.every((p, c) => (mask[r]![c] ? p !== null : p === null)));

describe('quins elements surten a cada nivell', () => {
  it('cap abans del nivell 4; després, un de nou cada 3 nivells, en l’ordre previst', () => {
    for (let level = 1; level < FIRST_ELEMENT_LEVEL; level++) expect(levelElements(level)).toEqual([]);
    ELEMENT_ORDER.forEach((id, i) => {
      const level = FIRST_ELEMENT_LEVEL + 3 * i;
      expect(introducedAt(level)).toBe(id);
      // El nivell que l'introdueix el porta sol; els dos següents, amb un i dos de coneguts.
      expect(levelElements(level)).toEqual([id]);
      if (i > 0) {
        expect(levelElements(level + 1)).toHaveLength(2);
        expect(levelElements(level + 1)[0]).toBe(id);
        expect(levelElements(level + 2)).toHaveLength(Math.min(3, i + 1));
        for (const other of levelElements(level + 2).slice(1)) expect(ELEMENT_ORDER.indexOf(other)).toBeLessThan(i);
      }
    });
    expect(new Set(ELEMENT_ORDER).size).toBe(30);
    expect(ALL_ELEMENTS_LEVEL).toBe(94);
  });

  it('quan ja hi són tots: 3 per nivell, diferents, cada 10 nivells surten tots i mai es repeteix un element en dos nivells seguits', () => {
    for (let round = 0; round < 8; round++) {
      const seen: ElementId[] = [];
      for (let k = 0; k < 10; k++) {
        const ids = levelElements(ALL_ELEMENTS_LEVEL + round * 10 + k);
        expect(ids).toHaveLength(MAX_PER_LEVEL);
        seen.push(...ids);
      }
      expect(new Set(seen).size).toBe(30);
    }
    for (let level = ALL_ELEMENTS_LEVEL + 1; level < ALL_ELEMENTS_LEVEL + 200; level++) {
      const prev = new Set(levelElements(level - 1));
      expect(levelElements(level).some((id) => prev.has(id)), `nivell ${level}`).toBe(false);
    }
  });

  it('les combinacions no es repeteixen: en 300 nivells, gairebé totes diferents', () => {
    const combos = new Set<string>();
    for (let level = ALL_ELEMENTS_LEVEL; level < ALL_ELEMENTS_LEVEL + 300; level++) combos.add([...levelElements(level)].sort().join('+'));
    expect(combos.size).toBeGreaterThan(285);
  });

  it('és reproduïble i com a molt 3 elements per nivell', () => {
    for (let level = 1; level < 400; level++) {
      expect(levelElements(level)).toEqual(levelElements(level));
      expect(levelElements(level).length).toBeLessThanOrEqual(MAX_PER_LEVEL);
      expect(new Set(levelElements(level)).size).toBe(levelElements(level).length);
    }
    // Les partides de la versió 2 no en tenen.
    expect(levelElements(50, 2)).toEqual([]);
  });
});

describe('cada element al tauler', () => {
  it('es pot col·locar en totes les formes i es juga sense bloquejos ni combinacions quietes', () => {
    for (const [i, id] of ELEMENT_ORDER.entries()) {
      for (const level of [1, 10, 16, 18]) {
        const layout = { ...levelLayout(level), elements: [id], intro: null };
        const rng = createRng(1000 + i * 31 + level);
        const { grid, cells, layout: used } = createLevelBoard(layout, rng);
        expect(used.elements, `${id} a ${layout.name}`).toEqual([id]);
        expect(fits(grid, layout.mask)).toBe(true);
        expect(findMatches(grid)).toHaveLength(0);
        let g = grid;
        let c: Cells = cells;
        const extras = spawnExtras([id]);
        for (let m = 0; m < 12; m++) {
          const options = scoringMoves(g, layout.mask, c);
          if (!options.length) {
            expect(countDice(g), `${id} a ${layout.name}: bloquejat`).toBeGreaterThan(0);
            break;
          }
          const [a, b] = options[Math.floor(nextRandom(rng) * options.length)]!;
          const r = playMove(g, a, b, rng, { help: 0.05, mask: layout.mask, numbers: layout.numbers, cells: c, extras });
          g = r.grid;
          c = r.cells!;
          expect(fits(g, layout.mask), `${id} a ${layout.name}`).toBe(true);
          expect(findMatches(g)).toHaveLength(0);
        }
      }
    }
  }, 120_000);

  it('cada element sona quan s’activa: el motor n’anota l’esdeveniment al pas (els portals, la pantalla)', () => {
    const accepts: Partial<Record<ElementId, ElementEvent[]>> = {
      caixa2: ['caixa2', 'caixa'],
      ou: ['ou', 'ou-obert'],
      cofre: ['cofre', 'cofre-obert'],
      molsa: ['molsa', 'molsa-creix'],
      compte: ['compte', 'compte-esclata'],
    };
    for (const [i, id] of ELEMENT_ORDER.entries()) {
      if (id === 'portal') continue;
      const want = accepts[id] ?? [id as ElementEvent];
      const heard = new Set<ElementEvent>();
      for (let seed = 0; seed < 6 && !want.some((e) => heard.has(e)); seed++) {
        const layout = { ...levelLayout(1), elements: [id], intro: null };
        const rng = createRng(5000 + i * 97 + seed);
        const { grid, cells } = createLevelBoard(layout, rng);
        let g = grid;
        let c: Cells = cells;
        const extras = spawnExtras([id]);
        for (let m = 0; m < 30; m++) {
          const options = scoringMoves(g, layout.mask, c);
          if (!options.length) break;
          const [a, b] = options[Math.floor(nextRandom(rng) * options.length)]!;
          const r = playMove(g, a, b, rng, { help: 0.05, mask: layout.mask, numbers: layout.numbers, cells: c, extras });
          for (const step of r.steps) for (const e of step.events ?? []) heard.add(e);
          g = r.grid;
          c = r.cells!;
        }
      }
      expect(want.some((e) => heard.has(e)), `${id}: ${[...heard].join(', ')}`).toBe(true);
    }
    // I cada esdeveniment té el seu so.
    for (const e of Object.keys(ELEMENT_SFX)) expect(typeof ELEMENT_SFX[e as ElementEvent]).toBe('function');
  }, 120_000);

  it('les descripcions hi són totes', () => {
    for (const id of ELEMENT_ORDER) expect(ELEMENTS[id].text.length).toBeGreaterThan(10);
  });
});

describe('què fa cada element', () => {
  it('comodí: fa de qualsevol color i número, i en una combinació esborra les dues diagonals', () => {
    const wild = t('red', 1, { special: 'comodi' });
    expect(isTrio([t('red', 4), wild, t('blue', 4)])).toBe(true);
    expect(isTrio([t('red', 4), wild, t('red', 4)])).toBe(false);
    expect(isEscala([t('blue', 2), wild, t('blue', 4)])).toBe(true);
    expect(isEscala([wild, t('blue', 5), t('blue', 6)])).toBe(true);
    expect(isEscala([t('blue', 5), t('blue', 6), wild])).toBe(false);
    const g = quietGrid();
    g[4]![3] = t('red', 4);
    g[4]![4] = t('red', 1, { special: 'comodi' });
    g[4]![5] = t('blue', 4);
    const set = clearSet(g, findMatches(g).filter((m) => m.dir === 'row' && m.cells[0]!.row === 4));
    for (const p of [
      { row: 0, col: 0 },
      { row: 8, col: 8 },
      { row: 0, col: 8 },
      { row: 8, col: 0 },
    ])
      expect(set.removed).toContainEqual(p);
  });

  it('bloc gris: no cau ni es mou; les peces de sobre s’hi aturen; només el trenca un raig', () => {
    const g = quietGrid();
    g[5]![0] = { id: 'b', kind: 'bloc' };
    g[6]![0] = null;
    const fallen = applyGravity(g, fullMask());
    expect(fallen[5]![0]!.kind).toBe('bloc');
    expect(fallen[6]![0]).toBeNull();
    const g2 = quietGrid();
    g2[5]![0] = { id: 'b', kind: 'bloc' };
    expect(moveKind(g2, { row: 5, col: 0 }, { row: 5, col: 1 })).toBe('invalid');
    // Un raig a la seva fila el trenca.
    g2[5]![3] = t('red', 2);
    g2[5]![4] = t('blue', 2);
    g2[5]![5] = t('black', 2);
    const set = clearSet(g2, findMatches(g2).filter((m) => m.dir === 'row' && m.cells[0]!.row === 5));
    expect(set.removed).toContainEqual({ row: 5, col: 0 });
  });

  it('caixa reforçada: cal tocar-la dues vegades; una combinació al costat també compta', () => {
    const g = quietGrid();
    g[3]![0] = t('red', 2);
    g[3]![1] = t('blue', 2);
    g[3]![2] = t('black', 2);
    g[2]![1] = { id: 'c', kind: 'caixa', hp: 2 };
    const r = playMove(g, { row: 3, col: 2 }, { row: 3, col: 3 }, createRng(1), { help: 0, cells: emptyCells() });
    expect(r.used).toBe(false);
    // Es fa la combinació directament amb un intercanvi vàlid.
    const g2 = quietGrid();
    g2[3]![0] = t('red', 2);
    g2[3]![1] = t('blue', 2);
    g2[4]![2] = t('black', 2);
    g2[2]![1] = { id: 'c', kind: 'caixa', hp: 2 };
    const r2 = playMove(g2, { row: 3, col: 2 }, { row: 4, col: 2 }, createRng(1), { help: 0, cells: emptyCells() });
    expect(r2.used).toBe(true);
    const box = r2.steps[0]!.grid.flat().find((p) => p?.id === 'c');
    expect(box).toMatchObject({ kind: 'caixa', hp: 1 });
  });

  it('gel: la fitxa no es mou; el raig trenca el gel i la fitxa es queda', () => {
    const g = quietGrid();
    g[0]![0] = t('red', 2, { guard: 'gel' });
    expect(moveKind(g, { row: 0, col: 0 }, { row: 0, col: 1 })).toBe('invalid');
    g[0]![1] = t('blue', 2);
    g[1]![2] = t('black', 2);
    const r = playMove(g, { row: 0, col: 2 }, { row: 1, col: 2 }, createRng(2), { help: 0, cells: emptyCells() });
    expect(r.used).toBe(true);
    const tile = r.steps[0]!.grid.flat().find((p) => p?.id === (g[0]![0] as TilePiece).id) as TilePiece | undefined;
    expect(tile).toBeDefined();
    expect(tile!.guard).toBeUndefined();
  });

  it('gerro: quan arriba a baix de tot surt i suma 500 punts; la clau obre els cadenats', () => {
    const g = quietGrid();
    g[7]![0] = { id: 'v', kind: 'gerro' };
    g[0]![5] = { id: 'k', kind: 'clau' };
    g[8]![5] = t('red', 1);
    g[4]![3] = { id: 'l1', kind: 'cadenat' };
    g[4]![4] = { id: 'l2', kind: 'cadenat' };
    // Una fila 8 que s'esborra amb una escala: el gerro i la clau no hi són encara.
    g[8]![0] = t('blue', 3);
    g[8]![1] = t('blue', 4);
    g[7]![2] = t('blue', 5);
    const r = playMove(g, { row: 8, col: 2 }, { row: 7, col: 2 }, createRng(3), { help: 0, cells: emptyCells() });
    expect(r.used).toBe(true);
    const collect = r.steps.filter((s) => s.kind === 'collect');
    expect(collect.length).toBeGreaterThan(0);
    expect(collect.reduce((sum, s) => sum + s.points, 0)).toBeGreaterThanOrEqual(500);
    expect(r.grid.flat().some((p) => p?.kind === 'gerro')).toBe(false);
  });

  it('clepsidra: esborrar-la dona 2 moviments; compte enrere: a zero, se’n perden 3', () => {
    const g = quietGrid();
    g[0]![0] = t('red', 2, { special: 'clepsidra' });
    g[0]![1] = t('blue', 2);
    g[1]![2] = t('black', 2);
    g[6]![6] = t('red', 1, { special: 'compte', count: 1 });
    const r = playMove(g, { row: 0, col: 2 }, { row: 1, col: 2 }, createRng(4), { help: 0, cells: emptyCells() });
    expect(r.moves).toBe(2 - 3);
    expect(r.steps.some((s) => s.kind === 'event' && s.moves === -3)).toBe(true);
  });

  it('portals: les peces dels dos portals es poden intercanviar com si fossin veïnes', () => {
    const g = quietGrid();
    const cells = emptyCells();
    cells[0]![0] = { kind: 'portal' };
    cells[6]![6] = { kind: 'portal' };
    g[6]![6] = t('red', 2);
    g[0]![1] = t('blue', 2);
    g[0]![2] = t('black', 2);
    expect(moveKind(g, { row: 0, col: 0 }, { row: 6, col: 6 }, fullMask(), cells)).toBe('match');
    expect(moveKind(g, { row: 0, col: 0 }, { row: 6, col: 6 }, fullMask())).toBe('invalid');
    expect(scoringMoves(g, fullMask(), cells)).toContainEqual([
      { row: 0, col: 0 },
      { row: 6, col: 6 },
    ]);
  });

  it('mirall: el raig que hi passa esborra també la perpendicular', () => {
    const g = quietGrid();
    const cells = emptyCells();
    cells[0]![6] = { kind: 'mirall' };
    g[0]![0] = t('red', 2);
    g[0]![1] = t('blue', 2);
    g[0]![2] = t('black', 2);
    const set = clearSet(g, findMatches(g).filter((m) => m.dir === 'row' && m.cells[0]!.row === 0), cells);
    expect(set.lines).toContain('c6');
    expect(set.dieLines).toContain('c6');
  });

  it('dau trucat: esborra la fila i la columna', () => {
    const g = quietGrid();
    g[2]![0] = t('red', 2);
    g[2]![1] = t('blue', 2);
    g[2]![2] = t('black', 2);
    g[2]![5] = d(3, true);
    const set = clearSet(g, findMatches(g).filter((m) => m.dir === 'row' && m.cells[0]!.row === 2));
    expect(set.lines).toEqual(expect.arrayContaining(['r2', 'c5']));
  });

  it('casella daurada: la combinació que hi passa val el doble; rajola bruta: es neteja i suma 100', () => {
    const make = (cells: Cells) => {
      const g = quietGrid();
      g[0]![0] = t('red', 2);
      g[0]![1] = t('blue', 2);
      g[1]![2] = t('black', 2);
      return playMove(g, { row: 0, col: 2 }, { row: 1, col: 2 }, createRng(5), { help: 0, cells });
    };
    const plain = make(emptyCells());
    const gold = emptyCells();
    gold[0]![0] = { kind: 'daurada' };
    expect(make(gold).steps[0]!.points).toBe(plain.steps[0]!.points * 2);
    const dirty = emptyCells();
    dirty[0]![5] = { kind: 'bruta' };
    const cleaned = make(dirty);
    expect(cleaned.steps[0]!.points - plain.steps[0]!.points).toBe(100);
    expect(cleaned.cells![0]![5]).toBeNull();
  });

  it('cinta: a cada moviment, les peces de la fila avancen una casella; font: cada 4 moviments, un dau', () => {
    const g = quietGrid();
    const cells = emptyCells();
    for (let c = 0; c < SIZE; c++) cells[7]![c] = { kind: 'cinta' };
    cells[5]![5] = { kind: 'font', n: 3 };
    const before = g[7]!.map((p) => p!.id);
    g[0]![0] = t('red', 2);
    g[0]![1] = t('blue', 2);
    g[1]![2] = t('black', 2);
    const r = playMove(g, { row: 0, col: 2 }, { row: 1, col: 2 }, createRng(6), { help: 0, cells });
    const event = r.steps.find((s) => s.kind === 'event')!;
    expect(event).toBeDefined();
    expect(event.grid[7]![1]!.id).toBe(before[0]);
    expect(event.grid[5]![5]!.kind).toBe('die');
  });

  it('molsa: si no es toca, s’escampa a una fitxa veïna', () => {
    const g = quietGrid();
    g[6]![6] = { id: 'm', kind: 'molsa' };
    g[0]![0] = t('red', 2);
    g[0]![1] = t('blue', 2);
    g[1]![2] = t('black', 2);
    const r = playMove(g, { row: 0, col: 2 }, { row: 1, col: 2 }, createRng(7), { help: 0, cells: emptyCells() });
    expect(r.grid.flat().filter((p) => p?.kind === 'molsa').length).toBe(2);
  });

  it('una partida amb elements es desa i es torna a llegir', () => {
    const layout = { ...levelLayout(10), elements: ['gel', 'portal', 'cofre'] as ElementId[], intro: null };
    const rng = createRng(9);
    const { grid, cells } = createLevelBoard(layout, rng);
    const saved = {
      grid,
      cells,
      rng,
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
    expect(back.cells).toEqual(cells);
  });
});
