import { describe, expect, test } from 'vitest';
import {
  activeCells,
  applyAction,
  boardMoves,
  boostChains,
  changeAll,
  countJokers,
  countQuartets,
  createGame,
  findCombos,
  freeSwap,
  hasPlay,
  hasStandingCombos,
  isEscala,
  isSameNumber,
  lineCombos,
  playRack,
  playSwap,
  rackDrops,
  replay,
  shapeMask,
  sumOf,
  suggestMove,
  type Action,
  type Game,
  type Grid,
  type NewGame,
  type Pos,
  type TilePiece,
} from './motor';
import { CHAIN_BOOST, COLORS, HELPS, JOKERS, POINTS, SHAPES, TOTAL_MOVES } from './regles';
import { emptyGrid } from '../remicrack/remicrack';
import type { TileColor } from '@remigi/core';

/* ---------- Ajudes de les proves ---------- */

const QUADRAT = shapeMask('quadrat');
const LETTER: Record<string, TileColor> = { r: 'red', b: 'blue', o: 'orange', k: 'black' };
let uid = 0;
const t = (spec: string): TilePiece =>
  spec === '*'
    ? { id: `t${uid++}`, kind: 'tile', color: 'red', value: 2, special: 'comodi' }
    : { id: `t${uid++}`, kind: 'tile', color: LETTER[spec[1]!]!, value: Number(spec[0]) };

/**
 * Un tauler de 8 × 8 (el quadrat). Cada fila és un text de vuit caselles
 * separades per espais: «2r» (un 2 vermell), «*» (comodí) o «.» (la fitxa de
 * fons: el color de la columna i l'1 i el 2 alternats, que no fan mai cap
 * combinació).
 */
function board(rows: string[] = [], mask = QUADRAT): Grid {
  const grid = emptyGrid();
  for (let r = 0; r < 8; r++) {
    const cells = (rows[r] ?? '. . . . . . . .').split(/\s+/);
    for (let c = 0; c < 8; c++) {
      if (!mask[r]![c]) continue;
      const spec = cells[c] ?? '.';
      grid[r]![c] = spec === '.' ? { id: `t${uid++}`, kind: 'tile', color: COLORS[c % 4]!, value: 1 + ((r + c) % 2) } : t(spec);
    }
  }
  return grid;
}

const start = (over: Partial<NewGame> = {}): NewGame => ({ kind: 'diari', day: '2026-12-16', seed: 12345, rackSeed: 777, shape: 'quadrat', ...over });

/** Una partida del quadrat amb un tauler i un faristol fets a mà. */
function withBoard(rows: string[], rack: string[] = ['1r', '2b', '3o'], shape: NewGame['shape'] = 'quadrat'): Game {
  const game = createGame(start({ shape }));
  game.grid = board(rows, shapeMask(shape));
  game.rack = { tiles: rack.map(t), opened: true };
  return game;
}

const row = (r: number): Pos[] => Array.from({ length: 8 }, (_, c) => ({ row: r, col: c }));
const col = (c: number): Pos[] => Array.from({ length: 8 }, (_, r) => ({ row: r, col: c }));

/** Juga una partida sencera amb una tria a l'atzar (llavor fixa) entre les jugades possibles. */
function playOut(game: Game, seed = 1, rackShare = 0.3): Game {
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  while (!game.finished) {
    const mask = shapeMask(game.shape);
    const drops = rackDrops(game.grid, mask, game.rack);
    const moves = boardMoves(game.grid, mask);
    let action: Action;
    if (drops.length && (rnd() < rackShare || !moves.length)) {
      const d = drops[Math.floor(rnd() * drops.length)]!;
      action = { t: 'rack', slot: d.slot, at: d.at };
    } else {
      const m = moves[Math.floor(rnd() * moves.length)]!;
      action = { t: 'swap', a: m.a, b: m.b };
    }
    const out = applyAction(game, action);
    if (!out.ok) throw new Error(`Acció refusada: ${out.why}`);
    game = out.result.game;
  }
  return game;
}

/* ---------- Combinacions ---------- */

