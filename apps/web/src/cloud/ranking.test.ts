import { describe, expect, it } from 'vitest';
import {
  MAX_ALIAS,
  legacyDayEntry,
  cleanAlias,
  dayEntry,
  dayRanking,
  liveStreak,
  parseDayEntry,
  rankScore,
  streakRanking,
  streakRecord,
  type PlayerEntry,
} from './ranking';

describe('rànquing del dia', () => {
  it('les victòries van per jugades i sempre per davant de les derrotes', () => {
    expect(rankScore({ won: true, moves: 9, points: 0, rivals: 120 })).toBe(9 * 1000 + 999 - 120);
    expect(rankScore({ won: true, moves: 999, points: 0 })).toBeLessThan(rankScore({ won: false, moves: 5, points: 0 }));
    expect(rankScore({ won: false, moves: 20, points: 23 })).toBe(1_000_000 + 23_000 + 20);
  });

  it('desempat: amb les mateixes jugades, millor qui deixa els rivals amb més punts', () => {
    const fort = rankScore({ won: true, moves: 12, points: 0, rivals: 150 });
    const fluix = rankScore({ won: true, moves: 12, points: 0, rivals: 40 });
    expect(fort).toBeLessThan(fluix);
    // Però una jugada menys sempre val més que qualsevol desempat.
    expect(rankScore({ won: true, moves: 11, points: 0, rivals: 0 })).toBeLessThan(fort);
    // Entre derrotes: menys punts i, si empaten, menys jugades.
    expect(rankScore({ won: false, moves: 18, points: 30 })).toBeLessThan(rankScore({ won: false, moves: 20, points: 30 }));
  });

  it('si les regles publicades són les d’abans, es desa el format d’abans', () => {
    const entry = dayEntry({ day: '2026-11-20', won: true, moves: 12, points: 0, rivals: 80 }, 'Anna', 2);
    expect(legacyDayEntry(entry)).toEqual({ alias: 'Anna', won: true, moves: 12, points: 0, score: 12, streak: 2 });
  });

  it('el que es desa porta l’àlies net i el score', () => {
    const entry = dayEntry({ day: '2026-11-20', won: true, moves: 12, points: 0, rivals: 99 }, '  Anna   Puig  ', 3);
    expect(entry).toEqual({ alias: 'Anna Puig', won: true, moves: 12, points: 0, rivals: 99, score: 12_900, streak: 3 });
  });

  it('l’àlies no passa del límit i mai no queda buit', () => {
    expect(cleanAlias('x'.repeat(40))).toHaveLength(MAX_ALIAS);
    expect(cleanAlias('   ')).toBe('Jugador');
  });

  it('ordena (també els resultats d’abans del desempat), comparteix posició als empats i marca la teva fila', () => {
    const rows = [
      { id: 'c', data: { alias: 'C', won: false, moves: 20, points: 12, score: 1012, streak: 0 } },
      { id: 'a', data: { alias: 'A', won: true, moves: 9, points: 0, rivals: 60, score: 9939, streak: 2 } },
      { id: 'b', data: { alias: 'B', won: true, moves: 9, points: 0, rivals: 60, score: 9939, streak: 1 } },
      // D'abans del desempat (sense `rivals`): compta com a 0 i queda darrere.
      { id: 'd', data: { alias: 'D', won: true, moves: 9, points: 0, score: 9, streak: 1 } },
      { id: 'x', data: { alias: 'Trampós', won: 'sí' } },
    ];
    const ranking = dayRanking(rows, 'c');
    expect(ranking.map((r) => [r.id, r.place])).toEqual([
      ['a', 1],
      ['b', 1],
      ['d', 3],
      ['c', 4],
    ]);
    expect(ranking.find((r) => r.id === 'c')?.you).toBe(true);
  });

  it('descarta files sense forma', () => {
    expect(parseDayEntry(null)).toBeNull();
    expect(parseDayEntry({ alias: 'A', won: true, moves: -1, points: 0, score: 0, streak: 0 })).toBeNull();
  });
});

describe('rànquing de ratxes', () => {
  const player = (streak: number, lastDay: string): PlayerEntry => ({ alias: 'P', streak, bestStreak: streak, lastDay });

  it('una ratxa només és viva si ha jugat avui o ahir', () => {
    expect(liveStreak(player(4, '2026-11-20'), '2026-11-20')).toBe(4);
    expect(liveStreak(player(4, '2026-11-19'), '2026-11-20')).toBe(4);
    expect(liveStreak(player(4, '2026-11-18'), '2026-11-20')).toBe(0);
  });

  it('ordena de més a menys i treu les ratxes mortes', () => {
    const rows = [
      { id: 'a', data: player(3, '2026-11-20') },
      { id: 'b', data: player(9, '2026-11-10') },
      { id: 'c', data: player(5, '2026-11-19') },
    ];
    expect(streakRanking(rows, '2026-11-20', null).map((r) => [r.id, r.entry.streak, r.place])).toEqual([
      ['c', 5, 1],
      ['a', 3, 2],
    ]);
  });
});

