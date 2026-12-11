import { describe, expect, it } from 'vitest';
import {
  CHAIN_DIE_CHANCE,
  DIE_CHANCE,
  MAX_NUMBER,
  SIZE,
  chainMultiplier,
  giftJokers,
  comboLines,
  comboTargets,
  enrichBoard,
  moveStats,
  RICH_DOUBLES,
  RICH_MOVES,
  lineMultiplier,
  classifyMoves,
  easyMove,
  previewSwap,
  SIMPLE_GOAL,
  spreadOut,
  clearSet,
  dieChanceAfter,
  createBoard,
  createRng,
  randomDie,
  emptyGrid,
  findMatches,
  fullMask,
  isEscala,
  isTrio,
  moveKind,
  nextRandom,
  playMove,
  scoringMoves,
  starsFor,
  STAR_FACTORS,
  starThresholds,
  stepMultiplier,
  swapped,
  type Grid,
  type Piece,
} from './remicrack';
import { afterLevel, botMean, hintsFor, levelParams, MAX_SHARE, movesFor, rhythmOf, START_PROGRESS } from './dificultat';
import { parseGame } from './desat';

let n = 0;
const t = (color: 'red' | 'blue' | 'black' | 'orange', value: number): Piece => ({ id: `t${++n}`, kind: 'tile', color, value });
const d = (face: number): Piece => ({ id: `d${++n}`, kind: 'die', face });

/** Un tauler ple sense cap combinació: colors i números que no fan ni trio ni escala. */
function quietGrid(): Grid {
  const g = emptyGrid();
  const colors = ['red', 'blue', 'black', 'orange'] as const;
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) g[r]![c] = t(colors[(r + c) % 4]!, ((r * 2 + c * 3) % 2) * 3 + 1 + ((r + c) % 2 === 0 ? 0 : 1));
  return g;
}

describe('combinacions', () => {
  it('trio: mateix número, colors diferents; el dau fa de qualsevol color', () => {
    expect(isTrio([t('red', 3), t('blue', 3), t('black', 3)])).toBe(true);
    expect(isTrio([t('red', 3), t('red', 3), t('black', 3)])).toBe(false);
    expect(isTrio([t('red', 3), d(3), t('black', 3)])).toBe(true);
    expect(isTrio([t('red', 3), d(4), t('black', 3)])).toBe(false);
  });

  it('escala: seguits i del mateix color, pujant o baixant, sense fer la volta', () => {
    expect(isEscala([t('red', 3), t('red', 4), t('red', 5)])).toBe(true);
    expect(isEscala([t('blue', 6), t('blue', 5), t('blue', 4)])).toBe(true);
    expect(isEscala([t('red', 3), t('blue', 4), t('red', 5)])).toBe(false);
    expect(isEscala([t('red', 5), t('red', 6), t('red', 1)])).toBe(false);
    expect(isEscala([t('red', 3), d(4), t('red', 5)])).toBe(true);
  });
});

describe('esborrar línies i daus', () => {
  it('una escala horitzontal esborra tota la fila', () => {
    const g = quietGrid();
    g[4]![2] = t('red', 3);
    g[4]![3] = t('red', 4);
    g[4]![4] = t('red', 5);
    const matches = findMatches(g).filter((m) => m.cells[0]!.row === 4);
    expect(matches.length).toBeGreaterThan(0);
    const set = clearSet(g, matches);
    expect(set.lines).toEqual(['r4']);
    expect(set.removed).toHaveLength(SIZE);
  });

  it('un dau a la fila esborrada esclata i esborra la seva columna; en cadena', () => {
    const g = quietGrid();
    g[4]![2] = t('red', 3);
    g[4]![3] = t('red', 4);
    g[4]![4] = t('red', 5);
    g[4]![7] = d(2); // a la fila 4 → esborra la columna 7
    g[1]![7] = d(5); // a la columna 7 → esborra la fila 1
    const matches = findMatches(g).filter((m) => m.cells[0]!.row === 4 && m.dir === 'row');
    const set = clearSet(g, matches);
    expect(set.lines.sort()).toEqual(['c7', 'r1', 'r4']);
    expect(set.dice).toBe(2);
    // El motiu: les tres fitxes de l'escala; i on eren els daus.
    expect(set.matched).toEqual(expect.arrayContaining([{ row: 4, col: 2 }, { row: 4, col: 3 }, { row: 4, col: 4 }]));
    expect(set.diceAt).toEqual(expect.arrayContaining([{ row: 4, col: 7 }, { row: 1, col: 7 }]));
  });

  it('un trio vertical esborra la columna i el dau d’aquella columna, la seva fila', () => {
    const g = quietGrid();
    g[2]![5] = t('red', 2);
    g[3]![5] = t('blue', 2);
    g[4]![5] = t('black', 2);
    g[8]![5] = d(1);
    const matches = findMatches(g).filter((m) => m.dir === 'col' && m.cells[0]!.col === 5);
    const set = clearSet(g, matches);
    expect(set.lines.sort()).toEqual(['c5', 'r8']);
  });
});