describe('combinacions', () => {
  test('trio i quartet: el mateix número i colors diferents', () => {
    expect(isSameNumber(['2r', '2b', '2o'].map(t))).toBe(true);
    expect(isSameNumber(['2r', '2b', '2o', '2k'].map(t))).toBe(true);
    expect(isSameNumber(['2r', '2r', '2o'].map(t))).toBe(false);
    expect(isSameNumber(['2r', '3b', '2o'].map(t))).toBe(false);
  });

  test('escala: 1-2-3 o 3-2-1 del mateix color', () => {
    expect(isEscala(['1r', '2r', '3r'].map(t))).toBe(true);
    expect(isEscala(['3k', '2k', '1k'].map(t))).toBe(true);
    expect(isEscala(['1r', '2b', '3r'].map(t))).toBe(false);
    expect(isEscala(['1r', '3r', '2r'].map(t))).toBe(false);
  });

  test('el comodí fa del número i del color que falten, un per combinació', () => {
    expect(isEscala(['1r', '*', '3r'].map(t))).toBe(true);
    expect(isEscala(['*', '2b', '3b'].map(t))).toBe(true);
    expect(isEscala(['3o', '2o', '*'].map(t))).toBe(true);
    expect(isSameNumber(['3o', '*', '3k'].map(t))).toBe(true);
    expect(isSameNumber(['1r', '1b', '1o', '*'].map(t))).toBe(true);
    // Dos 2 del mateix color amb un comodí no fan trio (ni escala).
    expect(isSameNumber(['2r', '*', '2r'].map(t))).toBe(false);
    expect(isEscala(['2r', '*', '2r'].map(t))).toBe(false);
    // Mai un 0 ni un 4.
    expect(isEscala(['*', '1r', '2r'].map(t))).toBe(false);
    expect(isEscala(['2r', '3r', '*'].map(t))).toBe(false);
    // Dos comodins, mai.
    expect(isSameNumber(['2r', '*', '*'].map(t))).toBe(false);
    expect(isEscala(['1r', '*', '*'].map(t))).toBe(false);
  });

  test('el tauler de fons no té cap combinació', () => {
    expect(findCombos(board(), QUADRAT)).toEqual([]);
  });

  test('escales als extrems de la fila i de la columna', () => {
    const grid = board(['1b 2b 3b . . 3r 2r 1r']);
    const combos = lineCombos(grid, QUADRAT, 'r0');
    expect(combos.map((c) => [c.kind, c.cells[0]!.col])).toEqual([
      ['escala', 0],
      ['escala', 5],
    ]);
    const down = board(['. . . . . . . .', '. . . . . . . .', '. . . . . . . .', '. . . . . . . .', '. . . . . . . .', '. . . . . . . 1k', '. . . . . . . 2k', '. . . . . . . 3k']);
    expect(lineCombos(down, QUADRAT, 'c7').map((c) => c.kind)).toEqual(['escala']);
  });

  test('un buit de la forma talla la combinació', () => {
    const mask = shapeMask('quadrat').map((r) => [...r]);
    mask[0]![2] = false;
    // Sense el buit, 2b · 2o 2k seria un trio.
    const grid = board(['1r 2b 1o 2o 2k 3r . .']);
    grid[0]![2] = null;
    expect(lineCombos(grid, mask, 'r0')).toEqual([]);
  });

  test('dos quartets que es trepitgen a la mateixa línia són un sol quartet', () => {
    const grid = board(['2r 2b 2o 2k 2r . . .']);
    const combos = lineCombos(grid, QUADRAT, 'r0');
    // Tres finestres de quatre (la sisena fitxa de fons també és un 2 blau).
    expect(combos.filter((c) => c.kind === 'quartet')).toHaveLength(3);
    expect(countQuartets(combos)).toBe(1);
  });
});

/* ---------- Puntuació ---------- */

