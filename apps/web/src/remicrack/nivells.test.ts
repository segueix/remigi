import { describe, expect, it } from 'vitest';
import {
  MAX_NUMBER,
  SIZE,
  activeRuns,
  applyGravity,
  clearSet,
  countActive,
  countDice,
  createBoard,
  createRng,
  emptyGrid,
  findMatches,
  fullMask,
  moveKind,
  nextRandom,
  playMove,
  refill,
  scoringMoves,
  type Grid,
  type Mask,
  type Piece,
} from './remicrack';
import {
  BOARD,
  CHAPTER_LENGTH,
  FAMILY_NUMBERS,
  GENERATOR_VERSION,
  familyLayout,
  generatorVersionAt,
  shapesFor,
  SHAPE_ORDER,
  createLevelBoard,
  levelLayout,
  maskSize,
  maskToRows,
  reserveLayout,
  rowsToMask,
  sameMask,
  validMask,
  veryHardNumbers,
  isSupercrack,
  familyCells,
  maxNumbersFor,
  randomBoardLevel,
  RANDOM_BOARD_SPAN,
} from './nivells';
import { parseGame } from './desat';
import { START_PROGRESS, afterLevel, levelParams, rhythmOf } from './dificultat';

let n = 0;
const t = (color: 'red' | 'blue' | 'black' | 'orange', value: number): Piece => ({ id: `t${++n}`, kind: 'tile', color, value });
const d = (face: number): Piece => ({ id: `d${++n}`, kind: 'die', face });

/** Un tauler ple (dins la màscara) sense cap combinació. */
function quietGrid(mask: Mask = fullMask()): Grid {
  const g = emptyGrid();
  const colors = ['red', 'blue', 'black', 'orange'] as const;
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++)
      if (mask[r]![c]) g[r]![c] = t(colors[(r + c) % 4]!, ((r * 2 + c * 3) % 2) * 3 + 1 + ((r + c) % 2 === 0 ? 0 : 1));
  return g;
}

/** Les caselles actives tenen peça i els buits no. */
function fitsMask(grid: Grid, mask: Mask) {
  return grid.every((row, r) => row.every((p, c) => (mask[r]![c] ? p !== null : p === null)));
}

