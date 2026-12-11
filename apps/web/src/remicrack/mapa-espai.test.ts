import { describe, expect, it } from 'vitest';
import { chapterMap, nodePos } from './cami';
import { D, E } from './decorat';
import { boxDist, boxesTouch, svgBox } from './silueta';
import { STORY } from './capitols';

/**
 * Cap element del mapa no en trepitja cap altre: ni dos objectes entre ells
 * (tampoc dos llacs), ni cap objecte amb un nivell. Els capítols de la història
 * (1–20) i uns quants del mode automàtic, amb Nadal i sense.
 */
describe("l'espai dels mapes", () => {
  // Tots els capítols de la història (`STORY`) i uns quants del mode automàtic.
  const chapters = [...Array.from({ length: STORY.length }, (_, i) => i + 1), STORY.length + 5, STORY.length + 13, STORY.length + 21];

  it('cap objecte no en toca cap altre', () => {
    for (const christmas of [false, true])
      for (const c of chapters) {
        const b = chapterMap(c, christmas).boxes;
        expect(b.length, `capítol ${c}`).toBeGreaterThan(5);
        for (let i = 0; i < b.length; i++)
          for (let j = i + 1; j < b.length; j++) expect(boxesTouch(b[i]!, b[j]!), `capítol ${c}${christmas ? ' (Nadal)' : ''}: objectes ${i} i ${j}`).toBe(false);
      }
  });

  it('cap objecte no tapa cap nivell', () => {
    for (const christmas of [false, true])
      for (const c of chapters) {
        const b = chapterMap(c, christmas).boxes;
        for (let l = (c - 1) * 15 + 1; l <= c * 15; l++) {
          const p = nodePos(l);
          for (const q of b) expect(boxDist(q, p.x, p.y), `capítol ${c}, nivell ${l}`).toBeGreaterThanOrEqual(26);
        }
      }
  });

  it('els llacs, els estanys i les basses mai no són rodons ni rectangles exactes', () => {
    let s = 3;
    const R = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (const water of [D.lake(100, 100, R), E.frozenPond(100, 100, R), D.oasis(100, 100)]) {
      // L'aigua és una forma irregular (un camí), no una el·lipse, un cercle ni un rectangle.
      expect(water).toMatch(/<path d="M[^"]*Q/);
      expect(water).not.toMatch(/<(ellipse|circle|rect)[^>]*fill="#(5ab0d8|bfe3f7|2fb3d9)"/);
    }
  });

  it('la mida d’un dibuix: rectangles, cercles, transformacions i llums', () => {
    expect(svgBox('<rect x="0" y="0" width="10" height="20"/>')).toEqual({ x0: 0, y0: 0, x1: 10, y1: 20 });
    expect(svgBox('<g transform="translate(5 5) scale(2)"><circle cx="0" cy="0" r="3"/></g>')).toEqual({ x0: -1, y0: -1, x1: 11, y1: 11 });
    expect(svgBox('<circle class="llum" cx="0" cy="0" r="60"/><path d="M0 0 h10 v10"/>')).toEqual({ x0: 0, y0: 0, x1: 10, y1: 10 });
  });
});