describe('puntuació', () => {
  test('una fila de 16 amb un quartet fa 140 (i la fitxa de sota no hi compta)', () => {
    // Abaixant el 2 taronja a la fila 3 es fa 2r 2b 2o 2k: quartet.
    const game = withBoard(['.', '.', '.', '2r 2b 1o 2k 1o 3r 1b 3o', '. . 2o 3k . . . .']);
    expect(hasStandingCombos(game)).toBe(false);
    const out = playSwap(game, { row: 3, col: 2 }, { row: 4, col: 2 });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const [first] = out.result.steps;
    expect(first!.lines.map((l) => l.id)).toEqual(['r3']);
    expect(first!.base).toBe(120);
    expect(first!.quartets).toBe(1);
    expect(first!.points).toBe(140);
    // Cada cascada multiplica la base de fitxes i línies.
    for (const step of out.result.steps.slice(1)) expect(step.points).toBe(Math.round(step.base * Math.min(5, 1 + step.index)));
    expect(out.result.points).toBe(out.result.game.score);
  });

  test('es buida la fila activa sencera, també a l\'altra banda d\'un buit', () => {
    // La copa: la fila 0 té un buit a les columnes 3 i 4.
    const game = withBoard(['2r 2b 1o . . . . .', '. . 2o . . . . .'], undefined, 'copa');
    expect(hasStandingCombos(game)).toBe(false);
    const out = playSwap(game, { row: 0, col: 2 }, { row: 1, col: 2 });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const first = out.result.steps[0]!;
    expect(first.lines.map((l) => l.id)).toEqual(['r0']);
    expect(first.cleared.map((p) => p.col).sort()).toEqual([0, 1, 2, 5, 6, 7]);
  });

  test('una creu: cada línia es mira a part i la fitxa compartida puntua un cop', () => {
    // Pujant el 3 vermell a (2,2) es fan la fila 2 (3o 3b 3r) i la columna 2 (3k 3b 3r).
    const game = withBoard(['. . 3k . . . . .', '. . 3b . . . . .', '3o 3b 1k . . . . .', '. . 3r . . . . .']);
    expect(hasStandingCombos(game)).toBe(false);
    const out = playSwap(game, { row: 2, col: 2 }, { row: 3, col: 2 });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const first = out.result.steps[0]!;
    expect(first.lines.map((l) => l.id).sort()).toEqual(['c2', 'r2']);
    // 8 + 8 caselles menys la compartida.
    expect(first.cleared).toHaveLength(15);
    const union = [...row(2), ...col(2).filter((p) => p.row !== 2)];
    expect(first.base).toBe(sumOf(out.result.placed, union) + 80);
    expect(first.multiplier).toBe(2);
    expect(first.points).toBe(first.base * 2 + first.bonus);
    expect(out.result.game.doubles).toBe(1);
  });

  test('el comodí val 2 també quan l\'escombra la línia', () => {
    // L'escala 1k 2k 3k de la fila 0 s'emporta el comodí de la cantonada.
    const game = withBoard(['1k 2k 1o . . . . *', '. . 3k 2k . . . .']);
    expect(hasStandingCombos(game)).toBe(false);
    const out = playSwap(game, { row: 0, col: 2 }, { row: 1, col: 2 });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const first = out.result.steps[0]!;
    expect(first.lines.map((l) => l.id)).toEqual(['r0']);
    expect(first.base).toBe(sumOf(out.result.placed, row(0)) + 40);
    expect(sumOf(out.result.placed, [{ row: 0, col: 7 }])).toBe(POINTS.joker);
  });
});

/* ---------- Faristol ---------- */

