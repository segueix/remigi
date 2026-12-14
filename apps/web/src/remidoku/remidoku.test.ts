import { describe, expect, it } from 'vitest';
import {
  COPIES,
  LEVELS,
  LEVEL_ORDER,
  applyHint,
  boardTiles,
  checkBoard,
  generatePuzzle,
  maximalRuns,
  moveTile,
  nextHint,
  rackIds,
  runStatus,
  sameTile,
  solveByLogic,
  tileKey,
  type Placement,
  type Puzzle,
  type RTile,
} from './remidoku';

const t = (c: RTile['c'], n: number): RTile => ({ c, n });

describe('combinacions', () => {
  it('reconeix trios, quartets i escales que pugen', () => {
    expect(runStatus([t('red', 5), t('blue', 5), t('orange', 5)], 9)).toBe('ok');
    expect(runStatus([t('red', 7), t('blue', 7), t('orange', 7), t('black', 7)], 9)).toBe('ok');
    expect(runStatus([t('blue', 3), t('blue', 4), t('blue', 5)], 9)).toBe('ok');
    expect(runStatus([t('red', 5), t('red', 6), t('red', 7), t('red', 8)], 9)).toBe('ok');
  });

  it('les escales han d’anar en ordre i els trios no poden repetir color', () => {
    expect(runStatus([t('blue', 5), t('blue', 3), t('blue', 4)], 9)).toBe('error');
    expect(runStatus([t('blue', 5), t('blue', 4), t('blue', 3)], 9)).toBe('error');
    expect(runStatus([t('red', 5), t('red', 5), t('blue', 5)], 9)).toBe('error');
  });

  it('una tira a mig fer és vàlida si encara pot acabar en combinació', () => {
    expect(runStatus([t('blue', 3), null, t('blue', 5)], 9)).toBe('partial');
    expect(runStatus([t('red', 4), null, t('orange', 4)], 9)).toBe('partial');
    expect(runStatus([t('blue', 3), null, t('red', 4)], 9)).toBe('error');
    // Una escala que s'hauria de sortir dels números del tauler.
    expect(runStatus([null, null, t('blue', 1)], 9)).toBe('partial'); // pot ser un trio
    expect(runStatus([null, t('blue', 2), t('blue', 1)], 9)).toBe('error');
    expect(runStatus([t('red', 8), null, null], 9)).toBe('partial');
    expect(runStatus([t('red', 8), t('red', 9), null], 9)).toBe('error');
  });

  it('una tira de cinc només pot ser escala', () => {
    expect(runStatus([t('red', 5), t('blue', 5), t('orange', 5), t('black', 5), null], 9)).toBe('error');
  });
});

/** Totes les solucions (fins a `limit`) repartint el faristol per les caselles buides. */
function countSolutions(p: Puzzle, limit = 2): number {
  const empty = p.open.map((o, c) => (o && !p.fixed.includes(c) ? c : -1)).filter((c) => c >= 0);
  const values: (RTile | null)[] = p.open.map((_, c) => (p.fixed.includes(c) ? p.solution[c] : null));
  const left = new Map<string, number>();
  for (const tile of p.pool) left.set(tileKey(tile), (left.get(tileKey(tile)) ?? 0) + 1);
  const keys = [...left.keys()];
  const cellRuns = p.open.map((_, c) => p.runs.filter((r) => r.includes(c)));
  let found = 0;
  const rec = (k: number) => {
    if (found >= limit) return;
    if (k === empty.length) return void found++;
    const cell = empty[k];
    for (const key of keys) {
      if (!left.get(key)) continue;
      const [c, n] = key.split(':');
      values[cell] = { c: c as RTile['c'], n: Number(n) };
      if (cellRuns[cell].every((run) => runStatus(run.map((x) => values[x]), p.maxN) !== 'error')) {
        left.set(key, left.get(key)! - 1);
        rec(k + 1);
        left.set(key, left.get(key)! + 1);
      }
      values[cell] = null;
    }
  };
  rec(0);
  return found;
}

const SEEDS = [11, 222, 3333];

