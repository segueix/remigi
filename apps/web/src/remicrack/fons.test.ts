import { describe, expect, it } from 'vitest';
import { CHAPTER_LEVELS, MOMENT_ORDER, luminance, momentOf, sceneFor, themeName, themeOf } from './fons';
import { titleOf } from './capitols';
import { chapterName } from './nivells';

describe('fons: un tema per capítol i una escena per nivell', () => {
  it('els 15 nivells d’un capítol comparteixen tema, el del títol', () => {
    for (let level = 1; level <= 15; level++) expect(sceneFor(level).theme).toBe('paisatge');
    expect(sceneFor(1).moment).toBe('mati');
    // El capítol 3 (nivells 31–45) és «El bosc de les escales»; el 4, «El poble dels trios»; el 9, «La nit dels estels».
    expect(sceneFor(31).theme).toBe('bosc');
    expect(sceneFor(46).theme).toBe('ciutat');
    expect(themeOf(9)).toBe('espai');
    for (let chapter = 1; chapter <= 600; chapter++) expect(titleOf(chapter).themes, `capítol ${chapter}`).toContain(themeOf(chapter));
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

  it('el nom del capítol és el títol, el mateix al camí i a la partida', () => {
    expect(chapterName(1)).toBe(themeName(1));
    expect(chapterName(1)).toBe('La capsa del Remi');
    expect(chapterName(2)).toBe('La riera dels comodins');
    expect(chapterName(10)).toBe('La gran partida del Remigi');
  });
});