describe('generació de nivells', () => {
  it('és reproduïble a partir del nivell i de la versió', () => {
    for (const level of [1, 7, 12, 23, 58, 99]) {
      const a = levelLayout(level);
      const b = levelLayout(level, GENERATOR_VERSION);
      expect(maskToRows(a.mask)).toEqual(maskToRows(b.mask));
      expect(a.family).toBe(b.family);
      expect(a.params).toEqual(b.params);
      expect(a.chapter).toBe(Math.ceil(level / CHAPTER_LENGTH));
    }
  });

  it('el nivell 1 és el quadrat de 8×8; els nivells 1–18 segueixen les 18 formes en ordre', () => {
    const first = levelLayout(1);
    expect(first.family).toBe('quadrat');
    expect(maskSize(first.mask)).toBe(BOARD);
    expect(countActive(first.mask)).toBe(64);
    expect(first.numbers).toBe(3);
    expect(Array.from({ length: 18 }, (_, i) => levelLayout(i + 1).family)).toEqual(SHAPE_ORDER.slice(0, 18));
    // La fila i la columna de més de la graella del motor no s'usen mai.
    for (let level = 1; level <= 60; level++) expect(maskSize(levelLayout(level).mask), `nivell ${level}`).toBe(BOARD);
  });

  it('el nivell 10 és «El pont»: dues ales unides per dues files centrals completes', () => {
    const pont = levelLayout(10);
    expect(pont.name).toBe('El pont');
    expect(pont.numbers).toBe(3);
    expect(maskToRows(pont.mask)).toEqual([
      '111001110',
      '111001110',
      '111001110',
      '111111110',
      '111111110',
      '111001110',
      '111001110',
      '111001110',
      '000000000',
    ]);
  });

  it('a partir del nivell 19, cada volta de 18 nivells remena les formes: totes surten un cop (versió 3)', () => {
    for (let round = 1; round <= 5; round++) {
      const families = Array.from({ length: 18 }, (_, i) => levelLayout(round * 18 + i + 1, 3).family);
      expect(new Set(families).size).toBe(18);
    }
    // Les voltes no són totes iguals.
    const order = (round: number) => Array.from({ length: 18 }, (_, i) => levelLayout(round * 18 + i + 1, 3).family).join();
    expect(order(1)).not.toBe(order(2));
  });

  it('les formes noves del mes entren a la baralla el dia del calendari, i les d’abans no canvien', () => {
    expect(generatorVersionAt(new Date(2026, 11, 31, 23, 59))).toBe(3);
    expect(generatorVersionAt(new Date(2027, 0, 1, 0, 1))).toBe(4);
    expect(shapesFor(3)).toHaveLength(18);
    expect(shapesFor(4)).toEqual([...SHAPE_ORDER.slice(0, 18), 'corona', 'campana']);
    for (const f of ['corona', 'campana'] as const) expect(validMask(familyLayout(f).mask), f).toBe(true);
    // Amb la versió 4, voltes de 20 a partir del 19: totes les formes, un cop cada una.
    for (let round = 0; round < 4; round++) {
      const families = Array.from({ length: 20 }, (_, i) => levelLayout(19 + round * 20 + i, 4).family);
      expect(new Set(families).size).toBe(20);
    }
    // Els nivells 1–18 i els elements de cada nivell no canvien amb la versió 4.
    for (let level = 1; level <= 120; level++) {
      if (level <= 18) expect(levelLayout(level, 4).family).toBe(levelLayout(level, 3).family);
      expect(levelLayout(level, 4).elements).toEqual(levelLayout(level, 3).elements);
    }
  });

  it('la forma de reserva és vàlida', () => {
    expect(validMask(reserveLayout(1).mask)).toBe(true);
    expect(validMask(fullMask())).toBe(true);
    // Una forma partida en dues no ho és.
    const split = fullMask().map((row) => row.map((_, c) => c !== 4));
    expect(validMask(split)).toBe(false);
  });

  it('la màscara es desa com a files i es torna a llegir', () => {
    const mask = levelLayout(10).mask;
    expect(sameMask(rowsToMask(maskToRows(mask))!, mask)).toBe(true);
    expect(rowsToMask(['1'])).toBeNull();
  });
});