describe('faristol', () => {
  test('el faristol inicial: un 1, un 2 i un 3 de colors diferents, sense comodins, obert', () => {
    for (const day of ['2026-12-14', '2026-12-15', '2026-12-16', '2027-01-01']) {
      const g = createGame(start({ day, rackSeed: day.length * 97 + Number(day.slice(-2)) }));
      expect(g.rack.opened).toBe(true);
      expect(g.rack.tiles.map((x) => x.value)).toEqual([1, 2, 3]);
      expect(new Set(g.rack.tiles.map((x) => x.color)).size).toBe(3);
      expect(g.rack.tiles.some((x) => x.special)).toBe(false);
      expect(rackDrops(g.grid, shapeMask(g.shape), g.rack).length).toBeGreaterThan(0);
    }
  });

  test('una baixada: la fitxa del tauler va al mateix lloc del faristol i no puntua', () => {
    // El 3 blau del faristol entra a (3,2): 3o 3r [3b] és un trio.
    const game = withBoard(['.', '.', '.', '3o 3r 1k . . . . .'], ['1r', '2b', '3b']);
    const out = playRack(game, 2, { row: 3, col: 2 });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const { game: after, steps, recovered } = out.result;
    expect(recovered?.slot).toBe(2);
    expect(after.rack.tiles[2]).toMatchObject({ color: 'black', value: 1 });
    expect(after.rack.tiles[0]).toMatchObject({ color: 'red', value: 1 });
    expect(after.rack.tiles[1]).toMatchObject({ color: 'blue', value: 2 });
    expect(after.rack.tiles).toHaveLength(3);
    // Puntua la fila amb la fitxa nova (3), no la recuperada (1).
    expect(steps[0]!.base).toBe(sumOf(out.result.placed, row(3)) + 40);
    expect(sumOf(out.result.placed, [{ row: 3, col: 2 }])).toBe(15);
    expect(after.movesLeft).toBe(TOTAL_MOVES - 1);
    expect(after.rackPlays).toBe(1);
    expect(after.record[0]).toMatchObject({ kind: 'rack', slot: 2, placed: { value: 3, color: 'blue' }, recovered: { value: 1, color: 'black' } });
  });

  test('la primera jugada pot ser una baixada amb punts de línia', () => {
    const game = createGame(start());
    const drop = rackDrops(game.grid, QUADRAT, game.rack)[0]!;
    const out = playRack(game, drop.slot, drop.at);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.result.steps[0]!.points).toBeGreaterThan(40);
  });

  test('una baixada que no combina no canvia res', () => {
    const game = withBoard(['.', '.', '.', '3o 3r 1k . . . . .'], ['1r', '2b', '3b']);
    const before = JSON.stringify(game);
    const out = playRack(game, 0, { row: 3, col: 2 });
    expect(out).toEqual({ ok: false, why: 'no-combina' });
    expect(JSON.stringify(game)).toBe(before);
    // Fora del tauler, tampoc.
    expect(playRack(game, 2, { row: 8, col: 8 }).ok).toBe(false);
    expect(JSON.stringify(game)).toBe(before);
  });

  test('un intercanvi que no combina torna al lloc sense gastar res', () => {
    const game = withBoard([]);
    const before = JSON.stringify(game);
    expect(playSwap(game, { row: 0, col: 0 }, { row: 0, col: 1 })).toEqual({ ok: false, why: 'no-combina' });
    expect(playSwap(game, { row: 0, col: 0 }, { row: 1, col: 1 })).toEqual({ ok: false, why: 'no-veines' });
    expect(JSON.stringify(game)).toBe(before);
  });

  test('baixades seguides i la darrera jugada des del faristol', () => {
    let game = createGame(start({ seed: 99 }));
    let drops = 0;
    while (!game.finished) {
      const mask = shapeMask(game.shape);
      const drop = rackDrops(game.grid, mask, game.rack)[0];
      const out = drop ? playRack(game, drop.slot, drop.at) : (() => {
        const m = boardMoves(game.grid, mask)[0]!;
        return playSwap(game, m.a, m.b);
      })();
      expect(out.ok).toBe(true);
      if (!out.ok) return;
      if (drop) drops++;
      game = out.result.game;
      expect(game.rack.tiles).toHaveLength(3);
    }
    expect(drops).toBeGreaterThan(10);
    expect(game.record.at(-1)!.n).toBe(TOTAL_MOVES);
  });

  test('un comodí recuperat al faristol conserva la funció', () => {
    // * 2r * no és res (dos comodins); amb el 2 blau al lloc del segon, * 2r 2b és un trio.
    const game = withBoard(['.', '.', '.', '* 2r * . . . . .'], ['1r', '3o', '2b']);
    expect(hasStandingCombos(game)).toBe(false);
    const out = playRack(game, 2, { row: 3, col: 2 });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const after = out.result.game;
    expect(after.rack.tiles[2]!.special).toBe('comodi');
    expect(after.record[0]!.recovered).toEqual({ color: null, value: null, joker: true });
    expect(rackDrops(after.grid, QUADRAT, after.rack).some((d) => d.slot === 2)).toBe(true);
    expect(countJokers(after.grid, after.rack)).toBeLessThanOrEqual(JOKERS.max);
  });
});

/* ---------- Comodins ---------- */

