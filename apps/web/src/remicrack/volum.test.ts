import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_VOLUME, VOLUME_KEY, musicVolume, setMusicVolume, volumeGain } from './nadala';

describe('el volum de la música', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('per defecte, 60; es recorda i es queda entre 0 i 100', () => {
    expect(musicVolume()).toBe(DEFAULT_VOLUME);
    setMusicVolume(35);
    expect(localStorage.getItem(VOLUME_KEY)).toBe('35');
    expect(musicVolume()).toBe(35);
    setMusicVolume(140);
    expect(musicVolume()).toBe(100);
    setMusicVolume(-3);
    expect(musicVolume()).toBe(0);
    localStorage.setItem(VOLUME_KEY, 'fluix');
    expect(musicVolume()).toBe(DEFAULT_VOLUME);
  });

  it('el guany creix amb el volum i mai no és zero (les rampes no hi poden arribar)', () => {
    expect(volumeGain(0)).toBeGreaterThan(0);
    expect(volumeGain(0)).toBeLessThan(0.001);
    expect(volumeGain(DEFAULT_VOLUME)).toBeCloseTo(0.48, 2);
    expect(volumeGain(100)).toBeGreaterThan(volumeGain(50));
  });
});