describe('cadenes', () => {
  it('la cadena multiplica poc (×1 … ×3) i la jugada doble molt (dues línies ×2, tres ×3,5)', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 12].map(chainMultiplier)).toEqual([1, 1.5, 2, 2.5, 3, 3, 3, 3]);
    expect([1, 2, 3, 4, 5, 6].map(lineMultiplier)).toEqual([1, 2, 3.5, 5, 6.5, 8]);
    expect(stepMultiplier(1, 1)).toBe(1);
    expect(stepMultiplier(1, 2)).toBe(2);
    // A la cadena, només compta la cadena: la sort no multiplica les línies.
    expect(stepMultiplier(3, 3)).toBe(2);
  });

  it('després d’un pas de cadena entren més daus que de costum', () => {
    expect(dieChanceAfter(1)).toBe(DIE_CHANCE);
    expect(dieChanceAfter(2)).toBe(CHAIN_DIE_CHANCE);
    expect(CHAIN_DIE_CHANCE).toBeGreaterThan(DIE_CHANCE);
  });

  it('els punts de cada pas porten el seu multiplicador', () => {
    const rng = createRng(42);
    let g = createBoard(rng);
    for (let i = 0; i < 30; i++) {
      const [a, b] = scoringMoves(g)[0]!;
      const r = playMove(g, a, b, rng, { help: 0.2 });
      for (const step of r.steps) {
        if (step.lines.length) expect(step.multiplier).toBe(stepMultiplier(step.chain, step.lines.length));
      }
      g = r.grid;
    }
  });
});

describe('cadenes potenciades', () => {
  it('chainBoost fa valer més els passos de cadena, i la jugada del jugador no canvia', () => {
    let found = 0;
    for (let seed = 1; seed < 60 && found < 5; seed++) {
      const g = createBoard(createRng(seed));
      const [a, b] = scoringMoves(g)[0]!;
      const plain = playMove(g, a, b, createRng(seed * 13), { help: 0.3 });
      const boosted = playMove(g, a, b, createRng(seed * 13), { help: 0.3, chainBoost: 1 });
      expect(boosted.steps.length).toBe(plain.steps.length);
      plain.steps.forEach((step, i) => {
        const other = boosted.steps[i]!;
        if (step.chain > 1) {
          expect(other.multiplier).toBeCloseTo(step.multiplier * 2, 6);
          found++;
        } else expect(other.multiplier).toBe(step.multiplier);
      });
      expect(boosted.points).toBeGreaterThanOrEqual(plain.points);
    }
    expect(found).toBeGreaterThan(0);
  });

  it('giftJokers converteix fitxes normals en comodins', () => {
    const g = createBoard(createRng(5));
    const count = (grid: typeof g) => grid.flat().filter((p) => p?.kind === 'tile' && p.special === 'comodi').length;
    const before = count(g);
    const placed = giftJokers(g, createRng(9), undefined, 3);
    expect(placed).toHaveLength(3);
    expect(count(g)).toBe(before + 3);
    expect(giftJokers(g, createRng(9), undefined, 0)).toEqual([]);
  });
});