describe('formes i regles', () => {
  const pont = levelLayout(10).mask;

  it('la gravetat actua dins de cada tram vertical i entren peces per la capçalera de cada tram', () => {
    // Una columna amb un buit a les files 3–4: dos trams (0–2 i 5–8).
    const mask = fullMask();
    mask[3]![0] = false;
    mask[4]![0] = false;
    const g = quietGrid(mask);
    const top = g[0]![0]!;
    const above = g[1]![0]!;
    g[2]![0] = null; // forat al tram de dalt
    g[8]![0] = null; // forat al tram de baix
    const fallen = applyGravity(g, mask);
    // Al tram de dalt, les peces cauen fins a la fila 2 i no travessen el buit.
    expect(fallen[2]![0]).toBe(above);
    expect(fallen[1]![0]).toBe(top);
    expect(fallen[0]![0]).toBeNull();
    expect(fallen[3]![0]).toBeNull();
    expect(fallen[4]![0]).toBeNull();
    // Al tram de baix, la capçalera (fila 5) queda buida.
    expect(fallen[5]![0]).toBeNull();
    const added = refill(fallen, createRng(3), { help: 0, mask });
    expect(added).toEqual(expect.arrayContaining([{ row: 0, col: 0 }, { row: 5, col: 0 }]));
    expect(added.some((p) => !mask[p.row]![p.col])).toBe(false);
    expect(fitsMask(fallen, mask)).toBe(true);
  });

  it('un buit talla l’adjacència: no hi ha combinacions, tocs ni pistes que el travessin', () => {
    const mask = fullMask();
    mask[0]![3] = false;
    const g = quietGrid(mask);
    // 2 2 · 2: el buit separa les peces.
    g[0]![1] = t('red', 2);
    g[0]![2] = t('blue', 2);
    g[0]![4] = t('black', 2);
    expect(findMatches(g).filter((m) => m.cells.some((p) => p.row === 0 && p.col === 3))).toHaveLength(0);
    expect(moveKind(g, { row: 0, col: 2 }, { row: 0, col: 3 }, mask)).toBe('invalid');
    expect(moveKind(g, { row: 0, col: 4 }, { row: 0, col: 3 }, mask)).toBe('invalid');
    for (const [a, b] of scoringMoves(g, mask)) {
      expect(mask[a.row]![a.col] && mask[b.row]![b.col]).toBe(true);
    }
  });

  it('el raig esborra totes les caselles actives de la línia, també a l’altra banda d’un buit, i la compta una vegada', () => {
    const g = quietGrid(pont);
    // Una escala vertical a la columna 2 (files 2–4) amb un dau al mig.
    g[2]![2] = t('red', 3);
    g[3]![2] = d(4);
    g[4]![2] = t('red', 5);
    const matches = findMatches(g).filter((m) => m.dir === 'col' && m.cells[0]!.col === 2);
    expect(matches.length).toBeGreaterThan(0);
    const set = clearSet(g, matches);
    expect(set.lines.filter((l) => l === 'c2')).toHaveLength(1);
    // El raig del dau, perpendicular, recorre tota la fila 3 del pont, d'ala a ala.
    expect(set.dieLines).toEqual(['r3']);
    for (let c = 0; c < BOARD; c++) expect(set.removed).toContainEqual({ row: 3, col: c });
    expect(set.removed.every((p) => pont[p.row]![p.col])).toBe(true);
    // Una fila amb un buit al mig: el raig salta el buit i arriba a l'altra banda; només es dibuixa als trams actius.
    expect(activeRuns(pont, 'r0')).toEqual([
      { from: 0, to: 2 },
      { from: 5, to: 7 },
    ]);
    const rowSet = clearSet(g, [{ kind: 'trio', dir: 'row', cells: [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }] }]);
    expect(rowSet.removed).toHaveLength(6);
    expect(rowSet.removed).toContainEqual({ row: 0, col: 7 });
  });

  it('dos daus junts i les cascades respecten la màscara', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const rng = createRng(seed);
      let g = createBoard(rng, { mask: pont, numbers: 4 });
      for (let m = 0; m < 12; m++) {
        const options = scoringMoves(g, pont);
        expect(options.length).toBeGreaterThan(0);
        const [a, b] = options[Math.floor(nextRandom(rng) * options.length)]!;
        const r = playMove(g, a, b, rng, { help: 0.1, mask: pont, numbers: 4 });
        for (const step of r.steps) {
          expect(fitsMask(step.grid, pont)).toBe(true);
          expect(step.removed.every((p) => pont[p.row]![p.col])).toBe(true);
        }
        g = r.grid;
        expect(fitsMask(g, pont)).toBe(true);
        expect(findMatches(g)).toHaveLength(0);
      }
    }
    const g = quietGrid(pont);
    g[3]![3] = d(3);
    g[3]![4] = d(5);
    const r = playMove(g, { row: 3, col: 3 }, { row: 3, col: 4 }, createRng(9), { help: 0, mask: pont });
    expect(r.steps[0]!.removed).toHaveLength(2 + 8);
    expect(r.steps[0]!.removed.every((p) => pont[p.row]![p.col])).toBe(true);
    expect(fitsMask(r.grid, pont)).toBe(true);
  });
});

