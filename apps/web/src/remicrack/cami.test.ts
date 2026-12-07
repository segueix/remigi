import { describe, expect, it } from 'vitest';
import { LAND_ORDER, chapterBounds, chapterMap, chapterRope, isChristmas, landIndexOf, landOf, lightAt, nodePos } from './cami';
import { levelTiles, tileColor } from '../screens/RemiCrackMapa';

describe('el camí dels nivells', () => {
  it('canvia de terra cada 30 nivells (tres capítols)', () => {
    expect([1, 2, 3, 4, 6, 7].map(landIndexOf)).toEqual([0, 0, 0, 1, 1, 2]);
    expect(LAND_ORDER.map((_, i) => landOf(i).ground)).toEqual([...LAND_ORDER]);
  });

  it('després de les set terres, les combina sense repetir mai la d\'abans', () => {
    for (let i = 1; i < 80; i++) {
      expect(landOf(i).ground).not.toBe(landOf(i - 1).ground);
      expect(landOf(i).props.length).toBeGreaterThan(0);
    }
    expect(landOf(LAND_ORDER.length).props).toHaveLength(2);
  });

  it('els nivells pugen i cada capítol els conté', () => {
    expect(nodePos(2).y).toBeLessThan(nodePos(1).y);
    const { top, bottom } = chapterBounds(1);
    for (let l = 1; l <= 10; l++) {
      const { y } = nodePos(l);
      expect(y).toBeGreaterThan(top);
      expect(y).toBeLessThan(bottom);
    }
    expect(chapterBounds(2).bottom).toBeCloseTo(top);
  });

  it('el mapa és el mateix cada vegada i el Nadal hi posa neu', () => {
    const a = chapterMap(5, false);
    expect(chapterMap(5, false)).toBe(a);
    expect(chapterRope(5, 44, false)).toBe(chapterRope(5, 44, false));
    expect(chapterMap(5, true).ground).not.toBe(a.ground);
    expect(chapterMap(4, false).newLand).toBe(true);
    expect(chapterMap(5, false).newLand).toBe(false);
  });

  it('és Nadal tot el desembre', () => {
    expect(isChristmas(new Date(2026, 11, 1))).toBe(true);
    expect(isChristmas(new Date(2026, 11, 31))).toBe(true);
    expect(isChristmas(new Date(2027, 0, 1))).toBe(false);
  });

  it('la llum segueix l\'hora del jugador', () => {
    expect(lightAt(13).amount).toBe(0);
    expect(lightAt(13).night).toBe(0);
    expect(lightAt(23).night).toBe(1);
    expect(lightAt(2).name).toBe('nit');
    expect(lightAt(7.5).name).toBe('alba');
    expect(lightAt(18.3).night).toBeGreaterThan(0);
  });
});

describe('els números amb fitxes', () => {
  it('fa servir fitxes de l\'1 al 13', () => {
    expect(levelTiles(7)).toEqual([7]);
    expect(levelTiles(12)).toEqual([12]);
    expect(levelTiles(101)).toEqual([10, 1]);
    expect(levelTiles(45)).toEqual([4, 5]);
    expect(levelTiles(113)).toEqual([1, 13]);
  });

  it('un 0 que no s\'hi pot enganxar va sol', () => {
    expect(levelTiles(100)).toEqual([10, 0]);
    expect(levelTiles(20)).toEqual([2, 0]);
    for (let l = 1; l < 1000; l++) expect(levelTiles(l).join('')).toBe(String(l));
  });

  it('cada valor té un color (i el seu símbol)', () => {
    expect([1, 2, 3, 4, 5].map(tileColor)).toEqual(['red', 'blue', 'orange', 'black', 'red']);
  });
});