describe('moviments', () => {
  it('dues fitxes només s’intercanvien si combinen; amb un dau, sempre, i la cara puja', () => {
    const g = quietGrid();
    expect(moveKind(g, { row: 0, col: 0 }, { row: 0, col: 1 })).toBe('invalid');
    g[0]![0] = d(6);
    expect(['die', 'match']).toContain(moveKind(g, { row: 0, col: 0 }, { row: 0, col: 1 }));
    const after = swapped(g, { row: 0, col: 0 }, { row: 0, col: 1 });
    expect(after[0]![1]).toMatchObject({ kind: 'die', face: 1 }); // del 6 passa a l'1
  });

  it('el dau té tantes cares com números el tauler: en un de l’1 al 4, del 4 passa a l’1', () => {
    const g = quietGrid();
    g[0]![0] = { id: 'd4', kind: 'die', face: 4, faces: 4 };
    const after = swapped(g, { row: 0, col: 0 }, { row: 0, col: 1 });
    expect(after[0]![1]).toMatchObject({ kind: 'die', face: 1, faces: 4 });
    const rng = createRng(5);
    for (let i = 0; i < 200; i++) {
      const die = randomDie(rng, 5);
      expect(die.face).toBeGreaterThanOrEqual(1);
      expect(die.face).toBeLessThanOrEqual(5);
      expect(die.faces).toBe(5);
    }
    // Amb el rang sencer (de l’1 al 6), el dau no ho porta escrit.
    expect(randomDie(rng).faces).toBeUndefined();
  });

  it('dos daus junts s’emporten tantes fitxes com sumen', () => {
    const g = quietGrid();
    g[0]![0] = d(3);
    g[0]![1] = d(4);
    expect(moveKind(g, { row: 0, col: 0 }, { row: 0, col: 1 })).toBe('dice');
    const result = playMove(g, { row: 0, col: 0 }, { row: 0, col: 1 }, createRng(1), { help: 0 });
    expect(result.used).toBe(true);
    expect(result.steps[0]!.removed).toHaveLength(2 + 7);
  });
});

describe('tauler nou', () => {
  it('cada partida és diferent, sense combinacions fetes i amb jugades', () => {
    const a = createBoard(createRng(1));
    const b = createBoard(createRng(2));
    expect(JSON.stringify(a)).not.toEqual(JSON.stringify(b));
    for (const g of [a, b]) {
      expect(findMatches(g)).toHaveLength(0);
      expect(scoringMoves(g).length).toBeGreaterThanOrEqual(3);
      for (const row of g) for (const p of row) {
        expect(p).not.toBeNull();
        if (p!.kind === 'tile') expect(p!.value).toBeLessThanOrEqual(MAX_NUMBER);
      }
    }
  });

  it('després de cada jugada el tauler queda quiet i amb alguna jugada que combina', () => {
    const rng = createRng(42);
    let g = createBoard(rng);
    for (let i = 0; i < 40; i++) {
      const moves = scoringMoves(g);
      expect(moves.length).toBeGreaterThan(0);
      const [a, b] = moves[i % moves.length]!;
      g = playMove(g, a, b, rng, { help: 0.2 }).grid;
      expect(findMatches(g)).toHaveLength(0);
    }
  });
});