describe('comodins', () => {
  test('dos comodins inicials en zones diferents i cap combinació feta', () => {
    for (const shape of SHAPES) {
      const g = createGame(start({ shape }));
      expect(g.startJokers).toHaveLength(JOKERS.start);
      const [a, b] = g.startJokers;
      expect(Math.abs(a!.row - b!.row) + Math.abs(a!.col - b!.col)).toBeGreaterThanOrEqual(4);
      expect(countJokers(g.grid, g.rack)).toBe(JOKERS.start);
      expect(hasStandingCombos(g)).toBe(false);
    }
  });

  test('de 47 a 48 reposicions es reserva un comodí, i amb dos comodins es guarda', () => {
    const game = createGame(start());
    // Els dos comodins són al faristol: no hi ha lloc per a un altre.
    for (const p of game.startJokers) game.grid[p.row]![p.col] = { ...(game.grid[p.row]![p.col] as TilePiece), special: undefined };
    game.rack = { tiles: [t('*'), t('*'), t('2b')], opened: true };
    game.refills = JOKERS.every - 1;
    const m = boardMoves(game.grid, QUADRAT)[0]!;
    const out = playSwap(game, m.a, m.b);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const entered = out.result.steps.reduce((s, x) => s + x.entered.length, 0);
    expect(out.result.game.refills).toBe(JOKERS.every - 1 + entered);
    expect(out.result.game.reserve).toBe(1);
    expect(out.result.joker).toBeNull();
    expect(countJokers(out.result.game.grid, out.result.game.rack)).toBe(2);
  });

  test('amb lloc, el comodí reservat entra al final d\'una cascada en una fitxa nova no anunciada', () => {
    for (let seed = 1; seed <= 12; seed++) {
      let game = createGame(start({ seed }));
      for (const p of game.startJokers) game.grid[p.row]![p.col] = { ...(game.grid[p.row]![p.col] as TilePiece), special: undefined };
      game.refills = JOKERS.every - 1;
      let joker: Pos | null = null;
      // Si una jugada no deixa cap fitxa nova no anunciada, la reserva espera la següent.
      while (!joker && !game.finished) {
        const m = boardMoves(game.grid, QUADRAT)[0]!;
        const out = playSwap(game, m.a, m.b);
        if (!out.ok) throw new Error(out.why);
        const { steps, game: after } = out.result;
        joker = out.result.joker;
        if (!joker) {
          expect(after.reserve).toBe(1);
        } else {
          expect(after.reserve).toBe(0);
          expect(after.jokersIn).toEqual([{ move: after.record.length, pos: joker }]);
          const piece = after.grid[joker.row]![joker.col] as TilePiece;
          expect(piece.special).toBe('comodi');
          const entry = steps.flatMap((s) => s.entered).find((e) => e.id === piece.id);
          expect(entry?.previewed).toBe(false);
          expect(hasStandingCombos(after)).toBe(false);
        }
        game = after;
      }
      expect(joker).not.toBeNull();
    }
  });

  test('mai més de dos comodins entre el tauler i el faristol, ni més d\'una reserva', () => {
    for (const shape of SHAPES) {
      for (let seed = 1; seed <= 3; seed++) {
        let game = createGame(start({ shape, seed }));
        let s = seed;
        while (!game.finished) {
          const mask = shapeMask(game.shape);
          const drops = rackDrops(game.grid, mask, game.rack);
          const moves = boardMoves(game.grid, mask);
          s = (s * 48271) % 2147483647;
          const out =
            drops.length && s % 2 ? playRack(game, drops[s % drops.length]!.slot, drops[s % drops.length]!.at) : playSwap(game, moves[s % moves.length]!.a, moves[s % moves.length]!.b);
          if (!out.ok) throw new Error(out.why);
          game = out.result.game;
          expect(countJokers(game.grid, game.rack)).toBeLessThanOrEqual(JOKERS.max);
          expect(game.reserve).toBeLessThanOrEqual(JOKERS.pending);
        }
      }
    }
  });
});

/* ---------- Cascades i previsions ---------- */

describe('cascades i previsions', () => {
  test('la primera fitxa que entra a cada columna és la que s\'ensenyava', () => {
    const game = createGame(start());
    const m = boardMoves(game.grid, QUADRAT)[0]!;
    const out = playSwap(game, m.a, m.b);
    if (!out.ok) throw new Error(out.why);
    const first = out.result.steps[0]!;
    const touched = new Set(first.entered.map((e) => e.pos.col));
    for (let c = 0; c < 8; c++) {
      const entered = first.entered.filter((e) => e.pos.col === c && e.previewed);
      if (touched.has(c)) {
        expect(entered).toHaveLength(1);
        expect(entered[0]!.id).toBe(game.previews[c]!.id);
      }
    }
    // Les columnes que no reben cap fitxa en tota la jugada conserven la previsió.
    const all = new Set(out.result.steps.flatMap((s) => s.entered.map((e) => e.pos.col)));
    for (let c = 0; c < 8; c++) if (!all.has(c)) expect(out.result.game.previews[c]).toEqual(game.previews[c]);
  });

  test('després de cada jugada no queda cap combinació feta i sempre hi ha joc', () => {
    for (const shape of SHAPES) {
      const end = playOut(createGame(start({ shape, seed: 4242 })), 7, 0.4);
      expect(hasStandingCombos(end)).toBe(false);
      expect(end.movesLeft).toBe(0);
      expect(end.finished).toBe(true);
      expect(end.score).toBe(end.record.reduce((s, r) => s + r.direct + r.chain, 0));
      expect(end.direct + end.chain).toBe(end.score);
    }
  });

  test('la darrera jugada resol tota la cadena abans de tancar els punts', () => {
    const game = playOut(createGame(start({ seed: 31 })), 3);
    expect(game.record).toHaveLength(TOTAL_MOVES);
    expect(hasStandingCombos(game)).toBe(false);
    expect(applyAction(game, { t: 'cadenes' })).toEqual({ ok: false, why: 'acabada' });
  });
});

