import { afterEach, expect, it, vi } from 'vitest';
import { rememberWin, replayOf, resetAll } from './desat';
import { START_PROGRESS, levelParams, numbersFactor, FAMILY_FACTOR, baseTarget } from './dificultat';
import { recordAttempt } from './impuls';
import { newGame, spawnOf, starsOf } from './partida';
import { cascadeShare } from './remicrack';

afterEach(() => vi.unstubAllGlobals());

it('conserva més cadenes a mesura que augmenta el rang', () => {
  expect([3, 4, 5, 6].map(cascadeShare)).toEqual([0, 0.2, 0.35, 0.5]);
  const game = newGame({ ...START_PROGRESS, level: 15 }, 15, false, false, 42);
  expect(spawnOf(game).keepCascade).toBe(cascadeShare(game.layout.numbers));
});

it('les estrelles de punts esperen que la missió es compleixi', () => {
  const c = { score: 1600, target: 1000, objective: { kind: 'trios' as const, amount: 4 }, objectiveDone: 3 };
  expect(starsOf(c)).toBe(0);
  expect(starsOf({ ...c, objectiveDone: 4 })).toBe(3);
  expect(starsOf({ ...c, objectiveDone: 4, score: 10 })).toBe(1);
});

it('repetir conserva el grau i els punts i els regals no fan créixer la missió', () => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
  const first = newGame({ ...START_PROGRESS, level: 35, step: 12 }, 35, false, false, 123);
  rememberWin(35, first.target, 12);
  rememberWin(35, 99999, 42);
  const retry = () => newGame({ ...START_PROGRESS, level: 90, step: 42 }, 35, false, false, 123);
  for (const bonus of [0, 1, 2, 3, 3]) {
    recordAttempt(35, 1, 500, 1600);
    const c = retry();
    expect(c.moves).toBe(first.moves + bonus);
    expect(c.target).toBe(first.target);
    expect(c.objective).toEqual(first.objective);
    if (bonus === 3) expect(c.help).toBeGreaterThan(first.help);
  }
  recordAttempt(35, 3, 1700, 1600);
  expect(retry().moves).toBe(first.moves);
  resetAll();
  expect(replayOf(35)).toBeUndefined();
});

it('a l’escala de quatre números els punts segueixen els moviments disponibles', () => {
  const scale = (step: number, level: number) => levelParams(step, 0, 'escala', level, [], 4);
  const hard = scale(42, 305);
  const normal = scale(42, 310);
  expect(hard.moves).toBe(16);
  expect(hard.rhythm).toBe('dificil');
  const expected = baseTarget(42) * FAMILY_FACTOR.escala * numbersFactor(4, 'escala') * 16 / 20;
  expect(Math.abs(normal.target - expected)).toBeLessThanOrEqual(5);
  expect(Math.abs(hard.target - normal.target * 1.1)).toBeLessThan(12);
  expect(Math.abs(scale(0, 305).target - scale(0, 310).target * 1.1)).toBeLessThan(12);
});
