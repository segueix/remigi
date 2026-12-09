import { describe, expect, it } from 'vitest';
import {
  SIZE,
  countMelds,
  createRng,
  emptyCells,
  emptyGrid,
  findMatches,
  fullMask,
  playMove,
  type ClearStep,
  type Grid,
  type Match,
  type Piece,
} from './remicrack';
import {
  OBJECTIVE_DEBUT,
  OBJECTIVE_POINTS,
  hasObjective,
  levelObjective,
  missingText,
  moveProgress,
  objectiveAmount,
  objectiveKindFor,
  objectiveText,
  parseObjective,
  presentFor,
  starsWithObjective,
  stepProgress,
  type Objective,
} from './objectius';
import { levelElements } from './elements';
import { createLevelBoard, levelLayout } from './nivells';
import { parseGame } from './desat';

let n = 0;
const t = (color: 'red' | 'blue' | 'black' | 'orange', value: number, special?: 'comodi'): Piece => ({
  id: `t${++n}`,
  kind: 'tile',
  color,
  value,
  ...(special ? { special } : {}),
});

/** Un tauler ple sense cap combinació (el mateix patró que a `remicrack.test.ts`). */
function quietGrid(): Grid {
  const g = emptyGrid();
  const colors = ['red', 'blue', 'black', 'orange'] as const;
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) g[r]![c] = t(colors[(r + c) % 4]!, ((r * 2 + c * 3) % 2) * 3 + 1 + ((r + c) % 2 === 0 ? 0 : 1));
  return g;
}

const row = (r: number, from: number, kind: Match['kind'] = 'trio'): Match => ({
  kind,
  dir: 'row',
  cells: [0, 1, 2].map((i) => ({ row: r, col: from + i })),
});

/** Un pas fet a mà: el tauler de després i el que calgui. */
const step = (grid: Grid, extra: Partial<ClearStep> = {}): ClearStep => ({
  kind: 'match',
  removed: [],
  lines: [],
  dieLines: [],
  matched: [],
  diceAt: [],
  dice: 0,
  construction: false,
  chain: 1,
  multiplier: 1,
  points: 0,
  grid,
  ...extra,
});

/** El tauler sense les peces de les caselles donades (com si s'haguessin esborrat). */
function without(grid: Grid, cells: [number, number][]): Grid {
  const g = grid.map((r) => [...r]);
  for (const [r, c] of cells) g[r]![c] = null;
  return g;
}

describe('jugades del Remigi de cada pas', () => {
  it('compta un trio o una escala per tram seguit, encara que el motor en vegi diverses finestres', () => {
    expect(countMelds([row(0, 0)])).toEqual({ trio: 1, escala: 0 });
    // Una escala de cinc: tres finestres (0, 1, 2) són una sola escala.
    expect(countMelds([row(1, 0, 'escala'), row(1, 1, 'escala'), row(1, 2, 'escala')])).toEqual({ trio: 0, escala: 1 });
    // Dos trams separats a la mateixa fila, i un altre a una altra fila.
    expect(countMelds([row(2, 0), row(2, 4), row(3, 0)])).toEqual({ trio: 3, escala: 0 });
  });

  it('un trio de veritat al tauler és un trio', () => {
    const g = quietGrid();
    g[4]![2] = t('red', 7);
    g[4]![3] = t('blue', 7);
    g[4]![4] = t('black', 7);
    expect(countMelds(findMatches(g)).trio).toBeGreaterThanOrEqual(1);
  });

  it('el motor ho anota a cada pas de combinació', () => {
    const g = quietGrid();
    g[4]![2] = t('red', 7);
    g[4]![3] = t('blue', 7);
    g[4]![4] = t('orange', 2);
    g[5]![4] = t('black', 7);
    const r = playMove(g, { row: 4, col: 4 }, { row: 5, col: 4 }, createRng(5), { help: 0, mask: fullMask(), numbers: 9 });
    expect(r.used).toBe(true);
    expect(r.steps[0]!.melds?.trio).toBeGreaterThanOrEqual(1);
  });
});

