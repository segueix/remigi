import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PROBE_DAYS, RENDIMENT_KEY, currentTier, graphicsMode, meanFrame, probeFrames, resetTierForTests, setGraphicsMode, tierFromDevice } from './rendiment';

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

    it('desa la tria manual i torna a valorar el dispositiu en triar automàtic', () => {
      vi.stubGlobal('document', { documentElement: { toggleAttribute: vi.fn() } });
      setGraphicsMode('lleuger');
      resetTierForTests();
      expect(graphicsMode()).toBe('lleuger');
      expect(currentTier()).toBe('lleuger');
      setGraphicsMode('auto');
      expect(graphicsMode()).toBe('auto');
      expect(currentTier()).toBe('complet');
      expect(data.has(RENDIMENT_KEY)).toBe(false);
    });

    it('mesura les cascades a part del mapa i descarta les pauses entre jugades', () => {
      let next: FrameRequestCallback | undefined;
      vi.stubGlobal('document', { hidden: false, documentElement: { toggleAttribute: vi.fn() } });
      vi.stubGlobal('window', {
        matchMedia: (q: string) => ({ matches: q === '(any-pointer: coarse)' }),
        setTimeout: (fn: () => void) => fn(),
        clearTimeout: vi.fn(),
      });
      vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { next = fn; return 1; });
      vi.stubGlobal('cancelAnimationFrame', () => { next = undefined; });
      const run = (view: 'mapa' | 'joc', start: number, ms: number, count: number) => {
        const stop = probeFrames(view);
        for (let i = 0; i <= count; i++) next!(start + i * ms);
        stop!();
        expect(next).toBeUndefined();
      };
      run('mapa', 0, 16, 150);
      run('joc', 3000, 40, 75);
      run('joc', 50000, 40, 74);
      expect(currentTier()).toBe('complet');
      run('joc', 60000, 40, 1);
      expect(currentTier()).toBe('lleuger');
      expect(JSON.parse(data.get(RENDIMENT_KEY)!).lent).toBeGreaterThan(0);
      expect(graphicsMode()).toBe('auto');
      setGraphicsMode('auto');
      run('joc', 70000, 60, 24);
      expect(currentTier()).toBe('lleuger');
      setGraphicsMode('auto');
      run('joc', 80000, 16, 150);
      run('joc', 90000, 130, 1);
      run('joc', 91000, 16, 48);
      expect(currentTier()).toBe('complet');
      run('joc', 93000, 130, 3);
      expect(currentTier()).toBe('lleuger');
    });

    it('respecta el mode complet forçat també durant les cascades', () => {
      data.set(RENDIMENT_KEY, 'complet');
      vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
      const frame = vi.fn();
      vi.stubGlobal('requestAnimationFrame', frame);
      expect(probeFrames('joc')).toBeUndefined();
      expect(frame).not.toHaveBeenCalled();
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