describe('taulers rics i jugades dobles', () => {
  /** Al tauler quiet: un trio a la fila 4 i una escala a la columna 3 amb un sol intercanvi. */
  function doubleGrid(): Grid {
    const g = quietGrid();
    g[4]![0] = t('red', 3);
    g[4]![1] = t('blue', 3);
    g[4]![2] = t('red', 4);
    g[4]![3] = t('black', 3);
    g[5]![3] = t('red', 5);
    g[6]![3] = t('red', 6);
    return g;
  }

  it('una jugada que fa dues línies és doble, i en triar la fitxa la veïna ho mostra', () => {
    const g = doubleGrid();
    expect(findMatches(g)).toHaveLength(0);
    const a = { row: 4, col: 3 };
    const b = { row: 4, col: 2 };
    expect(comboLines(g, a, b)).toBe(2);
    const targets = comboTargets(g, a);
    expect(targets).toContainEqual({ pos: b, lines: 2, multiplier: lineMultiplier(2) });
    expect(moveStats(g).doubles).toBeGreaterThanOrEqual(1);
    // Al tauler quiet, cap veïna no hi combina.
    expect(comboTargets(quietGrid(), a)).toEqual([]);
  });

  it('classifica les jugades: senzilles (fitxes normals), especials (daus) i dobles', () => {
    const g = doubleGrid();
    const k = classifyMoves(g);
    const a = { row: 4, col: 3 };
    const b = { row: 4, col: 2 };
    const has = (list: [typeof a, typeof a][]) => list.some(([x, y]) => (x.row === a.row && x.col === a.col && y.row === b.row && y.col === b.col) || (x.row === b.row && x.col === b.col && y.row === a.row && y.col === a.col));
    expect(has(k.simple)).toBe(true);
    expect(has(k.doubles)).toBe(true);
    expect(k.simple.length + k.special.length).toBe(k.all.length);
    // Amb un dau, la jugada ja no és senzilla.
    const withDie = doubleGrid();
    withDie[5]![3] = d(5);
    const kd = classifyMoves(withDie);
    expect(kd.simple.some(([x, y]) => [x, y].some((p) => p.row === 5 && p.col === 3))).toBe(false);
  });

  it('la pista automàtica tria una jugada senzilla d’una sola línia abans que una de doble', () => {
    const g = doubleGrid();
    // Un trio senzill a la fila 1, lluny de la doble.
    g[1]![0] = t('red', 2);
    g[1]![1] = t('blue', 2);
    g[1]![2] = t('orange', 5);
    g[0]![2] = t('black', 2);
    const move = easyMove(g)!;
    expect(move).not.toBeNull();
    const k = classifyMoves(g);
    expect(k.simple).toContainEqual(move);
    expect(k.doubles).not.toContainEqual(move);
    expect(easyMove(quietGrid())).toBeNull();
  });

  it('la previsualització d’un intercanvi dona el motiu i el multiplicador del primer pas, el mateix que el motor', () => {
    const g = doubleGrid();
    const a = { row: 4, col: 3 };
    const b = { row: 4, col: 2 };
    const p = previewSwap(g, a, b)!;
    expect(p.lines).toBe(2);
    expect(p.multiplier).toBe(lineMultiplier(2));
    const first = playMove(g, a, b, createRng(1), { help: 0 }).steps[0]!;
    expect(first.multiplier).toBe(p.multiplier);
    expect(new Set(p.matched.map((q) => `${q.row},${q.col}`))).toEqual(new Set(first.matched.map((q) => `${q.row},${q.col}`)));
    // Un intercanvi que no combina no es previsualitza.
    expect(previewSwap(quietGrid(), a, b)).toBeNull();
  });

  it('dues jugades són a zones diferents si estan a 3 caselles o més', () => {
    const p = (row: number, col: number) => ({ row, col });
    expect(spreadOut([[p(0, 0), p(0, 1)], [p(0, 2), p(0, 3)]])).toBe(false);
    expect(spreadOut([[p(0, 0), p(0, 1)], [p(3, 0), p(3, 1)]])).toBe(true);
  });

  it('el tauler de l’inici, de l’1 al 3, té com a mínim 2 jugades senzilles en zones diferents', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const rng = createRng(seed);
      const g = enrichBoard(createBoard(rng, { numbers: 3 }), rng, { numbers: 3 });
      const st = moveStats(g);
      expect(st.simple).toBeGreaterThanOrEqual(SIMPLE_GOAL);
      expect(st.spread).toBe(true);
    }
  });

  it('el tauler de l’inici té com a mínim 8 jugades i 2 dobles, sense combinacions fetes', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const rng = createRng(seed);
      const g = enrichBoard(createBoard(rng, { numbers: 5 }), rng, { numbers: 5 });
      expect(findMatches(g)).toHaveLength(0);
      const st = moveStats(g);
      expect(st.moves).toBeGreaterThanOrEqual(RICH_MOVES);
      expect(st.doubles).toBeGreaterThanOrEqual(RICH_DOUBLES);
      expect(st.moves).toBe(scoringMoves(g).length);
    }
  });

  it('després de les jugades, la majoria de taulers encara tenen alguna jugada doble', () => {
    const rng = createRng(7);
    let g = enrichBoard(createBoard(rng, { numbers: 5 }), rng, { numbers: 5 });
    let withDouble = 0;
    for (let i = 0; i < 40; i++) {
      const moves = scoringMoves(g);
      const [a, b] = moves[i % moves.length]!;
      g = playMove(g, a, b, rng, { help: 0.05, numbers: 5 }).grid;
      if (moveStats(g).doubles > 0) withDouble++;
    }
    expect(withDouble).toBeGreaterThan(24);
  });
});

