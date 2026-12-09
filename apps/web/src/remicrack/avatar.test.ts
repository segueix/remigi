import { beforeEach, describe, expect, it, vi } from 'vitest';
import { REMI_COLORS, REMI_DEFAULT, readAvatar, resetAll, saveAvatar } from './desat';

describe('el Remi (avatar)', () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
      clear: () => data.clear(),
    });
  });

  it('de sortida és lila, i es pot triar entre cinc colors: els quatre de les fitxes i el lila', () => {
    expect(REMI_DEFAULT).toBe('lila');
    expect(readAvatar()).toBe('lila');
    expect([...REMI_COLORS]).toEqual(['vermell', 'blau', 'taronja', 'negre', 'lila']);
  });

  it('el color triat es desa; un desat estrany torna al lila; començar de zero també', () => {
    saveAvatar('negre');
    expect(readAvatar()).toBe('negre');
    localStorage.setItem('remigi:remicrack:avatar', 'verd');
    expect(readAvatar()).toBe('lila');
    saveAvatar('blau');
    resetAll();
    expect(readAvatar()).toBe('lila');
  });
});