/* ---------- Ajudes ---------- */

describe('ajudes del dia', () => {
  test('«Canvia-les totes»: les fitxes numerades de nou; la forma, els comodins, el faristol i les previsions es queden', () => {
    const game = createGame(start());
    const out = changeAll(game);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const after = out.result.game;
    expect(after.helps.canvi).toBe(HELPS.canvi - 1);
    expect(after.movesLeft).toBe(TOTAL_MOVES);
    expect(after.score).toBe(0);
    expect(after.rack).toEqual(game.rack);
    expect(after.previews).toEqual(game.previews);
    expect(after.refills).toBe(game.refills);
    expect(after.rng).toEqual(game.rng);
    for (const p of game.startJokers) expect((after.grid[p.row]![p.col] as TilePiece).special).toBe('comodi');
    expect(countJokers(after.grid, after.rack)).toBe(2);
    expect(hasStandingCombos(after)).toBe(false);
    expect(hasPlay(after.grid, QUADRAT, after.rack)).toBe(true);
    expect(after.grid).not.toEqual(game.grid);
    expect(changeAll(after)).toEqual({ ok: false, why: 'sense-usos' });
  });

  test('«Intercanvi lliure» sense combinar gasta un ús i cap jugada', () => {
    const game = withBoard([]);
    const out = freeSwap(game, { row: 0, col: 0 }, { row: 0, col: 1 });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const after = out.result.game;
    expect(after.helps.lliure).toBe(HELPS.lliure - 1);
    expect(after.movesLeft).toBe(TOTAL_MOVES);
    expect(after.score).toBe(0);
    expect(after.grid[0]![1]).toEqual(game.grid[0]![0]);
    // No veïnes: no gasta res.
    expect(freeSwap(after, { row: 0, col: 0 }, { row: 2, col: 0 })).toEqual({ ok: false, why: 'no-veines' });
  });

  test('«Intercanvi lliure» que ja combina és una jugada normal i conserva l\'ajuda', () => {
    const game = withBoard(['.', '.', '.', '3r 3b 1k . . . . .', '. . 3o . . . . .']);
    const out = freeSwap(game, { row: 3, col: 2 }, { row: 4, col: 2 });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.result.game.helps.lliure).toBe(HELPS.lliure);
    expect(out.result.game.movesLeft).toBe(TOTAL_MOVES - 1);
    expect(out.result.points).toBeGreaterThan(0);
  });

  test('«Cadenes ×2» duplica només les cascades de les 4 jugades següents', () => {
    let game = createGame(start({ seed: 5 }));
    const out = boostChains(game);
    if (!out.ok) throw new Error(out.why);
    game = out.result.game;
    expect(game.boost).toBe(CHAIN_BOOST.moves);
    expect(game.movesLeft).toBe(TOTAL_MOVES);
    for (let k = 0; k < 6; k++) {
      const m = boardMoves(game.grid, QUADRAT)[0]!;
      const step = playSwap(game, m.a, m.b);
      if (!step.ok) throw new Error(step.why);
      const boosted = k < CHAIN_BOOST.moves;
      expect(step.result.game.record.at(-1)!.boosted).toBe(boosted);
      for (const s of step.result.steps.slice(1)) expect(s.points).toBe(Math.round(s.base * Math.min(5, 1 + s.index) * (boosted ? CHAIN_BOOST.factor : 1)));
      expect(step.result.steps[0]!.points).toBe(Math.round(step.result.steps[0]!.base * step.result.steps[0]!.multiplier) + step.result.steps[0]!.bonus);
      game = step.result.game;
    }
    expect(game.boost).toBe(0);
    expect(boostChains(game)).toEqual({ ok: false, why: 'sense-usos' });
  });
});

