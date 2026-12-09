import { describe, expect, it } from 'vitest';
import { CHAPTER_LENGTH, KIT_IDS, STORY, TITLES, chapterOfLevel, chapterTheme, titleOf } from './capitols';
import { THEMES } from './fons';
import { chapterMap } from './cami';

describe('els capítols', () => {
  it('un capítol cada 15 nivells (tres dies): el segon comença al nivell 16 i el tercer al 31', () => {
    expect(CHAPTER_LENGTH).toBe(15);
    expect([1, 15, 16, 30, 31, 150, 151].map(chapterOfLevel)).toEqual([1, 1, 2, 2, 3, 10, 11]);
  });

  it('la història del Remi: 10 capítols amb títol, frase i decoració pròpia, tots diferents', () => {
    expect(STORY).toHaveLength(10);
    expect(titleOf(1).name).toBe('La capsa del Remi');
    expect(titleOf(2).name).toBe('La riera dels comodins');
    expect(titleOf(10).name).toBe('La gran partida del Remigi');
    expect(new Set(STORY.map((t) => t.kit)).size).toBe(10);
    for (const t of STORY) {
      expect(t.tale).toBeTruthy();
      expect(KIT_IDS).toContain(t.kit);
    }
  });

  it('després, mode automàtic sense fi: el catàleg remenat, sense repetir el terra de dos capítols seguits', () => {
    expect(TITLES).toHaveLength(100);
    expect(new Set(TITLES.map((t) => t.name)).size).toBe(100);
    for (let chapter = 11; chapter < 1500; chapter++) expect(titleOf(chapter).ground, `capítol ${chapter}`).not.toBe(titleOf(chapter - 1).ground);
    for (let round = 0; round < 5; round++) {
      const names = new Set(Array.from({ length: 100 }, (_, k) => titleOf(11 + round * 100 + k).name));
      expect(names.size).toBe(100);
    }
    expect(titleOf(11).name).not.toBe(titleOf(111).name);
    // Alguns porten una decoració de la història, a l'atzar.
    const kits = Array.from({ length: 200 }, (_, k) => titleOf(11 + k).kit).filter(Boolean).length;
    expect(kits).toBeGreaterThan(40);
    expect(kits).toBeLessThan(140);
    expect(titleOf(5000)).toEqual(titleOf(5000));
  });

  it('cada capítol porta paisatges vàlids i el mapa es dibuixa', () => {
    for (const t of [...STORY, ...TITLES]) {
      expect(t.props[0]).toBe(t.ground);
      for (const th of t.themes) expect(THEMES[th]).toBeDefined();
    }
    for (let chapter = 1; chapter <= 140; chapter += 3) {
      expect(chapterMap(chapter, false).land.name).toBe(titleOf(chapter).name);
      expect(titleOf(chapter).themes).toContain(chapterTheme(chapter));
    }
  });
});
