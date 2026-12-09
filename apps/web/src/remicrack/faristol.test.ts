import { describe, expect, it } from 'vitest';
import { SIZE, createRng, emptyGrid, fullMask, type Grid, type Piece, type TilePiece } from './remicrack';
import { RACK_SIZE, canReplace, dealRack, hasRack, parseRack, placeFromRack, placementOk, rackPlacement, rackTargets, toRack } from './faristol';

let n = 0;
const t = (color: 'red' | 'blue' | 'black' | 'orange', value: number, extra: Partial<TilePiece> = {}): TilePiece => ({
  id: `t${++n}`,
  kind: 'tile',
  color,
  value,
  ...extra,
});

/** Un tauler ple sense cap combinació (el mateix patró que a `remicrack.test.ts`). */
function quietGrid(): Grid {
  const g = emptyGrid();
  const colors = ['red', 'blue', 'black', 'orange'] as const;
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) g[r]![c] = t(colors[(r + c) % 4]!, ((r * 2 + c * 3) % 2) * 3 + 1 + ((r + c) % 2 === 0 ? 0 : 1));
  return g;
}

const spawn = { help: 0, mask: fullMask(), numbers: 6 };

/** Un tauler quiet amb un trio a mig fer a la fila 4: el 7 vermell i el 7 blau, i a (4, 4) una fitxa que no hi va. */
function almostTrio(): Grid {
  const g = quietGrid();
  g[4]![2] = t('red', 6);
  g[4]![3] = t('blue', 6);
  g[4]![4] = t('orange', 1);
  return g;
}

describe('faristol', () => {
  it('reparteix tres fitxes de colors diferents, sempre igual per a la mateixa llavor', () => {
    const rack = dealRack(42, 3);
    expect(rack.tiles).toHaveLength(RACK_SIZE);
    expect(new Set(rack.tiles.map((p) => p.color)).size).toBe(RACK_SIZE);
    expect(rack.tiles.every((p) => p.value >= 1 && p.value <= 3)).toBe(true);
    expect(rack).toEqual(dealRack(42, 3));
    expect(rack.opened).toBe(false);
    expect(rack).not.toHaveProperty('usesLeft');
    // Des del primer nivell.
    expect(hasRack(1)).toBe(true);
    expect(hasRack(0)).toBe(false);
  });

  it('només substitueix fitxes normals (o un comodí), no daus ni fitxes amb gel o cadena', () => {
    expect(canReplace(t('red', 1))).toBe(true);
    expect(canReplace(t('red', 1, { special: 'comodi' }))).toBe(true);
    expect(canReplace(t('red', 1, { special: 'bomba' }))).toBe(false);
    expect(canReplace(t('red', 1, { guard: 'gel' }))).toBe(false);
    expect(canReplace(t('red', 1, { guard: 'cadena' }))).toBe(false);
    expect(canReplace({ id: 'd', kind: 'die', face: 2 } as Piece)).toBe(false);
  });

  it('diu si combina i què suma d’entrada (la fila sencera)', () => {
    const g = almostTrio();
    const p = rackPlacement(g, { row: 4, col: 4 }, t('black', 6), spawn.mask);
    expect(p?.combines).toBe(true);
    expect(p?.lines).toBe(1);
    // La fila sencera s'esborra: la suma és la de les nou fitxes, amb el 6 negre posat.
    const row = [...g[4]!];
    row[4] = t('black', 6);
    expect(p?.value).toBe(row.reduce((s, q) => s + (q?.kind === 'tile' ? q.value : 0), 0));
  });

  it('sense haver sortit cal 30; després, n’hi ha prou que combini', () => {
    expect(placementOk({ combines: true, value: 29, lines: 1 }, false)).toBe(false);
    expect(placementOk({ combines: true, value: 30, lines: 1 }, false)).toBe(true);
    expect(placementOk({ combines: true, value: 12, lines: 1 }, true)).toBe(true);
    expect(placementOk({ combines: false, value: 40, lines: 0 }, true)).toBe(false);
  });

  it('baixar una fitxa: la del tauler va al faristol i la jugada es resol', () => {
    const g = almostTrio();
    const tile = t('black', 6);
    const value = rackPlacement(g, { row: 4, col: 4 }, tile, spawn.mask)!.value;
    const r = placeFromRack(g, { row: 4, col: 4 }, tile, createRng(3), spawn, value < 30);
    expect(r.used).toBe(true);
    expect(r.replaced).toMatchObject({ color: 'orange', value: 1 });
    expect(r.placed[4]![4]).toBe(tile);
    expect(r.steps[0]!.melds?.trio).toBeGreaterThanOrEqual(1);
    expect(r.points).toBeGreaterThan(0);
    // Sense haver sortit i sense arribar a 30, no s'hi val.
    if (value < 30) expect(placeFromRack(g, { row: 4, col: 4 }, tile, createRng(3), spawn, false).used).toBe(false);
  });

  it('les caselles on es pot baixar una fitxa', () => {
    const targets = rackTargets(almostTrio(), t('black', 6), spawn.mask);
    expect(targets.some(({ pos }) => pos.row === 4 && pos.col === 4)).toBe(true);
    expect(targets.every(({ placement }) => placement.combines)).toBe(true);
  });

  it('el comodí del tauler va al faristol com a comodí; les altres, com a fitxa normal', () => {
    expect(toRack(t('red', 2, { special: 'comodi' }), 0, 1)).toMatchObject({ special: 'comodi', color: 'red', value: 2 });
    expect(toRack(t('blue', 3, { count: 4 }), 1, 2)).toEqual({ id: 'f1-2', kind: 'tile', color: 'blue', value: 3 });
  });

  it('llegeix un faristol desat i rebutja els que no valen', () => {
    const rack = dealRack(7, 3);
    expect(parseRack(JSON.parse(JSON.stringify(rack)), 3)).toEqual(rack);
    // Un faristol desat amb el límit de baixades d'abans també val (ara no n'hi ha).
    expect(parseRack({ ...rack, usesLeft: 0 }, 3)).toEqual(rack);
    expect(parseRack({ ...rack, tiles: rack.tiles.slice(0, 2) }, 3)).toBeNull();
    expect(parseRack({ ...rack, tiles: [{ color: 'red', value: 9 }, ...rack.tiles.slice(1)] }, 3)).toBeNull();
    expect(parseRack(null, 3)).toBeNull();
  });
});