describe('nivells Supercrack (més números)', () => {
  it('un de cada cinc nivells des del 15, amb 4, 5 o 6 números a l’atzar segons la mida del tauler', () => {
    const counts: Record<number, number> = { 4: 0, 5: 0, 6: 0 };
    for (let level = 1; level <= 600; level++) {
      const layout = levelLayout(level);
      const n = veryHardNumbers(level);
      expect(isSupercrack(level), `nivell ${level}`).toBe(level >= 15 && level % 5 === 0);
      expect(layout.numbers, `nivell ${level}`).toBe(n ?? 3);
      if (!n) continue;
      counts[n]!++;
      // Els petits, fins a l'1–4; els grans, fins a l'1–6.
      expect(n).toBeGreaterThanOrEqual(4);
      expect(n, `nivell ${level}, ${layout.family}`).toBeLessThanOrEqual(maxNumbersFor(familyCells(layout.family)));
      // Sempre el mateix per a cada nivell.
      expect(levelLayout(level).numbers).toBe(n);
      // No és mai de descans.
      expect(rhythmOf(level, n)).not.toBe('descans');
    }
    expect(maxNumbersFor(familyCells('escala'))).toBe(4);
    expect(maxNumbersFor(familyCells('cercle'))).toBe(5);
    expect(maxNumbersFor(familyCells('quadrat'))).toBe(6);
    for (const n of [4, 5, 6]) expect(counts[n], `1–${n}`).toBeGreaterThan(5);
  });

  it('l’objectiu té en compte els números i la mida del tauler', () => {
    const t = (family: 'rombe' | 'cercle' | 'quadrat', n: number) => levelParams(12, 0, family, 31, [], n).target;
    for (const family of ['rombe', 'cercle', 'quadrat'] as const) expect(t(family, 4), family).toBeLessThan(t(family, 3));
    // El factor el mesura el recalibratge: amb més números, l'objectiu no puja mai.
    expect(t('quadrat', 5)).toBeLessThanOrEqual(t('quadrat', 4));
    expect(t('quadrat', 6)).toBeLessThanOrEqual(t('quadrat', 5));
  });

  it('tots els taulers Supercrack es poden jugar: fitxes i daus dins del rang, i jugades', () => {
    for (let level = 15; level <= 315; level += 5) {
      const layout = levelLayout(level);
      for (const seed of [1, 2]) {
        const board = createLevelBoard(layout, createRng(level * 10 + seed));
        // Sense caure a la forma de reserva (que és de l'1 al 3).
        expect(board.layout.numbers, `nivell ${level}`).toBe(layout.numbers);
        for (const p of board.grid.flat()) {
          if (p?.kind === 'tile') expect(p.value).toBeLessThanOrEqual(layout.numbers);
          // Els daus de sis cares no ho porten escrit (són els de sempre).
          if (p?.kind === 'die') expect(p.faces ?? 6).toBeLessThanOrEqual(6);
        }
        expect(scoringMoves(board.grid, board.layout.mask, board.cells).length, `nivell ${level}`).toBeGreaterThan(0);
      }
    }
  }, 60_000);
});

describe('rang de números', () => {
  it('totes les formes van de l’1 al 3 i s’aplica a les fitxes i als daus, inicials i que entren', () => {
    expect(new Set(Object.values(FAMILY_NUMBERS))).toEqual(new Set([3]));
    const layout = levelLayout(10);
    expect(layout.numbers).toBe(3);
    const rng = createRng(77);
    let g = createLevelBoard(layout, rng).grid;
    const check = (grid: Grid) => {
      for (const row of grid)
        for (const p of row) {
          if (p?.kind === 'tile') expect(p.value).toBeLessThanOrEqual(layout.numbers);
          if (p?.kind === 'die') {
            expect(p.face).toBeLessThanOrEqual(layout.numbers);
            expect(p.faces).toBe(layout.numbers);
          }
        }
    };
    check(g);
    for (let m = 0; m < 15; m++) {
      const [a, b] = scoringMoves(g, layout.mask)[0]!;
      g = playMove(g, a, b, rng, { help: 0.3, mask: layout.mask, numbers: layout.numbers }).grid;
      check(g);
    }
  });
});