/* ---------- Determinisme i formes ---------- */

describe('determinisme', () => {
  test('la mateixa partida amb les mateixes accions dona el mateix resultat', () => {
    const begin = start({ seed: 2026, rackSeed: 1216, shape: 'rellotge' });
    let game = createGame(begin);
    const helps = [changeAll(game)];
    if (helps[0]!.ok) game = helps[0]!.result.game;
    const boost = boostChains(game);
    if (boost.ok) game = boost.result.game;
    const end = playOut(game, 11, 0.35);
    const again = replay(begin, end.actions);
    expect(again).toEqual(end);
    expect(JSON.stringify(again)).toBe(JSON.stringify(end));
  });

  test('les set formes compleixen les condicions del tauler inicial', () => {
    for (const shape of SHAPES) {
      for (let seed = 1; seed <= 6; seed++) {
        const g = createGame(start({ shape, seed: seed * 7919 }));
        const mask = shapeMask(shape);
        const moves = boardMoves(g.grid, mask);
        expect(hasStandingCombos(g)).toBe(false);
        expect(moves.length).toBeGreaterThanOrEqual(8);
        expect(moves.filter((m) => m.lines >= 2).length).toBeGreaterThanOrEqual(2);
        expect(rackDrops(g.grid, mask, g.rack).length).toBeGreaterThanOrEqual(1);
        // Només 1, 2 i 3 dels quatre colors (i els comodins).
        for (const p of activeCells(mask)) {
          const piece = g.grid[p.row]![p.col] as TilePiece;
          expect(piece.kind).toBe('tile');
          expect([1, 2, 3]).toContain(piece.value);
          expect(COLORS).toContain(piece.color);
          expect([undefined, 'comodi']).toContain(piece.special);
        }
        // Les caselles de fora de la forma, buides.
        for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if (!mask[r]![c]) expect(g.grid[r]![c]).toBeNull();
      }
    }
  });
});

test('una sola pista sense gastar jugades, també en reprendre', () => {
  const begin = start({ seed: 5 });
  const game = createGame(begin);
  expect(game.helps).toEqual({ pista: 1, canvi: 1, lliure: 3, cadenes: 1 });
  const out = applyAction(game, { t: 'pista' });
  if (!out.ok || !out.result.hint) throw new Error('Falta la pista');
  const h = out.result.hint;
  expect(('slot' in h ? playRack(game, h.slot, h.at) : playSwap(game, h.a, h.b)).ok).toBe(true);
  const after = out.result.game;
  expect(after.grid).toEqual(game.grid);
  expect(after.helps.pista).toBe(0);
  expect(after.movesLeft).toBe(TOTAL_MOVES);
  expect(after.score).toBe(0);
  expect(applyAction(after, { t: 'pista' })).toEqual({ ok: false, why: 'sense-usos' });
  // Les pistes addicionals d'una partida anterior no alteren el tauler.
  expect(replay(begin, [...after.actions, { t: 'pista' }, { t: 'pista' }])).toEqual(after);
});

test('la pista maximitza la puntuació real del torn amb i sense Cadenes ×2', () => {
  for (const seed of [1, 5, 12, 35]) {
    const initial = createGame(start({ seed }));
    const boost = boostChains(initial);
    if (!boost.ok) throw new Error(boost.why);
    for (const game of [initial, boost.result.game]) {
      const before = JSON.stringify(game);
      const h = suggestMove(game);
      if (!h) throw new Error('Falta la pista');
      expect(JSON.stringify(game)).toBe(before);
      const mask = shapeMask(game.shape);
      const options = [
        ...boardMoves(game.grid, mask).map(m => playSwap(game, m.a, m.b)),
        ...rackDrops(game.grid, mask, game.rack).map(m => playRack(game, m.slot, m.at)),
      ];
      const best = Math.max(...options.map(o => o.ok ? o.result.game.score : -1));
      const chosen = 'slot' in h ? playRack(game, h.slot, h.at) : playSwap(game, h.a, h.b);
      if (!chosen.ok) throw new Error(chosen.why);
      expect(chosen.result.game.score).toBe(best);
    }
  }
});