describe.each(LEVEL_ORDER)('trencaclosques del nivell %s', (id) => {
  const level = LEVELS[id];
  const puzzles = SEEDS.map((s) => generatePuzzle(level, s));

  it('té la forma de mots encreuats: cap tira de 2 i cada casella en alguna combinació', () => {
    for (const p of puzzles) {
      expect(p.size).toBe(level.size);
      const runs = maximalRuns(p.open, p.size);
      for (const run of runs) expect(run.length === 1 || (run.length >= 3 && run.length <= level.maxRun)).toBe(true);
      p.open.forEach((o, c) => {
        if (o) expect(p.runs.some((r) => r.includes(c))).toBe(true);
      });
    }
  });

  it('la solució fa totes les combinacions i no fa servir més de dues còpies de cap fitxa', () => {
    for (const p of puzzles) {
      for (const run of p.runs) expect(runStatus(run.map((c) => p.solution[c]), p.maxN)).toBe('ok');
      const count = new Map<string, number>();
      for (const tile of p.solution) if (tile) count.set(tileKey(tile), (count.get(tileKey(tile)) ?? 0) + 1);
      for (const n of count.values()) expect(n).toBeLessThanOrEqual(COPIES);
      for (const tile of p.solution) if (tile) expect(tile.n).toBeLessThanOrEqual(level.maxN);
    }
  });

  it('es resol raonant, sense provar a cegues, i la deducció arriba a la solució', () => {
    for (const p of puzzles) {
      const { solved, steps } = solveByLogic(p, level.deep);
      expect(solved).toBe(true);
      for (const step of steps) expect(sameTile(step.tile, p.solution[step.cell])).toBe(true);
    }
  });

  it('és sempre el mateix per a la mateixa llavor', () => {
    const again = generatePuzzle(level, SEEDS[0]);
    expect(again.open).toEqual(puzzles[0].open);
    expect(again.solution).toEqual(puzzles[0].solution);
    expect(again.fixed).toEqual(puzzles[0].fixed);
    expect(again.start).toEqual(puzzles[0].start);
  });

  it('les trampes fan combinació en un lloc que no és el seu', () => {
    for (const p of puzzles) {
      expect(p.traps.length).toBeLessThanOrEqual(level.traps);
      const tiles = boardTiles(p, p.start);
      for (const cell of p.traps) {
        expect(sameTile(tiles[cell], p.solution[cell])).toBe(false);
        for (const run of p.runs.filter((r) => r.includes(cell)))
          expect(runStatus(run.map((c) => tiles[c]), p.maxN)).not.toBe('error');
      }
      for (const [cell, id] of Object.entries(p.start))
        if (!p.traps.includes(Number(cell))) expect(sameTile(p.pool[id], p.solution[Number(cell)])).toBe(true);
    }
  });

  it('seguint les pistes de la partida (amb trampes i tot) s’arriba al final', () => {
    for (const p of puzzles) {
      let placed: Placement = { ...p.start };
      for (let i = 0; i < 200; i++) {
        const hint = nextHint(p, placed);
        if (hint.kind === 'resolt') break;
        if (hint.kind === 'error') {
          if (hint.cell === null) throw new Error('Una tira no lliga sense cap fitxa mal posada');
          placed = moveTile(p, placed, placed[hint.cell], 'rack');
        } else if (hint.kind === 'fora-de-lloc') {
          placed = moveTile(p, placed, placed[hint.cell], 'rack');
        } else placed = applyHint(p, placed, hint.cell, hint.tile);
      }
      expect(checkBoard(p, placed).solved).toBe(true);
      expect(rackIds(p, placed)).toEqual([]);
    }
  });
});

describe('una sola solució', () => {
  it.each(['aprenent', 'facil', 'normal'] as const)('al nivell %s, buscant-les totes', (id) => {
    for (const s of SEEDS) expect(countSolutions(generatePuzzle(LEVELS[id], s))).toBe(1);
  });
});

describe('moure fitxes', () => {
  const p = generatePuzzle(LEVELS.facil, 5);
  const empty = p.open.map((o, c) => (o && !p.fixed.includes(c) && p.start[c] === undefined ? c : -1)).filter((c) => c >= 0);
  const [a, b] = empty;
  const [x, y] = rackIds(p, p.start);

  it('del faristol a una casella buida, i de tornada', () => {
    let placed = moveTile(p, p.start, x, a);
    expect(placed[a]).toBe(x);
    expect(rackIds(p, placed)).not.toContain(x);
    placed = moveTile(p, placed, x, 'rack');
    expect(placed[a]).toBeUndefined();
  });

  it('entre caselles s’intercanvien; des del faristol, la de la casella torna al faristol', () => {
    let placed = moveTile(p, moveTile(p, p.start, x, a), y, b);
    placed = moveTile(p, placed, x, b);
    expect(placed[b]).toBe(x);
    expect(placed[a]).toBe(y);
    const third = rackIds(p, placed)[0];
    placed = moveTile(p, placed, third, a);
    expect(placed[a]).toBe(third);
    expect(rackIds(p, placed)).toContain(y);
  });

  it('les fitxes fixes no es poden tapar', () => {
    const fixed = p.fixed[0];
    expect(moveTile(p, p.start, x, fixed)[fixed]).toBeUndefined();
  });

  it('amb la solució posada, el tauler queda resolt', () => {
    let placed: Placement = {};
    p.open.forEach((o, c) => {
      if (!o || p.fixed.includes(c)) return;
      const id = rackIds(p, placed).find((i) => sameTile(p.pool[i], p.solution[c]))!;
      placed = moveTile(p, placed, id, c);
    });
    const check = checkBoard(p, placed);
    expect(check.solved).toBe(true);
    expect(check.done).toBe(p.runs.length);
  });
});
