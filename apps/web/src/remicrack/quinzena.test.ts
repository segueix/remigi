import { beforeEach, describe, expect, it } from 'vitest';
import { QUINZENA_ACTIVA, QUINZENA_PROVA_KEY, ambNovetats, capitolDeLaQuinzena, claimQuinzena, desbloquejats, premiDelCapitol, quinzenaFets, quinzenaPortal, recordQuinzenaWin } from './quinzena';
import { levelLayout } from './nivells';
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

describe('el premi del capítol de la quinzena', () => {
  it('regala una ajuda de cada i les formes i fitxes especials del mes del capítol', () => {
    const p = premiDelCapitol(11);
    expect(p.helps.length).toBe(5);
    expect(p.shapes).toEqual(['corona', 'campana']);
    expect(p.elements).toEqual(['ninot', 'pala']);
  });

  it('les novetats només surten als taulers a l’atzar després d’acabar el capítol', () => {
    expect(desbloquejats()).toEqual({ shapes: [], elements: [] });
    claimQuinzena(16);
    expect(desbloquejats()).toEqual({ shapes: ['corona', 'campana'], elements: ['ninot', 'pala'] });
    const base = levelLayout(30);
    let forma = 0;
    let fitxa = 0;
    for (let i = 0; i < 200; i++) {
      const R = (() => { let s = i * 7 + 1; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); })();
      const l = ambNovetats(base, R);
      if (l.family === 'corona' || l.family === 'campana') forma++;
      if (l.elements.some((id) => id === 'ninot' || id === 'pala')) fitxa++;
      expect(l.level).toBe(30);
    }
    expect(forma).toBeGreaterThan(50);
    expect(fitxa).toBeGreaterThan(50);
    // Sense res desbloquejat, el tauler no canvia.
    expect(ambNovetats(base, () => 0, { shapes: [], elements: [] })).toBe(base);
  });
});