describe('dificultat adaptativa', () => {
  it('guanyar puja una mica, perdre baixa una mica; mai salts de més del 8 %', () => {
    let p = START_PROGRESS;
    const first = levelParams(p.step, p.fails).target;
    p = afterLevel(p, true, 3000);
    const second = levelParams(p.step, p.fails).target;
    expect(second).toBeGreaterThan(first);
    expect(second / first).toBeLessThanOrEqual(1.08);
    p = afterLevel(p, false, 1000);
    const third = levelParams(p.step, p.fails).target;
    expect(third).toBeLessThan(second);
    expect(second / third).toBeLessThanOrEqual(1.08);
    expect(p.level).toBe(2);
  });

  it('dos intents fallats seguits donen 3 moviments de més; el tercer, un objectiu un 20 % més baix', () => {
    let p = afterLevel(afterLevel({ ...START_PROGRESS, step: 5 }, false, 0), false, 0);
    expect(levelParams(p.step, p.fails).moves).toBe(23);
    const twoFails = levelParams(p.step, p.fails).target;
    p = afterLevel(p, false, 0);
    expect(levelParams(p.step, p.fails).target).toBeLessThan(twoFails * 0.85);
    p = afterLevel(p, true, 9999);
    expect(p.fails).toBe(0);
    expect(levelParams(p.step, p.fails).moves).toBe(20);
  });

  it('les estrelles marquen poc quant puja el grau; la tendència de les darreres partides pesa més', () => {
    const base = { ...START_PROGRESS, step: 10 };
    expect(afterLevel(base, true, 0, 1, 1).step).toBeCloseTo(10.5);
    expect(afterLevel(base, true, 0, 1, 2).step).toBeCloseTo(10.6);
    // Una partida excepcional no fa saltar el nivell següent.
    expect(afterLevel(base, true, 0, 1, 3).step).toBeCloseTo(10.7);
    expect(afterLevel(base, false, 0).step).toBeCloseTo(8.6);
    // Guanyant-ho gairebé tot, cada victòria puja més (segons les estrelles de mitjana); perdent sovint, cada derrota baixa més.
    expect(afterLevel({ ...base, recent: [2, 2, 3, 1] }, true, 0, 1, 2).step).toBeCloseTo(10.6 + 0.15 * 2);
    expect(afterLevel({ ...base, recent: [3, 3, 3, 3] }, true, 0, 1, 3).step).toBeCloseTo(10.7 + 0.45);
    expect(afterLevel({ ...base, recent: [0, 1, 0, 0] }, false, 0).step).toBeCloseTo(8.2);
    // Només es recorden les cinc darreres.
    expect(afterLevel({ ...base, recent: [1, 1, 1, 1, 1] }, false, 0).recent).toEqual([1, 1, 1, 1, 0]);
  });

  it('dents de serra: a cada sis nivells, un de difícil i després un de descans', () => {
    expect([1, 2, 3, 4, 5, 6, 11, 12].map((l) => rhythmOf(l))).toEqual(['normal', 'normal', 'normal', 'normal', 'dificil', 'descans', 'dificil', 'descans']);
    const normal = levelParams(10, 0, 'quadrat', 4).target;
    expect(levelParams(10, 0, 'quadrat', 5).target).toBeGreaterThan(normal);
    expect(levelParams(10, 0, 'quadrat', 6).target).toBeLessThan(normal);
  });

  it('sense replà: quan l’objectiu toca sostre, cada cop menys moviments (fins a 16)', () => {
    expect(movesFor(0)).toBe(20);
    expect(movesFor(23)).toBe(20);
    expect(movesFor(24)).toBe(19);
    expect(movesFor(30)).toBe(18);
    expect(movesFor(200)).toBe(16);
    for (let step = 1; step < 80; step++) expect(movesFor(step)).toBeLessThanOrEqual(movesFor(step - 1));
  });

  it('pistes: 2 als primers nivells, després 1, i cap a partir del grau 8', () => {
    expect(hintsFor(0)).toBe(2);
    expect(hintsFor(4)).toBe(1);
    expect(hintsFor(8)).toBe(0);
    expect(hintsFor(40)).toBe(0);
    expect(levelParams(0).hints).toBe(2);
  });

  it('ajusta els punts als moviments de base i exclou els de regal', () => {
    expect(levelParams(42).target).toBe(Math.round(botMean(0) * MAX_SHARE * 0.8 / 10) * 10);
    expect(levelParams(42, 2).target).toBe(levelParams(42).target);
    for (let step = 1; step < 24; step++) {
      expect(levelParams(step).target).toBeGreaterThanOrEqual(levelParams(step - 1).target);
    }
  });

  it('jugant a l’atzar, el primer nivell es passa gairebé sempre', () => {
    const { target, moves, help } = levelParams(0);
    let won = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const rng = createRng(seed * 7919);
      const pick = createRng(seed);
      let g = createBoard(rng);
      let score = 0;
      for (let m = 0; m < moves && score < target; m++) {
        const options = scoringMoves(g);
        const [a, b] = options[Math.floor(nextRandom(pick) * options.length)]!;
        const r = playMove(g, a, b, rng, { help });
        g = r.grid;
        score += r.points;
      }
      if (score >= target) won++;
    }
    expect(won).toBeGreaterThanOrEqual(5);
  }, 60_000);

  it('l’objectiu sempre queda per sota del que fa el jugador automàtic', () => {
    for (let step = 0; step < 80; step++) {
      const { target, help } = levelParams(step);
      expect(target).toBeLessThanOrEqual(botMean(help) * MAX_SHARE + 10);
    }
  });
});