describe('progrés dels objectius', () => {
  const before = quietGrid();
  const color = before[0]![0]!.kind === 'tile' ? before[0]![0]!.color : 'red';

  it('fitxes d’un color: les que desapareixen d’aquell color', () => {
    const o: Objective = { kind: 'color', amount: 10, color };
    const after = without(before, [
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
    ]);
    // A la fila 0, els colors van rotant: una de cada quatre és del color de la primera.
    expect(stepProgress(o, step(after), before, undefined, true)).toBe(1);
  });

  it('trios i escales: els del pas', () => {
    expect(stepProgress({ kind: 'trios', amount: 5 }, step(before, { melds: { trio: 2, escala: 1 } }), before, undefined, false)).toBe(2);
    expect(stepProgress({ kind: 'escales', amount: 5 }, step(before, { melds: { trio: 2, escala: 1 } }), before, undefined, false)).toBe(1);
  });

  it('sortida de 30: només el primer pas d’una jugada, si el que s’esborra suma 30 o més', () => {
    const g = emptyGrid();
    const big = [t('red', 9), t('blue', 9), t('black', 9), t('orange', 3)];
    big.forEach((p, i) => (g[0]![i] = p));
    const small = emptyGrid();
    const o: Objective = { kind: 'sortida', amount: 1 };
    expect(stepProgress(o, step(small), g, undefined, true)).toBe(1);
    expect(stepProgress(o, step(small), g, undefined, false)).toBe(0);
    const g2 = emptyGrid();
    [t('red', 9), t('blue', 9), t('black', 9)].forEach((p, i) => (g2[0]![i] = p));
    expect(stepProgress(o, step(small), g2, undefined, true)).toBe(0);
    // En una jugada, el primer pas en treu poc (el 3) i el segon (la cadena) no compta, encara que sumi 27.
    expect(moveProgress(o, [step(without(g, [[0, 3]])), step(small)], g, undefined)).toEqual([0, 0]);
    expect(moveProgress(o, [step(small)], g, undefined, false)).toEqual([0]);
  });

  it('comodins: els que s’esborren', () => {
    const g = emptyGrid();
    g[0]![0] = t('red', 1, 'comodi');
    g[0]![1] = t('red', 2);
    expect(stepProgress({ kind: 'comodins', amount: 2 }, step(emptyGrid()), g, undefined, false)).toBe(1);
  });

  it('rajoles brutes: les que es netegen', () => {
    const cells = emptyCells();
    cells[0]![0] = { kind: 'bruta' };
    cells[0]![1] = { kind: 'bruta' };
    const clean = emptyCells();
    clean[0]![1] = { kind: 'bruta' };
    expect(stepProgress({ kind: 'rajoles', amount: 2 }, step(before, { cells: clean }), before, cells, false)).toBe(1);
    expect(presentFor('rajoles', before, cells)).toBe(2);
  });

  it('els efectes de final de moviment no compten (el martell, sí)', () => {
    const after = without(before, [[0, 0]]);
    const o: Objective = { kind: 'color', amount: 3, color };
    expect(stepProgress(o, step(after, { kind: 'event', events: ['font'] }), before, undefined, false)).toBe(0);
    expect(stepProgress(o, step(after, { kind: 'event', events: ['martell'] }), before, undefined, false)).toBe(1);
  });
});

describe('estrelles amb objectiu', () => {
  it('sense complir l’objectiu, cap; complert, ★ i les de punts per sobre', () => {
    const o: Objective = { kind: 'trios', amount: 5 };
    expect(starsWithObjective(3, o, 4)).toBe(0);
    expect(starsWithObjective(0, o, 5)).toBe(1);
    expect(starsWithObjective(2, o, 7)).toBe(2);
    expect(starsWithObjective(3, o, 5)).toBe(3);
    expect(starsWithObjective(2, null, 0)).toBe(2);
    expect(OBJECTIVE_POINTS).toBeLessThan(1);
  });
});

