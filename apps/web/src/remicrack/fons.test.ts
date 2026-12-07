import { describe, expect, it } from 'vitest';
import { CHAPTER_LEVELS, MOMENT_ORDER, THEME_ORDER, luminance, momentOf, sceneFor, themeName, themeOf } from './fons';
import { chapterName } from './nivells';

describe('fons: un tema per capítol i una escena per nivell', () => {
  it('els 10 nivells d’un capítol comparteixen tema; el nivell 11 en canvia', () => {
    for (let level = 1; level <= 10; level++) expect(sceneFor(level).theme).toBe('paisatge');
    expect(sceneFor(11).theme).toBe('mar');
    expect(sceneFor(1).moment).toBe('mati');
    expect(sceneFor(20).theme).toBe('mar');
    expect(sceneFor(21).theme).toBe('bosc');
  });

  it('els 10 primers capítols fan els 10 temes; després, voltes remenades, mai el mateix tema dos capítols seguits', () => {
    expect(Array.from({ length: 10 }, (_, k) => themeOf(k + 1))).toEqual([...THEME_ORDER]);
    for (let chapter = 2; chapter <= 300; chapter++) expect(themeOf(chapter), `capítol ${chapter}`).not.toBe(themeOf(chapter - 1));
    for (let round = 1; round < 20; round++) {
      const themes = Array.from({ length: 10 }, (_, k) => themeOf(round * 10 + k + 1));
      expect(new Set(themes).size).toBe(10);
    }
    // Les voltes no són sempre iguals.
    const orders = new Set(Array.from({ length: 10 }, (_, r) => Array.from({ length: 10 }, (_, k) => themeOf(r * 10 + k + 1)).join()));
    expect(orders.size).toBeGreaterThan(5);
  });

  it('dins d’un capítol, cada nivell té un moment del dia diferent (els 10) i una escena diferent', () => {
    for (let chapter = 1; chapter <= 40; chapter++) {
      const levels = Array.from({ length: CHAPTER_LEVELS }, (_, i) => (chapter - 1) * CHAPTER_LEVELS + i + 1);
      expect(new Set(levels.map(momentOf)).size).toBe(MOMENT_ORDER.length);
      const drawings = new Set(levels.map((l) => JSON.stringify(sceneFor(l).layers)));
      expect(drawings.size).toBe(CHAPTER_LEVELS);
    }
    // Dos nivells seguits no comencen mai igual, tampoc entre capítols.
    for (let level = 2; level <= 400; level++) {
      const [a, b] = [sceneFor(level - 1), sceneFor(level)];
      expect(a.theme !== b.theme || a.moment !== b.moment, `nivell ${level}`).toBe(true);
    }
  });

  it('és reproduïble i ben format: colors vàlids, capes, safata fosca', () => {
    for (const level of [1, 7, 13, 58, 99, 101, 250, 1000]) {
      const a = sceneFor(level);
      expect(JSON.stringify(sceneFor(level))).toBe(JSON.stringify(a));
      expect(a.layers.length).toBeGreaterThan(3);
      for (const c of a.sky) expect(c).toMatch(/^#[0-9a-f]{6}$/);
      expect(luminance(a.vars['--rc-safata']!)).toBeLessThan(0.04);
      for (const layer of a.layers)
        for (const s of layer.shapes) for (const v of Object.values(s.attrs)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('el nom del capítol és el del tema', () => {
    expect(chapterName(1)).toBe(themeName(1));
    expect(chapterName(2)).toBe('Mar i illes');
  });
});
