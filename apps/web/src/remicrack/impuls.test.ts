import { describe, expect, it, vi } from 'vitest';
import { claimChainGift, impulsFor, impulsText, IMPULS_KEY, MAX_GIFT_JOKERS, noteAttempt, parseBook, readImpuls, recordAttempt, takeChainGift } from './impuls';

describe('impuls d’un nou intent', () => {
  it('sense intents fallats no n’hi ha', () => {
    expect(impulsFor(undefined)).toBeNull();
  });

  it('1r intent nou: una «Cadenes potenciades» de regal, un sol cop', () => {
    expect(impulsFor({ tries: 1, best: 0.97, at: 0 })).toEqual({ chains: 1, jokers: 0 });
    expect(impulsFor({ tries: 1, best: 0.3, at: 0 })).toEqual({ chains: 1, jokers: 0 });
    expect(impulsFor({ tries: 1, best: 0.3, at: 0, gifted: true })).toBeNull();
    const book = noteAttempt({}, 9, 2, 800, 1000, 1);
    const first = claimChainGift(book, 9);
    expect(first.given).toBe(true);
    expect(claimChainGift(first.book, 9).given).toBe(false);
    // En fallar un altre cop, el regal no torna (ara toquen els comodins).
    const again = noteAttempt(first.book, 9, 1, 700, 1000, 2);
    expect(again['9']!.gifted).toBe(true);
    expect(claimChainGift(again, 9).given).toBe(false);
    expect(impulsFor(again['9'])).toEqual({ chains: 0, jokers: 2, extraMoves: 1 });
  });

  it('2n intent i després: comodins de regal, més com més lluny i com més intents, fins a 3', () => {
    expect(impulsFor({ tries: 2, best: 0.95, at: 0 })).toEqual({ chains: 0, jokers: 1, extraMoves: 1 });
    expect(impulsFor({ tries: 2, best: 0.8, at: 0 })!.jokers).toBe(2);
    expect(impulsFor({ tries: 2, best: 0.5, at: 0 })!.jokers).toBe(3);
    expect(impulsFor({ tries: 3, best: 0.95, at: 0 })!.jokers).toBe(2);
    expect(impulsFor({ tries: 9, best: 0.2, at: 0 })!.jokers).toBe(MAX_GIFT_JOKERS);
    // Amb l'objectiu ja rebaixat pels intents fallats, no més de 2.
    expect(impulsFor({ tries: 5, best: 0.3, at: 0 }, true)!.jokers).toBe(2);
  });

  it('apunta el millor intent i oblida el nivell amb ★★★', () => {
    let book = noteAttempt({}, 7, 2, 800, 1000, 1);
    book = noteAttempt(book, 7, 1, 600, 1000, 2);
    expect(book['7']).toEqual({ tries: 2, best: 0.8, at: 2 });
    expect(noteAttempt(book, 7, 3, 1700, 1000)['7']).toBeUndefined();
  });

  it('només recorda els darrers nivells provats', () => {
    let book = {};
    for (let l = 1; l <= 20; l++) book = noteAttempt(book, l, 1, 100, 1000, l);
    expect(Object.keys(book).sort((a, b) => +a - +b)).toEqual(Array.from({ length: 12 }, (_, i) => String(i + 9)));
  });

  it('descarta dades malmeses', () => {
    expect(parseBook({ '3': { tries: 2, best: 0.5, at: 1 }, x: { tries: 1, best: 0.2 }, '4': { tries: 0, best: 0.2 }, '5': { tries: 1, best: 2 } })).toEqual({ '3': { tries: 2, best: 0.5, at: 1 } });
    expect(parseBook('hola')).toEqual({});
  });

  it('es desa i es llegeix', () => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) });
    recordAttempt(4, 0, 400, 1600);
    expect(readImpuls(4)).toEqual({ chains: 1, jokers: 0 });
    expect(takeChainGift(4)).toBe(true);
    expect(takeChainGift(4)).toBe(false);
    expect(readImpuls(4)).toBeNull();
    recordAttempt(4, 2, 1200, 1600);
    expect(readImpuls(4)).toEqual({ chains: 0, jokers: 3, extraMoves: 1 });
    recordAttempt(4, 3, 1700, 1600);
    expect(readImpuls(4)).toBeNull();
    expect(data.has(IMPULS_KEY)).toBe(true);
    vi.unstubAllGlobals();
  });

  it('es diu en poques paraules', () => {
    expect(impulsText({ chains: 1, jokers: 0 })).toBe('Cadenes potenciades de regal');
    expect(impulsText({ chains: 0, jokers: 1 })).toBe('1 comodí de regal');
    expect(impulsText({ chains: 0, jokers: 2 })).toBe('2 comodins de regal');
  });

  it('descarta dades malmeses i guarda el regal', () => {
    expect(parseBook({ '3': { tries: 1, best: 0.5, at: 1, gifted: true } })).toEqual({ '3': { tries: 1, best: 0.5, at: 1, gifted: true } });
  });
});