describe('resultats i desat', () => {
  it('estrelles: 1 a l’objectiu, 2 al 125 %, 3 al 160 % (`STAR_FACTORS`)', () => {
    expect(STAR_FACTORS).toEqual([1, 1.25, 1.6]);
    expect(starThresholds(1000)).toEqual([1000, 1250, 1600]);
    expect(starsFor(999, 1000)).toBe(0);
    expect(starsFor(1000, 1000)).toBe(1);
    expect(starsFor(1249, 1000)).toBe(1);
    expect(starsFor(1250, 1000)).toBe(2);
    expect(starsFor(1599, 1000)).toBe(2);
    expect(starsFor(1600, 1000)).toBe(3);
  });

  it('una partida desada es torna a llegir; el que no és vàlid es descarta', () => {
    const rng = createRng(5);
    const game = { grid: createBoard(rng), rng, score: 120, movesLeft: 12, target: 2500, moves: 20, help: 0.3, hintsLeft: 2, stats: { lines: 3, dice: 1, maxChain: 2, bestMove: 900, pieces: 30 } };
    // Sense màscara (una partida d'abans de les formes): el quadrat sencer i fitxes de l'1 al 6.
    expect(parseGame(JSON.parse(JSON.stringify(game)))).toEqual({ ...game, mask: fullMask(), numbers: 6 });
    expect(parseGame({ ...game, score: -1 })).toBeNull();
    expect(parseGame({ ...game, grid: [] })).toBeNull();
  });
});

describe('cascades i clepsidres amb l’1–3', () => {
  it('una jugada dona com a molt 2 moviments de clepsidres i les cascades s’acaben', async () => {
    const { chooseMove } = await import('./calibratge');
    const { HOURGLASS_MOVES: max, createRng: rngOf, createBoard: board, enrichBoard: enrich, playMove: play, emptyCells: empty } = await import('./remicrack');
    let removed = 0;
    let n = 0;
    for (let g = 0; g < 4; g++) {
      const rng = rngOf(100 + g);
      const pick = rngOf(7 + g);
      let grid = enrich(board(rng, { numbers: 3 }), rng, { numbers: 3 });
      const cells = empty();
      for (let k = 0; k < 15; k++) {
        const mv = chooseMove(grid, 'linies', pick, undefined, cells);
        if (!mv) break;
        const r = play(grid, mv[0], mv[1], rng, { help: 0, numbers: 3, cells, extras: { clepsidra: 0.05 } });
        expect(r.moves).toBeLessThanOrEqual(max);
        removed += r.steps.reduce((s, st) => s + st.removed.length, 0);
        n++;
        grid = r.grid;
      }
    }
    // Sense calmar les peces noves, unes 270 per jugada al quadrat; ara, unes 20.
    expect(removed / n).toBeLessThan(60);
  });
});
