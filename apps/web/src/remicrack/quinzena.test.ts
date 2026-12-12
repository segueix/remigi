import { beforeEach, describe, expect, it } from 'vitest';
import { QUINZENA_ACTIVA, QUINZENA_PROVA_KEY, capitolDeLaQuinzena, quinzenaFets, quinzenaPortal, recordQuinzenaWin } from './quinzena';
import { STORY } from './capitols';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as { localStorage?: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  } as Storage;
});

describe('el capítol de la quinzena', () => {
  it('està desactivat fins que s’activi', () => {
    expect(QUINZENA_ACTIVA).toBe(false);
    expect(quinzenaPortal(new Date(2026, 11, 3), 1)).toBeNull();
  });

  it('cada quinzena, el primer capítol que s’estrena', () => {
    expect(capitolDeLaQuinzena(new Date(2026, 11, 3))).toBe(1);
    expect(capitolDeLaQuinzena(new Date(2026, 11, 20))).toBe(6);
    expect(capitolDeLaQuinzena(new Date(2027, 0, 15))).toBe(11);
    expect(capitolDeLaQuinzena(new Date(2027, 0, 16))).toBe(16);
    expect(capitolDeLaQuinzena(new Date(2026, 10, 30))).toBeNull();
    // Un capítol que la història encara no té: cap.
    expect(capitolDeLaQuinzena(new Date(2030, 0, 1))).toBeNull();
    expect(STORY.length).toBeGreaterThanOrEqual(16);
  });

  it('en prova, el portal surt fins que s’arriba al capítol pel camí o s’acaben els 15 taulers', () => {
    store.set(QUINZENA_PROVA_KEY, 'on');
    const gener = new Date(2027, 0, 5);
    expect(quinzenaPortal(gener, 1)).toBe(11);
    expect(quinzenaPortal(gener, 150)).toBe(11);
    expect(quinzenaPortal(gener, 151)).toBeNull();
    for (let i = 0; i < 20; i++) recordQuinzenaWin(11);
    expect(quinzenaFets(11)).toBe(15);
    expect(quinzenaPortal(gener, 1)).toBeNull();
  });
});