describe('desat i represa', () => {
  it('es reprèn durant una cascada: el tauler i l’estat aleatori són exactament els desats', () => {
    // Una jugada amb reacció en cadena; mentre s'anima, es desa el final de la jugada i l'atzar d'aquell moment.
    let found = false;
    for (let seed = 1; seed < 60 && !found; seed++) {
      const layout = levelLayout(10);
      const rng = createRng(seed);
      const grid = createLevelBoard(layout, rng).grid;
      for (const [a, b] of scoringMoves(grid, layout.mask)) {
        const probe = { ...rng };
        const result = playMove(grid, a, b, probe, { help: 0.1, mask: layout.mask, numbers: layout.numbers });
        if (result.steps.length < 2) continue;
        found = true;
        const saved = {
          grid: result.grid,
          rng: probe,
          score: result.points,
          movesLeft: 19,
          target: 5000,
          moves: 20,
          help: 0.1,
          hintsLeft: 1,
          stats: { lines: 2, dice: 0, maxChain: 2, bestMove: result.points, pieces: 10 },
          mask: maskToRows(layout.mask),
          numbers: layout.numbers,
          level: 10,
          family: layout.family,
          name: layout.name,
          version: GENERATOR_VERSION,
        };
        const back = parseGame(JSON.parse(JSON.stringify(saved)))!;
        expect(back).not.toBeNull();
        expect(back.grid).toEqual(result.grid);
        expect(back.rng).toEqual(probe);
        expect(sameMask(back.mask, layout.mask)).toBe(true);
        expect(back.numbers).toBe(3);
        expect(back.level).toBe(10);
        // Continuar des del desat dona el mateix que continuar sense tancar l'app.
        const [c, e] = scoringMoves(back.grid, back.mask)[0]!;
        const live = playMove(result.grid, c, e, { ...probe }, { help: 0.1, mask: layout.mask, numbers: layout.numbers });
        const resumed = playMove(back.grid, c, e, back.rng, { help: 0.1, mask: back.mask, numbers: back.numbers });
        expect(resumed.grid).toEqual(live.grid);
        expect(resumed.points).toBe(live.points);
        break;
      }
    }
    expect(found).toBe(true);
  });

  it('les partides antigues (sense màscara) es reprenen al quadrat de 9×9 amb l’1–6 i el que tenien desat', () => {
    const rng = createRng(11);
    const old = {
      grid: createBoard(rng),
      rng,
      score: 3210,
      movesLeft: 7,
      target: 6300,
      moves: 20,
      help: 0.15,
      hintsLeft: 2,
      stats: { lines: 9, dice: 2, maxChain: 3, bestMove: 1200, pieces: 80 },
    };
    const back = parseGame(JSON.parse(JSON.stringify(old)))!;
    expect(back).not.toBeNull();
    expect(sameMask(back.mask, fullMask())).toBe(true);
    expect(back.numbers).toBe(6);
    expect(back.family).toBeUndefined();
    expect(back).toMatchObject({ score: 3210, movesLeft: 7, hintsLeft: 2, target: 6300 });
    expect(back.grid).toEqual(old.grid);
    // Es pot continuar jugant fins al final en el quadrat original.
    let g = back.grid;
    for (let m = 0; m < back.movesLeft; m++) {
      const [a, b] = scoringMoves(g)[0]!;
      g = playMove(g, a, b, back.rng, { help: back.help, mask: back.mask, numbers: back.numbers }).grid;
      expect(fitsMask(g, fullMask())).toBe(true);
    }
  });

  it('una fitxa fora del rang del nivell o una peça en un buit fan descartar la partida', () => {
    const layout = levelLayout(10);
    const rng = createRng(4);
    const grid = createLevelBoard(layout, rng).grid;
    const base = { rng, score: 0, movesLeft: 20, target: 5000, moves: 20, help: 0, hintsLeft: 0, stats: {}, mask: maskToRows(layout.mask), numbers: 4 };
    expect(parseGame(JSON.parse(JSON.stringify({ ...base, grid })))).not.toBeNull();
    const inGap = grid.map((row) => [...row]);
    inGap[0]![4] = t('red', 1);
    expect(parseGame(JSON.parse(JSON.stringify({ ...base, grid: inGap })))).toBeNull();
    inGap[0]![4] = null;
    inGap[2]![8] = t('red', 1);
    expect(parseGame(JSON.parse(JSON.stringify({ ...base, grid: inGap })))).toBeNull();
    const outOfRange = grid.map((row) => [...row]);
    outOfRange[0]![0] = t('red', 6);
    expect(parseGame(JSON.parse(JSON.stringify({ ...base, grid: outOfRange })))).toBeNull();
    // Els daus: la cara ha de cabre a les seves cares; els desats d'abans (sense `faces`), sis.
    const dice = grid.map((row) => [...row]);
    dice[0]![0] = { id: 'dau', kind: 'die', face: 4, faces: 4 };
    expect(parseGame(JSON.parse(JSON.stringify({ ...base, grid: dice })))).not.toBeNull();
    dice[0]![0] = { id: 'dau', kind: 'die', face: 6 };
    expect(parseGame(JSON.parse(JSON.stringify({ ...base, grid: dice })))).not.toBeNull();
    dice[0]![0] = { id: 'dau', kind: 'die', face: 5, faces: 4 };
    expect(parseGame(JSON.parse(JSON.stringify({ ...base, grid: dice })))).toBeNull();
  });

  it('repetir un nivell ja superat no canvia el nivell ni la dificultat (només el rècord)', () => {
    const p = { ...START_PROGRESS, level: 13, step: 12, best: 100, recent: [1, 2] };
    expect(afterLevel(p, true, 5000, 12)).toEqual({ ...p, best: 5000 });
    expect(afterLevel(p, false, 50, 12)).toEqual(p);
    expect(afterLevel(p, true, 5000, 13).level).toBe(14);
  });

  it('sense cap estrella no es passa de nivell', () => {
    const p = { ...START_PROGRESS, level: 13, step: 12, best: 100, recent: [1, 2] };
    expect(afterLevel(p, false, 900, 13, 0).level).toBe(13);
    // Encara que es digui «guanyat», sense estrella no compta.
    const zero = afterLevel(p, true, 900, 13, 0);
    expect(zero.level).toBe(13);
    expect(zero.fails).toBe(1);
    expect(afterLevel(p, true, 5000, 13, 1).level).toBe(14);
  });
});

