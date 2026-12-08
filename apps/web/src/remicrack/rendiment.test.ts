import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PROBE_DAYS, RENDIMENT_KEY, currentTier, meanFrame, resetTierForTests, tierFromDevice } from './rendiment';

describe('el mode lleuger (mòbils de gama baixa)', () => {
  it('es decideix per la memòria, els nuclis i l’estalvi de dades', () => {
    expect(tierFromDevice({ deviceMemory: 1, hardwareConcurrency: 8 })).toBe('lleuger');
    expect(tierFromDevice({ deviceMemory: 2, hardwareConcurrency: 8 })).toBe('lleuger');
    expect(tierFromDevice({ deviceMemory: 4, hardwareConcurrency: 4 })).toBe('lleuger');
    expect(tierFromDevice({ deviceMemory: 4, hardwareConcurrency: 8 })).toBe('complet');
    expect(tierFromDevice({ deviceMemory: 8, hardwareConcurrency: 8 })).toBe('complet');
    expect(tierFromDevice({ deviceMemory: 8, hardwareConcurrency: 8, saveData: true })).toBe('lleuger');
    // Sense la memòria (Safari): només amb 2 nuclis o menys.
    expect(tierFromDevice({ hardwareConcurrency: 2 })).toBe('lleuger');
    expect(tierFromDevice({ hardwareConcurrency: 6 })).toBe('complet');
    expect(tierFromDevice({})).toBe('complet');
  });

  it('els fotogrames: una pausa sola no fa lent un mòbil ràpid', () => {
    const quick = Array.from({ length: 150 }, () => 16.7);
    quick[10] = 400;
    quick[90] = 250;
    expect(meanFrame(quick)).toBeLessThan(20);
    expect(meanFrame(Array.from({ length: 150 }, () => 40))).toBeGreaterThan(28);
    expect(meanFrame([])).toBe(0);
  });

  describe('el que es desa', () => {
    let data: Map<string, string>;
    beforeEach(() => {
      data = new Map();
      vi.stubGlobal('localStorage', {
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, v: string) => void data.set(k, v),
        removeItem: (k: string) => void data.delete(k),
      });
      vi.stubGlobal('window', {});
      vi.stubGlobal('navigator', { deviceMemory: 8, hardwareConcurrency: 8 });
      resetTierForTests();
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      resetTierForTests();
    });

    it('un mòbil potent, en complet', () => {
      expect(currentTier()).toBe('complet');
    });

    it('un mòbil de gama baixa, en lleuger', () => {
      vi.stubGlobal('navigator', { deviceMemory: 2, hardwareConcurrency: 8 });
      expect(currentTier()).toBe('lleuger');
    });

    it('es pot forçar', () => {
      data.set(RENDIMENT_KEY, 'lleuger');
      expect(currentTier()).toBe('lleuger');
      resetTierForTests();
      vi.stubGlobal('navigator', { deviceMemory: 1, hardwareConcurrency: 4 });
      data.set(RENDIMENT_KEY, 'complet');
      expect(currentTier()).toBe('complet');
    });

    it('una baixada per fotogrames lents es recorda uns dies i després es torna a mesurar', () => {
      data.set(RENDIMENT_KEY, JSON.stringify({ lent: Date.now() - 86_400_000 }));
      expect(currentTier()).toBe('lleuger');
      resetTierForTests();
      data.set(RENDIMENT_KEY, JSON.stringify({ lent: Date.now() - (PROBE_DAYS + 1) * 86_400_000 }));
      expect(currentTier()).toBe('complet');
    });
  });
});