describe('objectius dels nivells', () => {
  const kindOf = (level: number) => objectiveKindFor(level, levelElements(level), levelLayout(level).family)?.kind ?? null;

  it('els dos primers nivells, el primer de cada sis i els de descans, sense objectiu', () => {
    for (const level of [1, 2, 6, 7, 12, 13, 60, 61]) expect(hasObjective(level)).toBe(false);
    for (const level of [3, 4, 5, 8, 9, 10, 11]) expect(hasObjective(level)).toBe(true);
  });

  it('cada tipus del Remigi s’estrena al seu nivell', () => {
    for (const [kind, level] of Object.entries(OBJECTIVE_DEBUT)) expect(kindOf(level)).toBe(kind);
  });

  it('és reproduïble i, quan ja n’hi ha més d’un, no repeteix el tipus del nivell anterior', () => {
    for (let level = 3; level <= 150; level++) expect(kindOf(level)).toBe(kindOf(level));
    for (let level = OBJECTIVE_DEBUT.escales + 1; level <= 150; level++) {
      const k = kindOf(level);
      if (k && ['trios', 'escales', 'color', 'sortida'].includes(k)) expect(k).not.toBe(kindOf(level - 1));
    }
  });

  it('cap sortida de 30 a les formes on gairebé no en surten (l’escala i la ziga-zaga)', () => {
    for (let level = 3; level <= 200; level++) {
      const family = levelLayout(level).family;
      if (family === 'escala' || family === 'ziga') expect(kindOf(level)).not.toBe('sortida');
    }
  });

  it('els dels elements, només als nivells que tenen l’element', () => {
    for (let level = 3; level <= 200; level++) {
      const k = kindOf(level);
      const els = levelElements(level);
      if (k === 'comodins') expect(els).toContain('comodi');
      if (k === 'gerros') expect(els).toContain('gerro');
      if (k === 'rajoles') expect(els).toContain('bruta');
    }
  });

  it('la quantitat creix amb els moviments i té un mínim', () => {
    const base = { kind: 'trios' as const, family: 'quadrat' as const, share: 0.6, present: 0 };
    expect(objectiveAmount({ ...base, moves: 25 })).toBeGreaterThan(objectiveAmount({ ...base, moves: 15 }));
    expect(objectiveAmount({ ...base, kind: 'sortida', moves: 1 })).toBe(1);
    expect(objectiveAmount({ ...base, kind: 'color', moves: 1 })).toBe(6);
    // Gerros i rajoles: tots els del tauler; comodins, com a molt 3.
    expect(objectiveAmount({ ...base, kind: 'gerros', moves: 20, present: 2 })).toBe(2);
    expect(objectiveAmount({ ...base, kind: 'comodins', moves: 20, present: 5 })).toBe(3);
  });

  it('un nivell real: l’objectiu i la quantitat surten del tauler', () => {
    for (const level of [3, 5, 8, 11, 14, 20, 45, 58]) {
      const { grid, cells, layout } = createLevelBoard(levelLayout(level), createRng(level));
      const o = levelObjective({ level, family: layout.family, elements: layout.elements, grid, cells, moves: 20, share: 0.6 });
      expect(o).not.toBeNull();
      expect(o!.amount).toBeGreaterThan(0);
      if (o!.kind === 'color') expect(o!.color).toBeTruthy();
      if (o!.kind === 'gerros' || o!.kind === 'rajoles' || o!.kind === 'comodins') expect(presentFor(o!.kind, grid, cells)).toBeGreaterThan(0);
    }
  });
});

describe('textos i desat', () => {
  it('diu què cal fer i què falta, en català', () => {
    expect(objectiveText({ kind: 'trios', amount: 8 })).toBe('Fes 8 trios');
    expect(objectiveText({ kind: 'trios', amount: 1 })).toBe('Fes 1 trio');
    expect(objectiveText({ kind: 'color', amount: 20, color: 'orange' })).toBe('Baixa 20 fitxes grogues');
    expect(objectiveText({ kind: 'sortida', amount: 2 })).toBe('Fes 2 sortides de 30');
    expect(objectiveText({ kind: 'rajoles', amount: 9 })).toBe('Neteja 9 rajoles brutes');
    expect(missingText({ kind: 'escales', amount: 5 }, 2)).toBe('2 escales');
    expect(missingText({ kind: 'color', amount: 5, color: 'blue' }, 1)).toBe('1 fitxa blava');
  });

  it('llegeix un objectiu desat i rebutja els que no valen', () => {
    expect(parseObjective({ kind: 'trios', amount: 8 })).toEqual({ kind: 'trios', amount: 8 });
    expect(parseObjective({ kind: 'color', amount: 8, color: 'blue' })).toEqual({ kind: 'color', amount: 8, color: 'blue' });
    expect(parseObjective({ kind: 'color', amount: 8 })).toBeNull();
    expect(parseObjective({ kind: 'punts', amount: 8 })).toBeNull();
    expect(parseObjective({ kind: 'trios', amount: 0 })).toBeNull();
    expect(parseObjective(null)).toBeNull();
  });

  it('una partida desada conserva l’objectiu i el que se n’ha fet', () => {
    const base = {
      grid: quietGrid(),
      rng: { s: 1, n: 0 },
      score: 10,
      movesLeft: 5,
      target: 1000,
      moves: 20,
      help: 0.1,
      hintsLeft: 1,
      mask: fullMask().map((r) => r.map((on) => (on ? '1' : '0')).join('')),
      numbers: 6,
    };
    const saved = parseGame(JSON.parse(JSON.stringify({ ...base, objective: { kind: 'escales', amount: 4 }, objectiveDone: 3 })));
    expect(saved?.objective).toEqual({ kind: 'escales', amount: 4 });
    expect(saved?.objectiveDone).toBe(3);
    // Les d'abans dels objectius, sense.
    expect(parseGame(JSON.parse(JSON.stringify(base)))?.objective).toBeUndefined();
  });
});