describe('recorregut dels nivells 1–120', () => {
  it('formes vàlides, la forma canvia a cada nivell, inicis vàlids i sense bloquejos', () => {
    let previous: Mask | null = null;
    const distinct = new Set<string>();
    for (let level = 1; level <= 120; level++) {
      const layout = levelLayout(level);
      expect(validMask(layout.mask), `nivell ${level}`).toBe(true);
      expect(layout.reserve, `nivell ${level}: forma de reserva`).toBeUndefined();
      if (previous) expect(sameMask(layout.mask, previous), `nivell ${level} repeteix la silueta`).toBe(false);
      if (level > 1) expect(layout.family, `nivell ${level} repeteix la forma`).not.toBe(levelLayout(level - 1).family);
      previous = layout.mask;
      distinct.add(maskToRows(layout.mask).join('/'));
      expect(levelParams(level - 1, 0, layout.family, level).target).toBeGreaterThan(0);

      const rng = createRng(level * 101);
      const { grid, layout: used } = createLevelBoard(layout, rng);
      expect(used.reserve, `nivell ${level}: tauler de reserva`).toBeUndefined();
      expect(fitsMask(grid, layout.mask)).toBe(true);
      expect(findMatches(grid), `nivell ${level}: combinació feta a l'inici`).toHaveLength(0);
      expect(scoringMoves(grid, layout.mask).length, `nivell ${level}: poques jugades`).toBeGreaterThanOrEqual(3);

      // Unes quantes jugades: després de cada una, el tauler queda quiet i amb joc.
      let g = grid;
      for (let m = 0; m < 4; m++) {
        const options = scoringMoves(g, layout.mask);
        expect(options.length > 0 || countDice(g) > 0, `nivell ${level}: bloquejat`).toBe(true);
        if (!options.length) break;
        const [a, b] = options[Math.floor(nextRandom(rng) * options.length)]!;
        g = playMove(g, a, b, rng, { help: 0.1, mask: layout.mask, numbers: layout.numbers }).grid;
        expect(findMatches(g)).toHaveLength(0);
        expect(fitsMask(g, layout.mask)).toBe(true);
      }
    }
    // Les 18 formes i, a partir de la segona volta, les variants de les que no són simètriques (mirall, capgirada).
    expect(distinct.size).toBeGreaterThan(18);
  }, 120_000);
});

describe("taulers a l'atzar (els dos daus del camí)", () => {
  it('surten dels últims nivells superats', () => {
    expect(randomBoardLevel(1, () => 0.5)).toBe(1);
    expect(randomBoardLevel(2, () => 0.99)).toBe(1);
    expect(randomBoardLevel(11, () => 0)).toBe(1);
    expect(randomBoardLevel(11, () => 0.9999)).toBe(10);
    expect(randomBoardLevel(101, () => 0)).toBe(101 - RANDOM_BOARD_SPAN);
    expect(randomBoardLevel(101, () => 0.9999)).toBe(100);
    for (let i = 0; i < 200; i++) {
      const l = randomBoardLevel(60);
      expect(l).toBeGreaterThanOrEqual(60 - RANDOM_BOARD_SPAN);
      expect(l).toBeLessThanOrEqual(59);
    }
  });
});
