import { describe, expect, it } from 'vitest';
import { dailyPlan, dailySummary, LEVEL_NAMES, LEVEL_SIZES, parseStore } from './diari';
import { dailySpec, puzzleFor, randomSpec, RANDOM_LABEL, RANDOM_MIN_TILES } from './modes';
import { commonMinimum, dailyEntry, remidokuTopRanking } from './ranking';
import { LEVELS } from './remidoku';

describe('el pla del dia (mòdul lleuger de l’inici)', () => {
  it('té els mateixos noms i mides que els nivells del generador', () => {
    for (const id of ['normal', 'dificil'] as const) {
      expect(LEVEL_NAMES[id]).toBe(LEVELS[id].name);
      expect(LEVEL_SIZES[id]).toBe(LEVELS[id].size);
    }
  });

  it('segueix la taula de dificultat de la setmana', () => {
    // Del dilluns 14 al diumenge 20 de desembre del 2026.
    const week = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
    expect(week.map((day) => [dailyPlan(day).level, dailyPlan(day).clues])).toEqual([
      ['normal', 5],
      ['normal', 5],
      ['normal', 4],
      ['normal', 4],
      ['dificil', 4],
      ['dificil', 3],
      ['dificil', 3],
    ]);
    expect(dailyPlan('2026-12-15').label).toBe('Dimarts 15/12 · Mitjà');
    expect(dailyPlan('2026-12-19').size).toBe(6);
  });

  it('dona el mateix tauler que abans per a cada dia', () => {
    const spec = dailySpec('2026-12-15');
    expect(spec.options).toEqual({ clues: 5 });
    expect(spec.label).toBe('Dimarts 15/12 · Mitjà');
  });
});

describe('el resum del bàner de l’inici', () => {
  const today = '2026-12-15';

  it('sense haver-hi jugat: per jugar, sense ratxa', () => {
    const summary = dailySummary(today, parseStore(null));
    expect(summary.result).toBeNull();
    expect(summary.inProgress).toBeNull();
    expect(summary.streak).toBe(0);
    expect(summary.score).toBeUndefined();
  });

  it('resolt avui i ahir: el resultat, els punts i la ratxa', () => {
    const store = parseStore(
      JSON.stringify({
        daily: {
          '2026-12-15': { moves: 17, hints: 0, minimum: 15, seconds: 95 },
          '2026-12-14': { moves: 20, hints: 1, minimum: 16, seconds: 130 },
        },
        sound: true,
        games: {},
        archive: {},
      }),
    );
    const summary = dailySummary(today, store);
    expect(summary.result?.moves).toBe(17);
    expect(summary.score).toBe(5660);
    expect(summary.streak).toBe(2);
    expect(summary.best).toBe(2);
  });
});

describe('el dau: tauler a l’atzar', () => {
  it('no diu el nivell i demana el tauler gran amb poques pistes', () => {
    const spec = randomSpec('2026-12-15');
    expect(spec.label).toBe(RANDOM_LABEL);
    expect(spec.label.toLowerCase()).not.toMatch(/dif[ií]cil|mitj/);
    expect(spec.level).toBe('dificil');
    expect(spec.options).toEqual({ clues: 3, minTiles: RANDOM_MIN_TILES });
  });

  // Genera dotze taulers grans: amb totes les proves alhora, pot passar dels 5 s per defecte.
  it('sempre treu com a mínim 20 fitxes per posar', { timeout: 30_000 }, () => {
    for (let seed = 1; seed <= 12; seed++) {
      const puzzle = puzzleFor({ ...randomSpec('2026-12-15'), seed: seed * 7919 });
      expect(puzzle.size).toBe(6);
      expect(puzzle.pool.length).toBeGreaterThanOrEqual(RANDOM_MIN_TILES);
    }
  });
});

describe('la classificació del RemiDoku', () => {
  const row = (id: string, alias: string, moves: number, seconds: number, minimum = 15) => ({
    id,
    data: dailyEntry(alias, { moves, seconds, minimum, hints: 0 }),
  });
  const rows = [
    row('a', 'Laia', 15, 60),
    row('b', 'Arnau', 16, 90),
    row('c', 'Núria', 18, 120),
    row('d', 'Pau', 20, 300),
  ];

  it('el mínim del dia és el que més es repeteix', () => {
    expect(commonMinimum([...rows, row('x', 'Fals', 9, 10, 7)])).toBe(15);
    expect(commonMinimum([])).toBeUndefined();
  });

  it('ordena per índex i marca la teva fila', () => {
    const ranked = remidokuTopRanking(rows, 'b', null, 'Arnau', 10);
    expect(ranked.map((r) => r.entry.alias)).toEqual(['Laia', 'Arnau', 'Núria', 'Pau']);
    expect(ranked.map((r) => r.place)).toEqual([1, 2, 3, 4]);
    expect(ranked.find((r) => r.you)?.id).toBe('b');
  });

  it('si no ets entre els primers, la teva fila va a sota amb la posició', () => {
    const ranked = remidokuTopRanking(rows, 'd', null, 'Pau', 2);
    expect(ranked.map((r) => r.id)).toEqual(['a', 'b', 'd']);
    expect(ranked[2]).toMatchObject({ place: 4, you: true, gap: true });
  });

  it('sense publicar: el resultat del dispositiu, sense posició', () => {
    const mine = { moves: 17, hints: 0, minimum: 15, seconds: 95 };
    const ranked = remidokuTopRanking(rows, 'jo', mine, 'Jo', 10);
    expect(ranked.at(-1)).toMatchObject({ id: 'jo', place: 0, you: true, gap: true });
    expect(ranked.at(-1)?.entry.score).toBe(5660);
    // Sense compte, no s'hi afegeix res.
    expect(remidokuTopRanking(rows, null, mine, 'Jo', 10)).toHaveLength(4);
  });

  it('publicat però fora dels 50 llegits: la fila, sense posició', () => {
    const own = row('jo', 'Jo', 30, 900);
    const ranked = remidokuTopRanking(rows, 'jo', null, 'Jo', 10, own);
    expect(ranked.at(-1)).toMatchObject({ id: 'jo', place: 0, you: true, gap: true });
  });
});