describe('streakRecord', () => {
  const row = (id: string, alias: string, streak: number, bestStreak: number, lastDay: string) => ({
    id,
    data: { alias, streak, bestStreak, lastDay },
  });

  it('agafa la ratxa més llarga de sempre i tots els que la tenen', () => {
    const record = streakRecord(
      [row('a', 'Anna', 0, 9, '2026-11-01'), row('b', 'Bet', 9, 9, '2026-11-30'), row('c', 'Cesc', 3, 5, '2026-11-30')],
      '2026-12-01',
    );
    expect(record).toEqual({
      days: 9,
      holders: [
        { id: 'a', alias: 'Anna', live: false },
        { id: 'b', alias: 'Bet', live: true },
      ],
    });
  });

  it('sense ratxes no hi ha rècord', () => {
    expect(streakRecord([], '2026-12-01')).toBeNull();
  });
});

describe('classificació del Tretigis', () => {
  it('ordena per millor puntuació, treu els zeros i les fitxes dolentes', async () => {
    const { tretigisRanking } = await import('./ranking');
    const rows = tretigisRanking(
      [
        { id: 'a', data: { alias: 'Anna', best: 300 } },
        { id: 'b', data: { alias: 'Biel', best: 900 } },
        { id: 'c', data: { alias: 'Cesc', best: 0 } },
        { id: 'd', data: { alias: 'Dani', best: -5 } },
        { id: 'e', data: { best: 50 } },
      ],
      'a',
    );
    expect(rows.map((r) => [r.entry.alias, r.place, r.you])).toEqual([
      ['Biel', 1, false],
      ['Anna', 2, true],
    ]);
  });

  it('si no hi ets però tens rècord, la teva fila va a sota', async () => {
    const { tretigisRanking, tretigisEntry } = await import('./ranking');
    const rows = tretigisRanking([{ id: 'b', data: { alias: 'Biel', best: 900 } }], 'me', tretigisEntry(120.7, 'Jo'));
    expect(rows.at(-1)).toMatchObject({ id: 'me', you: true, gap: true, entry: { alias: 'Jo', best: 120 } });
  });
});

describe('classificació del RemiCrack', () => {
  it('ordena per nivell i, al mateix nivell, per estrelles; treu qui no ha superat cap nivell i les fitxes dolentes', async () => {
    const { remicrackRanking } = await import('./ranking');
    const rows = remicrackRanking(
      [
        { id: 'a', data: { alias: 'Anna', level: 12, stars: 20 } },
        { id: 'b', data: { alias: 'Biel', level: 30, stars: 50 } },
        { id: 'c', data: { alias: 'Cesc', level: 12, stars: 31 } },
        { id: 'd', data: { alias: 'Dani', level: 1, stars: 0 } },
        { id: 'e', data: { alias: 'Eli', level: 0, stars: 0 } },
        { id: 'f', data: { level: 40, stars: 3 } },
        { id: 'g', data: { alias: 'Gal', level: 12, stars: 31 } },
      ],
      'a',
    );
    expect(rows.map((r) => [r.entry.alias, r.place, r.you])).toEqual([
      ['Biel', 1, false],
      ['Cesc', 2, false],
      ['Gal', 2, false],
      ['Anna', 4, true],
    ]);
  });

  it('si no hi ets però ja has superat algun nivell, la teva fila va a sota', async () => {
    const { remicrackRanking, remicrackEntry } = await import('./ranking');
    const rows = remicrackRanking([{ id: 'b', data: { alias: 'Biel', level: 30, stars: 50 } }], 'me', remicrackEntry(7.9, 12, 'Jo'));
    expect(rows.at(-1)).toMatchObject({ id: 'me', you: true, gap: true, entry: { alias: 'Jo', level: 7, stars: 12 } });
    expect(remicrackRanking([], 'me', remicrackEntry(1, 0, 'Jo'))).toEqual([]);
  });

  it('només puja la fila de l’aparell si va més avançada', async () => {
    const { isAhead } = await import('./remicrackRankSync');
    const e = (level: number, stars: number) => ({ alias: 'Jo', level, stars });
    expect(isAhead(e(5, 3), null)).toBe(true);
    expect(isAhead(e(5, 3), e(4, 9))).toBe(true);
    expect(isAhead(e(5, 4), e(5, 3))).toBe(true);
    expect(isAhead(e(5, 3), e(5, 3))).toBe(false);
    expect(isAhead(e(3, 9), e(5, 0))).toBe(false);
  });
});
