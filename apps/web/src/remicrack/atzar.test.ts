import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HELP_IDS, RANDOM_REWARD_EVERY, RANDOM_REWARDS_PER_DAY, randomBoardsLeft, readRandomDay, recordRandomWin, resetAll } from './desat';

describe("taulers a l'atzar: una ajuda cada 3 guanyats, fins a 2 al dia", () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) });
  });

  it('dona una ajuda al 3r i al 6è tauler guanyat del dia, i prou', () => {
    const day = new Date(2026, 11, 10, 18);
    const prizes = Array.from({ length: 10 }, () => recordRandomWin(day).prize);
    expect(prizes.map((p) => p !== null)).toEqual([false, false, true, false, false, true, false, false, false, false]);
    expect(prizes.filter(Boolean)).toHaveLength(RANDOM_REWARDS_PER_DAY);
    // Dues ajudes diferents, i de les que es poden guanyar.
    const [a, b] = prizes.filter((p) => p !== null);
    expect(a).not.toBe(b);
    expect(HELP_IDS).toContain(a);
    expect(readRandomDay(day)).toEqual({ won: 10, given: 2 });
    expect(randomBoardsLeft(readRandomDay(day))).toBe(0);
  });

  it('el compte torna a zero l’endemà i diu quants en falten', () => {
    const today = new Date(2026, 11, 10, 18);
    recordRandomWin(today);
    expect(randomBoardsLeft(readRandomDay(today))).toBe(RANDOM_REWARD_EVERY - 1);
    const tomorrow = new Date(2026, 11, 11, 9);
    expect(readRandomDay(tomorrow)).toEqual({ won: 0, given: 0 });
    expect(randomBoardsLeft(readRandomDay(tomorrow))).toBe(RANDOM_REWARD_EVERY);
  });

  it('començar de zero ho esborra', () => {
    const day = new Date(2026, 11, 10, 18);
    recordRandomWin(day);
    resetAll();
    expect(readRandomDay(day)).toEqual({ won: 0, given: 0 });
  });
});
