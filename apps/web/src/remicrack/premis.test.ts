import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_HELPS, gainHelps, levelPrize, readHelps, type Helps } from './desat';

const helps = (over: Partial<Helps> = {}): Helps => ({ martell: 2, canvi: 2, moviments: 2, noves: 2, cadenes: 2, pista: 2, ...over });

describe('ajudes per nivell superat', () => {
  it('tantes com estrelles, i totes diferents', () => {
    for (const stars of [1, 2, 3]) {
      const prize = levelPrize(10, stars, 0, helps());
      expect(prize).toHaveLength(stars);
      expect(new Set(prize).size).toBe(stars);
    }
  });

  it('primer les que en tens menys; amb empat, va girant amb el nivell', () => {
    expect(levelPrize(7, 2, 0, helps({ noves: 0, canvi: 1 }))).toEqual(['noves', 'canvi']);
    expect(levelPrize(1, 1, 0, helps())).toEqual(['canvi']);
    expect(levelPrize(2, 1, 0, helps())).toEqual(['moviments']);
  });

  it('repetir un nivell només en dona per les estrelles noves', () => {
    expect(levelPrize(5, 3, 1, helps())).toHaveLength(2);
    expect(levelPrize(5, 2, 2, helps())).toEqual([]);
    expect(levelPrize(5, 1, 3, helps())).toEqual([]);
  });

  it('les que ja són al màxim no en donen', () => {
    const full = helps({ martell: MAX_HELPS, canvi: MAX_HELPS, moviments: MAX_HELPS });
    expect(levelPrize(3, 3, 0, full)).toEqual(['noves', 'cadenes', 'pista']);
    expect(levelPrize(3, 3, 0, { ...full, noves: MAX_HELPS, cadenes: MAX_HELPS, pista: MAX_HELPS })).toEqual([]);
  });

  it('també es guanyen pistes', () => {
    // Amb les pistes a zero (com en començar), són les primeres que toquen.
    expect(levelPrize(1, 1, 0, helps({ pista: 0 }))).toEqual(['pista']);
    expect(levelPrize(4, 1, 0, helps())).toEqual(['cadenes']);
    expect(levelPrize(5, 1, 0, helps())).toEqual(['pista']);
  });
});

describe('guanyar ajudes', () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
      clear: () => data.clear(),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('suma una de cada que toca, sense passar del màxim', () => {
    gainHelps(['martell', 'noves']);
    expect(readHelps()).toMatchObject({ martell: 3, canvi: 2, moviments: 2, noves: 3, cadenes: 2, pista: 0 });
    gainHelps(['pista', 'pista']);
    expect(readHelps().pista).toBe(2);
    for (let i = 0; i < 12; i++) gainHelps(['martell']);
    expect(readHelps().martell).toBe(MAX_HELPS);
  });
});
