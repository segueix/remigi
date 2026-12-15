import { describe, expect, it } from 'vitest';
import type { JokerTile, NumberTile, TileColor } from '@remigi/core';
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
  NO_BURST,
  addDropClick,
  burstStillValid,
  JOKER_CHANCE,
  canBeGroup,
  canBeRun,
  findTile,
  isEscala,
  isTrio,
  landingRow,
  levelFor,
  randomTile,
  createTileBag,
  createFestiveTileBag,
  clearPlan,
  findBulbLines,
  isBulb,
  type ChristmasBulb,
  BAG_SIZE,
  resolveAll,
  swapTiles,
  usefulSwap,
  type Grid,
} from './tretigis';

let n = 0;
const t = (color: TileColor, value: number): NumberTile => ({ id: `t${++n}`, kind: 'number', color, value });
const J = (): JokerTile => ({ id: `j${++n}`, kind: 'joker' });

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

describe('Tretigis: comodins', () => {
  it('surten en la proporció del sac amb les fitxes de l’1 al 6: 2 de cada 50', () => {
    expect(JOKER_CHANCE).toBeCloseTo(0.04);
    let i = 0;
    const seq = [0.01, 0.5, 0.5];
    expect(randomTile(() => seq[i++ % 3]!).kind).toBe('joker');
    expect(randomTile(() => 0.5).kind).toBe('number');
  });

  it('el comodí fa de la fitxa que falta en un trio', () => {
    expect(isTrio(t('red', 4), J(), t('black', 4))).toBe(true);
    expect(isTrio(J(), J(), t('blue', 2))).toBe(true);
    expect(isTrio(t('red', 4), J(), t('red', 4))).toBe(false);
    expect(isTrio(t('red', 4), J(), t('black', 5))).toBe(false);
  });

  it('el comodí fa del número que toca en una escala, pujant o baixant, dins de l’1 al 6', () => {
    expect(isEscala(t('blue', 3), J(), t('blue', 5))).toBe(true);
    expect(isEscala(J(), t('blue', 5), t('blue', 4))).toBe(true);
    expect(isEscala(t('blue', 5), t('blue', 6), J())).toBe(false); // hauria de ser un 7
    expect(isEscala(J(), t('blue', 1), t('blue', 2))).toBe(false); // hauria de ser un 0
    expect(isEscala(t('blue', 3), J(), t('red', 5))).toBe(false);
    expect(canBeRun([J(), t('orange', 2), J(), t('orange', 4)])).toBe(true);
    expect(canBeGroup([J(), t('orange', 2), t('red', 2), t('blue', 2)])).toBe(true);
    expect(canBeGroup([J(), J(), J(), J(), J()])).toBe(false);
  });

  it('un comodí en un grup que es pot eliminar desapareix sol amb la resta', () => {
    const g = grid4();
    put(g, 3, 0, t('red', 6));
    const joker = J();
    g[3]![1] = joker;
    put(g, 3, 2, t('orange', 6));
    const steps = resolveAll(g);
    expect(steps).toHaveLength(1);
    expect(findTile(steps[0]!.grid, joker.id)).toBeNull();
  });

  it('el comodí es pot moure com qualsevol fitxa', () => {
    const g = grid4();
    const joker = J();
    g[3]![0] = joker;
    put(g, 3, 1, t('red', 1));
    expect(findTile(swapTiles(g, { row: 3, col: 0 }, { row: 3, col: 1 })!, joker.id)).toEqual({ row: 3, col: 1 });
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
    const values = new Set(
      Array.from({ length: 400 }, () => randomTile()).flatMap((tile) => (tile.kind === 'number' ? [tile.value] : [])),
    );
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

describe('Tretigis: deixar anar fitxes amb clics', () => {
  it('un clic és una fitxa; clics seguits en sumen més, en ordre', () => {
    let b = addDropClick(NO_BURST, 1000);
    expect(b.pending).toBe(1);
    b = { ...b, pending: b.pending - 1 }; // la primera ja ha caigut
    b = addDropClick(b, 1200); // doble clic
    expect(b.pending).toBe(1);
    b = addDropClick(b, 1450); // triple clic
    expect(b.pending).toBe(2);
  });

  it('un clic més tard comença una ràfega nova d’una sola fitxa', () => {
    const b = addDropClick({ pending: 3, last: 1000 }, 1000 + 401);
    expect(b.pending).toBe(1);
  });

  it('si la fitxa següent triga massa a sortir, els clics pendents es perden', () => {
    expect(burstStillValid({ pending: 1, last: 1000 }, 2000)).toBe(true);
    expect(burstStillValid({ pending: 1, last: 1000 }, 4000)).toBe(false);
    expect(burstStillValid({ pending: 0, last: 1000 }, 1001)).toBe(false);
  });
});

describe('el sac del Tretigis', () => {
  it('cada tanda de 50 fitxes té la proporció exacta del Remigi de l’1 al 6', () => {
    expect(BAG_SIZE).toBe(50);
    const draw = createTileBag();
    for (let round = 0; round < 5; round++) {
      const tiles = Array.from({ length: BAG_SIZE }, draw);
      const colors = new Map<string, number>();
      const values = new Map<number, number>();
      let jokers = 0;
      for (const tile of tiles) {
        if (tile.kind === 'joker') jokers++;
        else {
          colors.set(tile.color, (colors.get(tile.color) ?? 0) + 1);
          values.set(tile.value, (values.get(tile.value) ?? 0) + 1);
        }
      }
      expect(jokers).toBe(2);
      expect([...colors.values()]).toEqual([12, 12, 12, 12]);
      expect([...values.keys()].sort()).toEqual([1, 2, 3, 4, 5, 6]);
      expect(new Set(values.values())).toEqual(new Set([8]));
      expect(new Set(tiles.map((t) => t.id)).size).toBe(BAG_SIZE);
    }
  });

  it('surt barrejat (no sempre en el mateix ordre)', () => {
    const a = Array.from({ length: 20 }, createTileBag()).map((t) => (t.kind === 'joker' ? '★' : `${t.color}${t.value}`));
    const b = Array.from({ length: 20 }, createTileBag()).map((t) => (t.kind === 'joker' ? '★' : `${t.color}${t.value}`));
    expect(a).not.toEqual(b);
  });
});

describe('Tretigis: boles de Nadal', () => {
  const bulb = (color: TileColor): ChristmasBulb => ({ ...t(color, 0), bombeta: true });
  it('afegeix una bola del color triat al sac', () => {
    expect(isBulb(createFestiveTileBag(() => 0)())).toBe(true);
    expect(isBulb(createFestiveTileBag(() => 0.5)())).toBe(false);
  });
  it('esborra tota la fila i suma només els números, també els altres colors', () => {
    const g = grid4();
    g[3] = [t('red', 3), bulb('orange'), t('blue', 3), t('blue', 6)];
    const plan = clearPlan(g, 3);
    expect(plan.lines).toEqual([{ axis: 'row', index: 3, origin: 1 }]);
    expect(plan.points).toBe(12);
    expect(plan.removed).toHaveLength(4);
    expect(resolveAll(g)[0]!.grid).toEqual(grid4());
  });
  it('creu: suma les dues direccions i no duplica les caselles', () => {
    const g = grid4();
    g[1]![1] = bulb('blue');
    g[0]![1] = t('blue', 1);
    g[2]![1] = t('blue', 3);
    g[1]![0] = t('orange', 1);
    g[1]![2] = t('red', 1);
    g[1]![3] = t('red', 6);
    g[3]![1] = J();
    const plan = clearPlan(g, 1);
    expect(plan.lines.map(l => l.axis)).toEqual(['row', 'column']);
    expect(plan.points).toBe(12);
    expect(plan.removed).toHaveLength(7);
  });
  it('no activa amb números no consecutius, colors incompatibles o veïns en cantonada', () => {
    const g = grid4();
    g[3] = [t('blue', 1), bulb('red'), t('blue', 3), t('red', 4)];
    g[2]![1] = t('red', 4);
    expect(findBulbLines(g)).toEqual([]);
    expect(findMatches(g)).toEqual([]);
  });
  it('activa una escala descendent del mateix color a un costat de la bola', () => {
    const g = grid4();
    g[3] = [bulb('red'), t('red', 5), t('red', 4), null];
    expect(findBulbLines(g)).toEqual([{ axis: 'row', index: 3, origin: 0 }]);
  });
  it('activa una parella vertical del mateix número i colors diferents', () => {
    const g = grid4();
    g[0]![0] = bulb('orange');
    g[1]![0] = t('blue', 4);
    g[2]![0] = t('red', 4);
    expect(findBulbLines(g)).toEqual([{ axis: 'column', index: 0, origin: 0 }]);
  });
  it('rebutja colors repetits i accepta comodins com al RemiCrack', () => {
    const g = grid4();
    g[3] = [bulb('red'), t('red', 3), t('blue', 3), null];
    expect(findBulbLines(g)).toEqual([]);
    g[3] = [bulb('red'), t('blue', 3), J(), null];
    expect(findBulbLines(g)).toHaveLength(1);
    g[3] = [bulb('red'), t('blue', 3), bulb('orange'), null];
    expect(findBulbLines(g)).toHaveLength(1);
  });
  it('respecta la posició, el color i els límits de les escales', () => {
    const g = grid4();
    g[3] = [t('red', 1), bulb('red'), t('red', 3), null];
    expect(findBulbLines(g)).toHaveLength(1);
    g[3] = [t('red', 2), bulb('red'), t('red', 3), null];
    expect(findBulbLines(g)).toEqual([]);
    g[3] = [t('red', 2), t('red', 3), bulb('blue'), null];
    expect(findBulbLines(g)).toEqual([]);
    g[3] = [t('red', 5), t('red', 6), bulb('red'), null];
    expect(findBulbLines(g)).toEqual([]);
    g[3] = [t('red', 1), t('red', 2), bulb('red'), null];
    expect(findBulbLines(g)).toHaveLength(1);
  });
  it('manté les combinacions normals independents i les cadenes', () => {
    const g = grid4();
    g[3] = [t('red', 1), bulb('red'), t('red', 3), t('blue', 4)];
    g[2] = [t('blue', 1), t('black', 1), t('orange', 1), null];
    expect(clearPlan(g, 2).points).toBe(68);
  });
});
